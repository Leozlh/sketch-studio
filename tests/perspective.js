const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../lessons-geo');

const PE = PerspectiveEngine;
const X = {x:1,y:0,z:0}, Z = {x:0,y:0,z:1};
const close = (a,b) => assert(Math.abs(a-b)<1e-8,a+' != '+b);

test('The two vertical generators are true tangents, joined continuously to both projected arcs', () => {
  for (const yawDeg of [-15,0,15,33.7,45,71,84])
    for (const eyeY of [1.35,1.88,4.4])
      for (const dist of [7.2,10.6,18]) {
        const cam = PE.createCamera({yawDeg,eyeY,dist,target:{x:.35,z:-.05}});
        const center = {x:2.55,z:1.32}, r=.64;
        const [foot,top] = [0,1.88].map(y=>PE.buildCuttingCircle(cam,{...center,y},X,Z,r));
        assert.equal(foot.circle.length,top.circle.length);
        for (const [i,p] of foot.circle.entries()) {
          close(top.circle[i].x,p.x);
          close(top.circle[i].depth,p.depth);
        }
        for (const ring of [foot,top]) {
          const arcs = PE.splitHorizontalCircleFrontBack(ring.circle);
          for (const index of [ring.leftIdx,ring.rightIdx]) {
            const p = ring.circle3[index];
            close((p.x-center.x)*(p.x-cam.camPos.x)+(p.z-center.z)*(p.z-cam.camPos.z),0);
            for (const arc of [arcs.front,arcs.back]) {
              assert(arc[0]===ring.circle[index] || arc.at(-1)===ring.circle[index]);
            }
          }
          for (const p of [...ring.midpoints,...ring.diagCirclePts])
            assert(ring.circle.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<1e-8));
        }
        if (eyeY===1.88) for (const p of top.circle) close(p.y,cam.horizonY);
      }
});

test('Centered ring offset and aperture agree with independent pinhole formulas at every lesson yaw', () => {
  const r = 1.35;
  for (let yawDeg=15;yawDeg<=75;yawDeg++)
    for (const eyeY of [1.35,1.36,2.55,4.4])
      for (const dist of [7.2,10.6,18]) {
        const ops = GeoLessons['cut-circle'].build({yawDeg,eyeY,dist});
        const {symmetry,projected,offset,bottom} = ops.ellipses[1];
        const {openings} = ops.ellipses[4];
        close(offset,r/(2*dist));
        if (dist===18) assert.equal(ops.ellipses[1].percent,'3.8%');
        close(symmetry.x,projected.x);
        close(symmetry.y-projected.y,bottom.h*r/(2*dist));
        for (const [i,ring] of openings.entries()) {
          close(ring.ratio,(eyeY-(i?0:r))/Math.sqrt(dist*dist-r*r));
          close(ring.box.w,bottom.w);
          if (ring.ratio===0) assert.equal(ops.find(o=>o.id==='cc-ell-top').points.length,2);
        }
        for (const marker of ops.filter(o=>o.id.startsWith('cc-end-ring'))) close(marker.y,symmetry.y);
      }
});
