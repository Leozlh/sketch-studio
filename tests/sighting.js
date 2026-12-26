// Run with node tests/sighting.js
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../still-life');
require('../model-view');
require('../hatching');
require('../sighting');

const source = StudioLessons['cone-cross'];
const lesson = Sighting.lesson(source);
const study = StillLife.classroom;
assert(study.box.y1 > StillLife.box.y1 && study.column.h > StillLife.column.h);
assert(study.upright.h > StillLife.upright.h && study.upright.base.y === study.box.y1);
for (let n = 0; n < 360; n++) {
  for (const p of study.joints(n * Math.PI / 180)) {
    const c = study.upright;
    const radius = c.r * (1 - (p.y - c.base.y) / c.h);
    assert(Math.abs(Math.hypot(p.x - c.base.x, p.z - c.base.z) - radius) < 1e-7);
    const s = study.cross;
    const across = (p.x - s.base.x) * s.v.x + (p.z - s.base.z) * s.v.z;
    assert(Math.abs(Math.hypot(across, p.y - s.base.y) - s.r) < 1e-7);
  }
}
let views = 0;
for (const yawDeg of [-15, -6, 0, 15, 45, 75, 84])
  for (const eyeY of [2.5, StillLife.column.h, 8.6, 11])
    for (const dist of [12, 23, 30]) {
      const params = { yawDeg, eyeY, dist };
      const ops = lesson.build(params);
      const shade = ops.filter(o => o.layer === 'shade');
      assert(shade.length > 100 && Number.isFinite(ops.shadeSeconds));
      assert(shade.every(o => o.type === 'polyline' && o.kind === 'hatching' &&
        o.points.length === 2 && o.step === lesson.steps.length - 1 &&
        (o.t1 - o.t0) * ops.shadeSeconds > .075));
      assert.equal(ops.notes[2].length, 8);
      assert.equal(ops.paper, source.paper);
      assert.equal(new Set(ops.map(o => o.id)).size, ops.length);
      assert.equal(new Set(ops.map(o => o.step)).size, lesson.steps.length);
      const { cam, groups } = StillLife.scene(params, true);
      const projections = groups.map(g => g.map(cam.project));
      const all = PerspectiveEngine.screenBounds(projections.flat());
      const scale = Math.min(608 / all.w, 570 / all.h);
      const extents = projections.map(ps => PerspectiveEngine.screenBounds(ps.map(p => ({
        x: 430 + scale * (p.x - all.minX - all.w / 2),
        y: 655 + scale * (p.y - all.maxY)
      }))));
      const column = extents[2];
      const first = Sighting.measure(extents, 0, .21);
      assert.equal(first.angle, -90);
      assert.equal(first.x, column.minX);
      assert(Math.abs(first.x + first.span - column.maxX) < 1e-6);
      assert(Sighting.measure(extents, 0, .1).span < first.span);
      for (const step of [0, 1, 2, 2.5, 3, 4, 4.5]) {
        for (let i = 20; i <= 85; i++) {
          const pose = Sighting.measure(extents, step, i / 100);
          assert.equal(pose.span, first.span);
          assert(Number.isFinite(pose.x + pose.y + pose.angle));
          assert(pose.sleeve > 0 && pose.sleeve < 90);
          assert(Math.abs(pose.wrist) <= 23);
          const a = pose.angle * Math.PI / 180;
          const offset = Math.hypot(-pose.span * Math.sin(a), pose.span * Math.cos(a));
          assert(Math.abs(offset - column.w) < 1e-6);
        }
      }
      assert.equal(Sighting.measure(extents, 0, .83).angle, 0);
      // Compare the two column tangents before turning to check its height.
      const left = Sighting.measure(extents, 4, .23);
      const right = Sighting.measure(extents, 4, .37);
      assert.equal(left.angle, 0);
      assert.equal(right.angle, 0);
      assert(Math.abs(right.x - left.x - column.w) < 1e-6);
      assert.equal(Sighting.measure(extents, 4, .82).angle, -90);
      // A large move across the outer frame needs more time than a
      // nearby correction. Check the actual normalized playback schedule.
      const opening = ops.filter(o => o.step === 0);
      for (let i = 1; i < opening.length; i++) {
        const prev = opening[i - 1], next = opening[i];
        const a = prev.points.at(-1), b = next.points[0];
        const gap = Math.hypot(a.x - b.x, a.y - b.y);
        const seconds = ((next.hoverStart ?? next.t0) - prev.t1) * ops.motionSeconds[0];
        assert(seconds >= gap / 1080, next.id);
      }
      assert((1 - shade.at(-1).t1) * ops.shadeSeconds > .8);
      const frame = ops.filter(o => o.step === 0 && o.rehearsal);
      assert.equal(frame.length, 4);
      assert(frame.every(o => o.hoverStart < o.t0 && o.kind === 'search'));
      for (const edge of frame) {
        const prefix = edge.id.slice(0, edge.id.lastIndexOf('-')) + '-';
        const runs = ops.filter(o => o.id.startsWith(prefix) && o.kind === 'lay');
        assert.ok(runs.length > 1);
        assert.deepEqual(runs[0].points[0], edge.rehearsal[0]);
        assert.deepEqual(runs.at(-1).points.at(-1), edge.rehearsal[1]);
        assert(ops.some(o => o.id.startsWith(prefix) && o.kind === 'correct'));
      }
      const { minX: l, maxX: r, minY: t, maxY: b } = all;
      assert.deepEqual(frame.map(o => o.rehearsal.flatMap(p => [p.x, p.y])),
        [[l,t,r,t], [l,b,r,b], [l,t,l,b], [r,t,r,b]]);
      // Enforce ergonomic drawing pull: no hatching stroke may push bottom-to-top.
      for (const h of shade) {
        const [a, b] = h.points;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dy) >= Math.abs(dx) * 0.35) assert(dy >= -1e-6, 'upward hatch: ' + h.id);
        else assert(dx >= -1e-6, 'right-to-left hatch: ' + h.id);
      }
      for (const p of groups[0].map(cam.project)) {
        assert(ops.some(o => o.step === 2 && o.points.some(q => q.x === p.x && q.y === p.y)));
      }
      let last = 0;
      for (const op of ops) {
        assert(op.t0 >= 0 && op.t0 < op.t1 && op.t1 <= 1 && op.step + op.t0 >= last);
        last = op.step + op.t1;
        if (op.type === 'polyline') {
          assert(op.fadeAfter == null && op.alpha > 0, op.id);
          const construction = op.layer === 'marks' || op.layer === 'draft';
          assert.equal(op.cleanup, construction ? ops.cleanup : undefined);
          if (construction) assert(op.step + op.t1 <= ops.cleanup.fadeAfter);
          for (const { x, y } of op.points)
            assert(x >= 0 && x <= ops.paper.width && y >= 0 && y <= ops.paper.height, op.id);
        }
      }
      views++;
    }
console.log('Sighting and selective draft fading passed for', views, 'views');

// A core shadow is darker than reflected light. Both stay in the dark family.
for (const solid of [study.column, study.upright, study.cross]) {
  const light = c => ModelView.formLight({ y: 4 }, c, solid);
  assert(light(-.06) + .12 < light(-.48));
  assert(light(-.48) < light(.26) && light(.26) < light(.58));
}
// Check visible pixels after depth testing. Only the cross can block the
// window on the cone here, and only the cone can shade the cross.
const scene = study.scene(source.defaultCam, true);
const shadowMap = new Map([study.upright, study.cross].map(s => [s, new Uint8Array(800 * 1060)]));
ModelView.rasterize(ModelView.mesh(scene, ModelView.incidence), scene.cam.project, true,
  800, 1060, ModelView.windowLight, (i, value, solid, cast, form) => {
    assert(value >= 0 && value <= form && form <= 1);
    for (const [s, pixels] of shadowMap)
      pixels[i] = s === solid && cast > .7 && form - value > .22 ? 1 : 0;
  });
const drawing = lesson.build(source.defaultCam);
// Drawing time excludes model observations, which run on a separate clock.
const structureSeconds = lesson.steps.slice(0, -1).reduce((sum, st, i) => {
  const marks = drawing.filter(o => o.step === i);
  const duration = marks.reduce((t, o) => t + .36 + (o.rehearsal ? .85 : 0), 0);
  return sum + Math.max(duration, drawing.motionSeconds[i], st.seconds || lesson.seconds || 2.65);
}, 0);
// Keep every generated stroke and its original drawing time. The
// structure segment must grow independently of the tonal study.
const full = Hatching.build(scene, source.paper, lesson.steps.length - 1);
const played = drawing.filter(o => o.kind === 'hatching');
assert.equal(played.length, full.length);
for (const [i, op] of played.entries()) {
  assert.deepEqual(op.points, full[i].points);
  assert(Math.abs((op.t1 - op.t0) * drawing.shadeSeconds - full[i].weight) < 1e-8);
}
assert(structureSeconds > drawing.shadeSeconds);
assert(drawing.some(op => op.rehearsal?.length > 5 && op.layer === 'final'));
for (const op of drawing.filter(op => op.rehearsal)) {
  assert(op.hoverStart >= 0 && op.hoverStart < op.t0);
  assert.equal(op.pathLengths.length, op.rehearsal.length);
  assert(op.pathLengths.at(-1) > 0);
  assert(op.layer !== 'shade');
}
console.log('Structure / shading seconds', Math.round(structureSeconds), Math.round(drawing.shadeSeconds));
for (const [s, pixels] of shadowMap) {
  assert(pixels.reduce((a, b) => a + b) > 250);
  const note = s === study.cross ? '锥身落在横柱' : '横柱挡住';
  const hits = drawing.filter(o => {
    if (!o.note?.includes(note)) return false;
    const [a, b] = o.points;
    return pixels[Math.floor((a.y + b.y) / 2) * 800 + Math.floor((a.x + b.x) / 2)];
  });
  assert(hits.length > 10, note);
}
console.log('Form contrast and both visible cast shadows passed');


// At the standard view the lowest and highest points of the standing
// cylinder's bottom ellipse are well separated from all the other solids.
const foot = study.ring(study.column).map(scene.cam.project);
const near = foot.reduce((a, b) => a.y > b.y ? a : b);
const far = foot.reduce((a, b) => a.y < b.y ? a : b);
function touches(point, layer) {
  return drawing.some(op => op.layer === layer &&
    op.points.some(p => Math.hypot(p.x - point.x, p.y - point.y) < 5));
}
assert(touches(far, 'draft') && !touches(far, 'final'));
assert(touches(near, 'final'));
const lift = drawing.cleanup;
assert(lift.fadeDur > .5 && lift.fadeAfter + lift.fadeDur <= lesson.steps.length - 1);
assert(lift.fadeTo > 0 && lift.fadeTo <= .1);
