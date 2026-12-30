// Save only learning state. Links are a separate, explicit snapshot of a
// chapter, never a serialized copy of the visitor's local storage.
window.StudySession = (() => {
  'use strict';
  const key = 'sketch-studio.v1';
  const modes = ['quick', 'guided', 'full'];
  const speeds = [.35, .5, .65, 1, 1.5, 2];
  const finite = (n, fallback, min, max) =>
    Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  const names = Object.keys({ ...OrganicLessons, ...GeoLessons, ...StudioLessons });
  const known = id => names.includes(id);
  const slot = (id, flat, carve) => id + (carve ? '-subtract' : '') + (flat ? '-2d' : '');

  let data = {};
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
  } catch { /* Private windows may block storage. Continue in memory. */ }

  function route(hash) {
    const query = new URLSearchParams(hash.slice(1));
    const id = query.get('lesson');
    if (!known(id)) return null;
    const result = { id, flat: query.get('mode') === '2d' && !!SphereStudies.models[id] };
    if (id === 'pepper') result.carve = query.get('method') === 'subtract';
    if (result.carve) result.marks = query.get('marks') === '1';
    if (id==='face' && !result.flat && FaceSection.valid(query.get('probe'))) result.probe=query.get('probe');
    if (result.carve || id==='face' && !result.flat) result.perspective = query.get('projection') === 'perspective';
    const step = Number(query.get('step'));
    if (Number.isSafeInteger(step) && step >= 1) result.step = step;
    if (modes.includes(query.get('pace'))) result.pace = query.get('pace');
    for (const field of ['yawDeg', 'eyeY', 'dist', 'yaw', 'pitch', 'spread', 'slice']) {
      const value = query.get(field);
      if (value?.trim() && Number.isFinite(Number(value))) result[field] = Number(value);
    }
    return result;
  }

  function link(lesson, step, camera, pace) {
    const q = new URLSearchParams({ lesson: lesson.id, step });
    if (lesson.carve) q.set('method', 'subtract');
    if (lesson.spheres) {
      if (lesson.carve && SphereStudies.pose.marks) q.set('marks','1');
      if ((lesson.carve || lesson.id==='face') && SphereStudies.pose.perspective) q.set('projection','perspective');
      if (lesson.id==='face' && FaceSection.valid(SphereStudies.pose.probe)) q.set('probe',SphereStudies.pose.probe);
      for (const name of ['yaw', 'pitch', lesson.carve ? 'slice' : 'spread']) q.set(name, +SphereStudies.pose[name].toFixed(4));
    } else if (SphereStudies.models[lesson.id]) q.set('mode', '2d');
    if (lesson.isPerspective) {
      for (const name of ['yawDeg', 'eyeY', 'dist']) q.set(name, +camera[name].toFixed(3));
    }
    if (lesson.id === 'cone-cross') q.set('pace', pace);
    const url = new URL(location.href);
    url.search = '';
    url.hash = q;
    return location.protocol === 'file:' ? 'index.html#' + q : url.href;
  }

  function last() {
    const id = known(data.id) ? data.id : 'pepper';
    return { id, flat: !!data[id]?.flat && !!SphereStudies.models[id] };
  }
  function read(id, flat = !!data[id]?.flat, carve = data[id]?.carve) {
    carve = id === 'pepper' && !!carve;
    flat = !!flat && !!SphereStudies.models[id];
    const saved = data[slot(id, flat, carve)] || {};
    return {
      id, flat, carve, mark: saved.mark, camera: saved.camera, pose: saved.pose,
      pace: modes.includes(saved.pace) ? saved.pace : 'guided',
      speed: speeds.includes(saved.speed) ? saved.speed : id === 'cone-cross' ? 1 : .65,
      stop: data.stop === true
    };
  }
  function save(lesson, mark, camera, pace, speed, stop) {
    const id = lesson.id;
    const flat = !lesson.spheres && !!SphereStudies.models[id];
    data.id = id;
    data.stop = stop;
    data[slot(id, flat, lesson.carve)] = {
      mark, pace, speed, camera: lesson.isPerspective ? { ...camera } : undefined,
      pose: lesson.spheres ? { ...SphereStudies.pose } : undefined
    };
    if (SphereStudies.models[id]) data[id] = { ...data[id], flat, carve: !!lesson.carve };
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* Use the in-memory copy. */ }
  }

  function cameraFor(lesson, value) {
    const limits = lesson.cameraLimits || {};
    const defaults = lesson.defaultCam;
    return {
      yawDeg: finite(value?.yawDeg, defaults.yawDeg, limits.minYaw ?? 15, limits.yaw ?? 75),
      eyeY: finite(value?.eyeY, defaults.eyeY, limits.minEye ?? 1.35, limits.eye ?? 4.4),
      dist: finite(value?.dist, defaults.dist, limits.minDist ?? 7.2, limits.dist ?? 18)
    };
  }

  function restorePose(lesson, value) {
    SphereStudies.reset(lesson);
    const pose = SphereStudies.pose;
    pose.yaw = finite(value?.yaw, pose.yaw, -1e4, 1e4);
    pose.pitch = finite(value?.pitch, pose.pitch, -1.45, 1.45);
    pose.spread = lesson.carve ? 0 : finite(value?.spread, 0, 0, 1);
    pose.marks = !!lesson.carve && value?.marks === true;
    pose.perspective = (!!lesson.carve || lesson.id==='face') && value?.perspective === true;
    pose.probe = lesson.id==='face' && FaceSection.valid(value?.probe) ? value.probe : '';
    if (pose.probe && Math.abs(pose.pitch-FaceSection.levelPitch(pose))<.0001)
      pose.pitch=FaceSection.levelPitch(pose);
    pose.slice = finite(value?.slice, .5, 0, 1);
  }
  return { route, link, last, read, save, cameraFor, restorePose };
})();
