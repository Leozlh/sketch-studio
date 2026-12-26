// Only one camera can be on screen. Obsolete views must not update the
// paper, model, timeline or downloads after a drag or lesson switch.
window.StudyRenderer = (() => {
  'use strict';
  const cache = new Map();
  let worker, pending, timer;
  let supported = !window.SKETCH_STANDALONE && location.protocol !== 'file:' && typeof Worker !== 'undefined';

  function cancel() {
    if (!pending) return;
    pending = null;
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
  }

  function prepare(lesson, camera, room, done) {
    cancel();
    if (lesson.id !== 'cone-cross') return done(lesson.build(camera));
    const key = [camera.yawDeg, camera.eyeY, camera.dist].join('/');
    const view = cache.get(key) || {};
    const ready = () => {
      pending = null;
      cache.delete(key);
      cache.set(key, view);
      if (cache.size > 3) {
        const oldest = cache.keys().next().value;
        cache.get(oldest).plaster?.image.close?.();
        cache.delete(oldest);
      }
      done(view.ops, view.plaster);
    };
    if (view.ops && (!room || view.plaster)) return ready();

    const job = pending = {};
    const finish = ({ tones, plaster } = {}) => {
      if (pending !== job) {
        plaster?.image.close?.();
        return;
      }
      if (!view.ops) view.ops = lesson.build(camera, { tones });
      if (room && !plaster) {
        const image = document.createElement('canvas');
        image.width = 900;
        image.height = 850;
        plaster = { image, extents: Classroom.placeModel(image, camera) };
      }
      if (plaster) view.plaster = plaster;
      ready();
    };
    // A file URL or a browser without worker support still works offline.
    function fallback() {
      if (pending !== job) return;
      supported = false;
      worker?.terminate();
      worker = null;
      timer = setTimeout(finish, 0);
    }
    if (!supported) return fallback();
    try {
      worker ??= new Worker('study-worker.js');
      worker.onmessage = e => finish(e.data);
      worker.onerror = fallback;
      worker.onmessageerror = fallback;
      worker.postMessage({ camera, tones: !view.ops, room });
    } catch {
      fallback();
    }
  }
  return { prepare, cancel };
})();
