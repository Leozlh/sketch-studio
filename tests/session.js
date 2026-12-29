const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
global.location = { protocol: 'https:', href: 'https://example.test/studio/?private=1' };
let saved = '{invalid';
global.localStorage = {
  getItem() { return saved; },
  setItem(key, text) { saved = text; }
};
global.SphereStudies = {
  models: { pepper: { id: 'pepper', spheres: true } }, pose: {},
  reset() { Object.assign(this.pose, { yaw: -.5, pitch: .2, spread: 0 }); }
};
global.OrganicLessons = { pepper: { id: 'pepper' } };
global.GeoLessons = {};
global.StudioLessons = {
  'cone-cross': {
    id: 'cone-cross', isPerspective: true,
    cameraLimits: { minYaw: -15, yaw: 84, eye: 11, minEye: 2.5, minDist: 12, dist: 30 },
    defaultCam: { yawDeg: -6, eyeY: 11, dist: 23 }
  }
};
require('../study-session');
const session = StudySession;
const lesson = StudioLessons['cone-cross'];

test('Malformed storage and unknown lessons do not break startup', () => {
  assert.deepEqual(session.last(), { id: 'pepper', flat: false });
  for (const input of ['', 'missing', 'constructor', '__proto__', 'toString'])
    assert.equal(session.route('#lesson=' + input), null);
  const route = session.route('#lesson=cone-cross&step=abc&pace=bad&eyeY=NaN&dist=0&yawDeg=9e15');
  assert.equal(route.step, undefined);
  assert.equal(route.pace, undefined);
  assert.deepEqual(session.cameraFor(lesson, route), { eyeY: 11, dist: 12, yawDeg: 84 });
});

test('Independent 2D and 3D checkpoints survive reload and disabled storage', () => {
  const model = SphereStudies.models.pepper;
  session.restorePose(model, { yaw: 1.27, pitch: 9, spread: -100 });
  session.save(model, { source: 9, fraction: .5 }, null, 'guided', .65, true);
  session.save(OrganicLessons.pepper, { source: 3, fraction: .8 }, null, 'guided', 1, true);
  assert.deepEqual(session.last(), { id: 'pepper', flat: true });
  delete require.cache[require.resolve('../study-session')];
  require('../study-session');
  assert.equal(StudySession.read('pepper').mark.source, 3);
  assert.equal(StudySession.read('pepper', false).mark.source, 9);
  assert.equal(StudySession.read('pepper', false).pose.pitch, 1.45);
  assert.equal(StudySession.read('pepper', false).pose.spread, 0);
  global.localStorage.setItem = () => { throw Error('denied'); };
  StudySession.save(lesson, { source: 17, phase: 3, fraction: 1 }, lesson.defaultCam, 'full', 2, false);
  assert.equal(StudySession.read(lesson.id).mark.phase, 3);
  assert.equal(StudySession.read(lesson.id).speed, 2);
});

test('Links round trip lesson, mode, chapter and camera without copying the local path or query', () => {
  const url = new URL(session.link(lesson, 11, lesson.defaultCam, 'quick'));
  assert.equal(url.pathname, '/studio/');
  assert.equal(url.search, '');
  assert.deepEqual(session.route(url.hash), { id: lesson.id, step: 11, flat: false, pace: 'quick', ...lesson.defaultCam });
  global.location = { protocol: 'file:', href: 'file:///private/course/index.html' };
  assert.equal(session.link(OrganicLessons.pepper, 2), 'index.html#lesson=pepper&step=2&mode=2d');
  assert.equal(session.route(new URL(session.link(SphereStudies.models.pepper, 4), location.href).hash).yaw, 1.27);
});

test('All referenced local scripts, stylesheets and assets exist on disk', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const classroom = fs.readFileSync(path.join(root, 'classroom.js'), 'utf8');
  const worker = fs.readFileSync(path.join(root, 'study-worker.js'), 'utf8');
  const refs = new Set();
  for (const m of html.matchAll(/(?:src|href)="([^"#?:]+)"/g)) refs.add(m[1]);
  for (const m of css.matchAll(/url\(([^)]+)\)/g)) refs.add(m[1].replace(/^['"]|['"]$/g, ''));
  for (const m of classroom.matchAll(/'(assets\/[^']+)'/g)) refs.add(m[1]);
  for (const m of worker.matchAll(/'([^']+\.js)'/g)) refs.add(m[1]);
  assert(refs.size >= 20, 'Expected local asset references');
  for (const rel of refs) {
    assert(fs.existsSync(path.join(root, rel)), 'Missing referenced file: ' + rel);
  }
});

test('Pepper carving has independent checkpoints and old links still open the additive lesson', () => {
  const solid = { id:'pepper', spheres:true, carve:true };
  const paper = { id:'pepper', carve:true };
  session.restorePose(solid, { pitch:.14, slice:1.5, spread:.75, perspective:true, marks:true });
  session.save(solid,{source:4},null,'guided',1,false);
  session.save(paper,{source:2},null,'guided',1,false);
  assert.equal(session.read('pepper').mark.source,2);
  assert.equal(session.read('pepper',false).mark.source,4);
  const route = session.route(new URL(session.link(solid,5),location.href).hash);
  assert(route.carve && route.marks && route.perspective && !route.flat);
  assert.equal(route.slice,1);
  assert.equal(route.spread,undefined);
  assert.equal(session.route('#lesson=pepper&step=5').carve,false);
  assert.equal(session.route('#lesson=cone-cross&method=subtract').carve,undefined);
  session.save(SphereStudies.models.pepper,{source:8},null,'guided',1,false);
  assert.equal(session.read('pepper').mark.source,8);
  assert.equal(session.read('pepper',false,true).mark.source,4);
  assert.equal(session.read('pepper',true,true).mark.source,2);
});
