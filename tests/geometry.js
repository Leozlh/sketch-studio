// Run with node tests/geometry.js. No dependencies or browser required.
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../lessons-geo');
const PE = PerspectiveEngine;
const pillar = { x0: -0.68, x1: 0.56, y0: 0, y1: 2.55, z0: -0.6, z1: 0.6 };
const beam = { x0: -1.55, x1: 1.45, y0: 0.85, y1: 1.56, z0: -0.32, z1: 0.32 };
const axes = ['x', 'y', 'z'];
// Independent slab intersection oracle. A positive-length run along a face hides the far edge.
function blocked(cam, p, box) {
  let lo = 0,
    hi = 1;
  for (const k of axes) {
    const delta = p[k] - cam[k];
    if (Math.abs(delta) < 1e-10) {
      if (cam[k] < box[k + '0'] || cam[k] > box[k + '1']) return false;
      continue;
    }
    const a = (box[k + '0'] - cam[k]) / delta,
      b = (box[k + '1'] - cam[k]) / delta;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  return lo + 1e-8 < hi;
}
let cases = 0,
  checks = 0;
for (let yawDeg = 15; yawDeg <= 75; yawDeg++) {
  for (const eyeY of [1.35, 1.55, 1.56, 1.88, 1.9, 2.55, 3.15, 4.4]) {
    for (const dist of [7.2, 11.4, 18]) {
      const params = { yawDeg, eyeY, dist };
      const cam = PE.createCamera({
        ...params,
        subjectScale: 96,
        cx: 548,
        target: { x: 0.35, z: -0.05 },
        groundRefY: 422,
        eyeToPx: 76,
      });
      const ops = GeoLessons['geo-combo'].build(params);
      const v = PE.buildBox(cam, pillar),
        { leftPart, rightPart } = PE.splitBeamAlongX(cam, pillar, beam);
      const boxes = { near: leftPart, pillar: v, far: rightPart };
      const seams = PE.computePiercingSeams(cam, pillar, beam);
      const cylinder = ops.find((o) => o.id === 'gc-cyl-side-l');
      for (const edge of v.edges) {
        const { a, b, axis } = edge;
        if (axis === 'y') assert.equal(a.x, b.x);
        else {
          const vp = axis === 'x' ? cam.vpR : cam.vpL;
          assert.ok(Math.abs((a.x - vp.x) * (b.y - vp.y) - (b.x - vp.x) * (a.y - vp.y)) < 1e-7);
        }
      }
      for (const op of ops) {
        if (op.id.startsWith('gc-vp-v-ray-') || op.id.startsWith('gc-vp-c-')) {
          const aligned = [cam.vpL, cam.vpR].some(vp =>
            Math.abs((op.x1 - vp.x) * (op.y2 - vp.y) - (op.x2 - vp.x) * (op.y1 - vp.y)) < 1e-7);
          assert(aligned, op.id + ' lost its vanishing point');
        }
        const edge = /^gc-(near|pillar|far)-(\d+)-\d+$/.exec(op.id);
        const seam = /^gc-seam-([lr])(\d)$/.exec(op.id);
        if (!edge && !seam) continue;
        let a, b;
        if (edge) {
          assert.ok(Math.max(op.x1, op.x2) < cylinder.x1);
          const e = boxes[edge[1]].edges[+edge[2]];
          a = e.a3;
          b = e.b3;
        } else {
          const q = seam[1] === 'l' ? seams.leftSeam.q3 : seams.rightSeam.q3;
          a = q[+seam[2]];
          b = q[(+seam[2] + 1) % 4];
        }
        const u = cam.project(a),
          w = cam.project(b);
        const axis = Math.abs(w.x - u.x) > Math.abs(w.y - u.y) ? 'x' : 'y';
        if (Math.abs(w[axis] - u[axis]) < 1e-7) continue;
        for (const f of [0.08, 0.5, 0.92]) {
          const coord = op[axis + '1'] * (1 - f) + op[axis + '2'] * f;
          const r = (coord - u[axis]) / (w[axis] - u[axis]);
          const t = (r * u.depth) / ((1 - r) * w.depth + r * u.depth);
          const p = {};
          for (const k of axes) p[k] = a[k] + t * (b[k] - a[k]);
          const hidden = blocked(cam.camPos, p, beam) || blocked(cam.camPos, p, pillar);
          assert.equal(!!op.dash, hidden, JSON.stringify([params, op.id, f]));
          checks++;
        }
      }
      const rim = ops.find((o) => o.id === 'gc-ctop-ell-back');
      if (eyeY === 1.88) assert.equal(rim, undefined);
      else assert.equal(rim.layer, eyeY > 1.88 ? 'final' : 'hidden');
      for (const op of [...ops, ...GeoLessons['cut-circle'].build(params)]) {
        if (op.type === 'line') {
          for (const x of [op.x1, op.x2]) assert(x >= 16 && x <= 1104, op.id);
          for (const y of [op.y1, op.y2]) assert(y >= 16 && y <= 684, op.id);
        }
        for (const p of op.within || op.points || [])
          assert.ok(p.x >= 16 && p.x <= 1104 && p.y >= 16 && p.y <= 684, op.id);
      }
      cases++;
    }
  }
}
for (const fn of [PE.computePiercingSeams, PE.splitBeamAlongX]) {
  for (const x1 of [-1, 0.25, 0.56]) assert.throws(() => fn(null, pillar, { ...beam, x1 }), RangeError);
}
console.log({ cases, checks });
