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
