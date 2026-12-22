// Run with node tests/still-life.js.
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../lessons-organic');
require('../still-life');
const { scene, joints, upright, column, cross, obscures, sides } = StillLife;
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
function onSurface(p, s) {
  const q = sub(p, s.base),
    h = dot(s.axis, q);
  assert.ok(h > 0 && h < s.h);
  assert.ok(Math.abs(dot(q, q) - h * h - (s.r + ((s.tip - s.r) * h) / s.h) ** 2) < 1e-9);
}
for (const lesson of Object.values(OrganicLessons)) {
  const circles = lesson.build().filter((o) => o.type === 'ellipse');
  assert.ok(circles.length >= 5);
  for (const c of circles) assert.equal(c.rx, c.ry);
}
assert.equal(cross.tip, cross.r);
assert.equal(column.r, upright.r);
assert.equal(column.tip, column.r);
assert.ok(column.base.x - column.r > StillLife.box.x1);
for (let i = 0; i < 360; i++) {
  const [a, b] = joints((i * Math.PI) / 180);
  assert.ok(a.x < 0 && b.x > 0);
  for (const p of [a, b]) {
    onSurface(p, upright);
    onSurface(p, cross);
  }
}
const crossing = StudioLessons['cone-cross'];
assert.equal(crossing.defaultCam.yawDeg, StudioLessons['still-life'].defaultCam.yawDeg - 45);
assert.ok(scene(crossing.defaultCam, true).cam.horizonY < 0);
let views = 0,
  checks = 0;
for (let yawDeg = -15; yawDeg <= 84; yawDeg++)
  for (const eyeY of [1.35, 1.94, 2.22, 3.15, 3.74, 4.4, 5.35, 6])
    for (const dist of [7.2, 11.4, 18]) {
      const params = { yawDeg, eyeY, dist };
      for (const l of Object.values(StudioLessons)) {
        const pierce = l.id === 'cone-cross';
        if (!pierce && (yawDeg < 15 || yawDeg > 75 || eyeY > 4.4)) continue;
        const { cam, groups } = scene(params, pierce);
        const b = PerspectiveEngine.screenBounds(groups.flat().map(cam.project));
        assert.ok(b.minY < 700 - b.maxY && b.minY > 60 && b.maxX <= 971 && b.minX >= 149);
        const ops = l.build(params);
        assert.deepEqual(
          ops.filter((o) => o.type === 'label' && o.step === 0).map((o) => o.text),
          ['左', '右', '下', '上'],
        );
        assert.equal(new Set(ops.map((o) => o.step)).size, l.steps.length);
        for (const o of ops) {
          assert.ok(o.t0 >= 0 && o.t1 <= 1 && o.t0 < o.t1);
          if (o.type === 'hatch') assert.equal(o.step, l.steps.length - 1);
          for (const p of o.points || [o]) {
            assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), o.id);
            if (o.layer === 'final' || o.layer === 'marks')
              assert.ok(p.x > 20 && p.x < 1100 && p.y > 20 && p.y < 676, JSON.stringify([params, o.id, p]));
          }
        }
        for (const s of [upright, column, ...(pierce ? [cross] : [])]) {
          for (const [a, b] of sides(s, cam.camPos)) {
            const eye = sub(cam.camPos, a),
              tangent = sub(b, a),
              radius = sub(a, s.base);
            const n = { x: 0, y: 0, z: 0 };
            for (const k of ['x', 'y', 'z']) n[k] = radius[k] + ((s.r * (s.r - s.tip)) / s.h) * s.axis[k];
            assert.ok(Math.abs(dot(n, eye)) < 1e-8 && Math.abs(dot(n, tangent)) < 1e-8);
          }
        }
        // Independent visibility criterion at a side/side joint: the eye
        // must lie outside both convex support planes.
        if (pierce)
          for (let i = 0; i < 24; i++)
            for (const p of joints((i * Math.PI) / 12))
              for (const s of [upright, cross]) {
                const d = sub(p, s.base),
                  h = dot(d, s.axis),
                  k = (s.r - s.tip) / s.h;
                const v = sub(cam.camPos, p);
                const facing = dot(d, v) + (k * (s.r - k * h) - h) * dot(s.axis, v);
                if (Math.abs(facing) > 0.001) {
                  assert.equal(obscures(s, p, cam.camPos), facing < 0);
                  checks++;
                }
              }
        views++;
      }
    }
console.log({ views, checks });
