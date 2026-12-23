// Run with node tests/sighting.js
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../still-life');
require('../sighting');

const source = StudioLessons['cone-cross'];
const lesson = Sighting.lesson(source);
let views = 0;
for (const yawDeg of [-15, -6, 0, 15, 45, 75, 84])
  for (const eyeY of [2.5, StillLife.column.h, 8.6, 11])
    for (const dist of [12, 23, 30]) {
      const params = { yawDeg, eyeY, dist };
      const ops = lesson.build(params);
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
        [[l,b,l,t], [r,t,r,b], [r,b,l,b], [l,t,r,t]]);
      for (const p of groups[0].map(cam.project)) {
        assert(ops.some(o => o.step === 2 && o.points.some(q => q.x === p.x && q.y === p.y)));
      }
      let last = 0;
      for (const op of ops) {
        assert(op.t0 >= 0 && op.t0 < op.t1 && op.t1 <= 1 && op.step + op.t0 >= last);
        last = op.step + op.t1;
        if (op.type === 'polyline') {
          assert(op.fadeAfter == null && op.alpha > 0, op.id);
          for (const { x, y } of op.points)
            assert(x >= 0 && x <= ops.paper.width && y >= 0 && y <= ops.paper.height, op.id);
        }
      }
      views++;
    }
console.log('Sighting and persistent strokes passed for', views, 'views');
