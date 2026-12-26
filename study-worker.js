// The same projection, shadow integrator and stroke generator run when the
// workbench is opened over HTTP and when it is opened as local files.
self.window = self;
importScripts('sketch-engine.js', 'perspective-engine.js', 'still-life.js',
  'model-view.js', 'hatching.js', 'classroom.js');

self.onmessage = ({ data: { camera, tones, room } }) => {
  const lesson = StudioLessons['cone-cross'];
  const result = {};
  if (tones) result.tones = Hatching.build(StillLife.scene(camera, true), lesson.paper, lesson.steps.length - 1);
  if (room && typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(900, 850);
    const extents = Classroom.placeModel(canvas, camera);
    result.plaster = { extents, image: canvas.transferToImageBitmap() };
  }
  self.postMessage(result, result.plaster ? [result.plaster.image] : []);
};
