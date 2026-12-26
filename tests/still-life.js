// Run with node tests/still-life.js.
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../lessons-organic');
require('../still-life');
require('../model-view');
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
  for (const c of circles) {
    // 3/4 Loomis temple plane is a foreshortened vertical ellipse (rx < ry).
    if (c.id === 'fc-side-plane' || c.id.endsWith('-fc-side-plane')) assert.ok(c.rx < c.ry);
    else assert.equal(c.rx, c.ry);
  }
}
assert.equal(upright.base.y, StillLife.box.y1);
assert.ok(upright.base.z < StillLife.box.z1 && upright.base.z + upright.r > StillLife.box.z1);
assert.notEqual(upright.base.x, (StillLife.box.x0 + StillLife.box.x1) / 2);
assert.equal(cross.tip, cross.r);
assert.equal(column.r, upright.r);
assert.equal(column.tip, column.r);
assert.ok(column.base.x - column.r > StillLife.box.x1);
for (let i = 0; i < 360; i++) {
  const [a, b] = joints((i * Math.PI) / 180);
  assert.ok(a.x < upright.base.x && b.x > upright.base.x);
  for (const p of [a, b]) {
    onSurface(p, upright);
    onSurface(p, cross);
  }
}
const crossing = StudioLessons['cone-cross'];
assert.equal(crossing.defaultCam.yawDeg, -6);
assert.equal(column.base.y, StillLife.box.y0);
assert.equal(column.base.z + column.r, StillLife.box.z1);
for (const pierce of [false, true]) {
  const view = scene(crossing.defaultCam, pierce);
  const front = ModelView.ortho(view.groups, 0, 0),
    plan = ModelView.ortho(view.groups, 0, 90);
  const foot = view.groups[0][3];
  const touch = { ...column.base, z: column.base.z + column.r };
  assert.equal(front(foot).y, front(touch).y);
  assert.equal(plan(foot).y, plan(touch).y);
  const mesh = ModelView.mesh(view);
  assert.ok(mesh.length > 800);
  assert.equal(Math.min(...mesh.flat().map((p) => p.y)), 0);
}
assert.ok(scene(crossing.defaultCam, true).cam.horizonY < 0);
for (const lesson of Object.values(StudioLessons)) {
  const { cam, groups } = scene(lesson.defaultCam, lesson === crossing);
  const b = PerspectiveEngine.screenBounds(groups.flat().map(cam.project));
  assert.ok(lesson.paper.height > lesson.paper.width && cam.horizonY < 0);
  assert.ok(Math.abs(b.minX - 64) < 1e-7 && Math.abs(lesson.paper.width - b.maxX - 64) < 1e-7);
}
let views = 0,
  checks = 0;
for (let yawDeg = -15; yawDeg <= 84; yawDeg++)
  for (const eyeY of [2.5, 3.35, column.h, 3.4, cross.base.y, StillLife.classroom.column.h, StillLife.classroom.cross.base.y, 5.64, 8.2, 8.6, 11])
    for (const dist of [12, 20, 30]) {
      const params = { yawDeg, eyeY, dist };
      for (const l of Object.values(StudioLessons)) {
        const pierce = l.id === 'cone-cross';
        if (!pierce && (yawDeg < 15 || yawDeg > 75)) continue;
        const { column, upright, cross, joints } = pierce ? StillLife.classroom : StillLife;
        const { cam, groups } = scene(params, pierce);
        const b = PerspectiveEngine.screenBounds(groups.flat().map(cam.project));
        const { width, height } = l.paper;
        assert.ok(b.minY < height - b.maxY && b.minY > 60);
        assert.ok(b.minX >= 63.99 && Math.abs(b.minX - (width - b.maxX)) < 1e-6);
        const ops = l.build(params);
        assert.equal(ops.paper, l.paper);
        const start = ops.filter((o) => o.step === 0);
        assert.equal(start[0].points[0].x, 0);
        assert.equal(start[3].points[0].x, width);
        assert.ok(start[6].points[0].y > start[9].points[0].y);
        // Each corner gets its own pair of measuring lines before any edge is inked.
        const locate = ops.filter((o) => o.step === 2);
        const dots = locate.filter((o) => o.type === 'dot');
        assert.equal(dots.length, 8);
        assert.ok(!locate.some((o) => o.layer === 'final'));
        for (const p of groups[0].map(cam.project)) {
          const mark = dots.find((o) => o.x === p.x && o.y === p.y);
          assert.ok(mark);
          const i = locate.indexOf(mark);
          assert.equal(locate[i - 3].points[0].x, p.x);
          assert.equal(locate[i - 1].points[0].y, p.y);
        }
        if (pierce) {
          // Strict "locate ALL points first (steps 0..4), then draw block by block (5..14)" contract!
          assert.ok(!ops.some((o) => o.step <= 4 && o.layer === 'final'), 'No final outline strokes before step 5');
          assert.ok(
            !ops.some((o) => o.step === 1 && o.type === 'polyline' && o.points.length > 2),
            'Step 1 must only place ticks/dots/sightline, no closed block-in outlines',
          );
          const colStep = ops.filter((o) => o.step === 4 && o.type === 'dot');
          assert.ok(colStep.length >= (eyeY === column.h ? 10 : 14), 'Column & cross points located in step 4');
          assert.equal(new Set(ops.map((o) => o.step)).size, l.steps.length);
          for (const o of ops) {
            assert.ok(o.t0 >= 0 && o.t1 <= 1 && o.t0 < o.t1);
            if (o.type === 'hatch') assert.equal(o.step, l.steps.length - 1);
            for (const p of o.points || [o]) {
              assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), o.id);
              assert.ok(
                p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height,
                JSON.stringify([params, o.id, p]),
              );
            }
          }
        } else {
        for (const step of [10, 11]) {
          const level = step === 10 ? 0 : column.h;
          if (level === eyeY) continue;
          // Check the measured two-dimensional construction against rays
          // through independently projected points of the original 3D ring.
          const markers = ops.filter((o) => o.step === 9 && o.type === 'dot');
          const offset = step === 10 ? markers.length - 4 : 0;
          const contacts = markers.slice(offset, offset + 4);
          const pick = (key, sign) => contacts.reduce((a, b) => (sign * a[key] > sign * b[key] ? a : b));
          const measured = StillLife.measuredEllipse(
            pick('x', -1),
            pick('x', 1),
            pick('y', -1),
            pick('y', 1),
          );
          for (const pixel of [
            ...measured.cuts.map((c) => c.contact),
            ...measured.circle.filter((_, i) => i % 12 === 0),
          ]) {
            const depth = (cam.f * (cam.eyeY - level)) / (pixel.y - cam.horizonY);
            const lateral = ((pixel.x - cam.cx) * depth) / cam.f;
            const x = cam.camPos.x + lateral * Math.cos(cam.yaw) + depth * Math.sin(cam.yaw);
            const z = cam.camPos.z + lateral * Math.sin(cam.yaw) - depth * Math.cos(cam.yaw);
            assert.ok(Math.abs(Math.hypot(x - column.base.x, z - column.base.z) - column.r) < 1e-7);
          }
          const cut = ops.filter((o) => o.step === step);
          assert.equal(cut.filter((o) => o.type === 'dot').length, 9);
          assert.equal(cut.filter((o) => o.type === 'polyline' && o.points.length > 2).length, 4);
          assert.equal(
            cut.filter(
              (o) => o.type === 'polyline' && o.color === SketchEngine.PALETTE.red && o.width === 1.65,
            ).length,
            4,
          );
        }
        const rails = ops.filter((o) => o.step === 8 && o.layer === 'draft');
        assert.equal(rails.length, 2);
        const contacts = ops.filter((o) => o.step === 9 && o.type === 'dot');
        assert.equal(contacts.length, eyeY === column.h ? 4 : 8);
        for (const rail of rails) {
          const x = rail.points[0].x;
          assert.equal(x, rail.points[1].x);
          assert.equal(contacts.filter((o) => Math.abs(o.x - x) < 1e-7).length, contacts.length / 4);
        }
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
            assert.ok(
              p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height,
              JSON.stringify([params, o.id, p]),
            );
          }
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
