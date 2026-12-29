const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../lessons-organic');
require('../pepper-carving');
const pen = { createImageData: (w,h) => ({ data:new Uint8ClampedArray(w*h*4) }) };
global.document = { createElement: () => ({ getContext: () => pen }) };
require('../sphere-studies');
const mesh = SphereStudies.carving();
const { model, drawing, sample, section } = PepperCarving;
const length = ([x,y,z]) => Math.hypot(x,y,z);

test('Every cut preserves the target and retreats monotonically along each ray', () => {
  const target = mesh.vertices.map(length);
  let previous = Array(target.length).fill(Infinity);
  const corners = Math.hypot(...[0,2,4].map(i => Math.max(mesh.bounds[i],mesh.bounds[i+1])));
  const screenRadius = .87*310/mesh.projectedRadius * corners/Math.sqrt(1-(corners/PepperCarving.distance)**2);
  assert(350-screenRadius > 78 && 350+screenRadius < 629,'perspective corner touches caption');
  for (let frame=4;frame<=24;frame++) {
    const time = frame/4;
    let removed = 0;
    const current = sample(mesh,time);
    current.forEach((point,i) => {
      const d = length(point);
      assert(d >= target[i]-1e-9 && d <= previous[i]+1e-9);
      removed += previous[i]-d;
      previous[i] = d;
    });
    if (Number.isInteger(time)) {
      assert(removed > .01, 'unchanged stage '+time);
      for (const pass of mesh.passes.slice(0,time)) for (const {a,b,c,h} of pass) {
        for (const [x,y,z] of current) assert(a*x+b*y+c*z <= h+1e-8);
      }
    }
  }
  assert.deepEqual(sample(mesh,model.steps.length),mesh.vertices);
  assert.deepEqual(sample(mesh,2),sample(SphereStudies.carving(),2));
});

test('The horizontal section is closed, coplanar and stays inside its original box', () => {
  const [r,l,,,f,b] = mesh.bounds;
  for (const t of [1,2,2.5,3,4,5,5.5,6]) {
    const frame = sample(mesh,t);
    for (const y of [-.86,-.34,0,.33,.86]) {
      const segments = section(mesh,frame,y);
      assert(segments.length >= 150);
      const corners = PepperCarving.landmarks(segments);
      for (const [i,p] of corners.entries()) {
        assert.equal(p[1],y);
        assert.equal(p[i%2 ? 2 : 0],0);
        assert(p[i%2 ? 0 : 2]*(i<2 ? 1 : -1) > 0);
      }
      const odd = new Set();
      for (const line of segments) for (const [x,h,z] of line) {
        assert.equal(h,y);
        assert(x>=-l-1e-8 && x<=r+1e-8 && z>=-b-1e-8 && z<=f+1e-8);
        const key = [Math.round(x*1e7),Math.round(z*1e7)].join(',');
        if (!odd.delete(key)) odd.add(key);
      }
      assert.equal(odd.size,0,'unpaired section endpoints at '+[t,y]);
    }
  }
});

test('Subtractive drawing removes only exterior wedges and reuses the finished paths', () => {
  const ops = drawing.build();
  const final = strokes => strokes.filter(o => o.layer === 'final').map(({id,points}) => ({id,points})).sort((a,b) => a.id.localeCompare(b.id));
  assert.deepEqual(final(ops), final(OrganicLessons.pepper.build()));
  assert.equal(new Set(ops.map(o=>o.id)).size,ops.length);
  const contour = ops.filter(o => o.id.startsWith('pep-final-body'))
    .flatMap(o => SketchEngine.sampleSmoothCurve(o.points,false,o.tension,12));
  const cuts = ops.filter(o => o.layer === 'cuts' && !o.closed);
  assert(cuts.length >= 12);
  for (const {points:[p,q]} of cuts) {
    const sides = contour.map(v => (v.x-p.x)*(q.y-p.y)-(v.y-p.y)*(q.x-p.x));
    assert(Math.min(...sides) > -1e-6 || Math.max(...sides) < 1e-6);
    assert(Math.min(...sides.map(Math.abs)) < 1e-6);
  }
  for (const o of ops) assert(drawing.layers.some(l=>l.id===o.layer),o.id);
});

test('Leveling the eye collapses all four coplanar landmarks onto a single image row', () => {
  const { levelPitch, distance, sliceHeight, landmarks } = PepperCarving;
  for (const slice of [0,.15,.5,.7,1]) for (const perspective of [false,true]) {
    const pitch = levelPitch({slice,perspective});
    const h = sliceHeight(slice);
    const corners = landmarks(section(mesh,mesh.vertices,h));
    for (const yaw of [-2.3,-.53,0,1.45]) {
      const rows = corners.map(([x,y,z]) => {
        const d = Math.cos(yaw)*z-Math.sin(yaw)*x;
        const depth = Math.sin(pitch)*y+Math.cos(pitch)*d;
        return (Math.sin(pitch)*d-Math.cos(pitch)*y)*(perspective ? distance/(distance-depth) : 1);
      });
      assert(Math.max(...rows)-Math.min(...rows) < 1e-9);
    }
  }
});

test('Plan and model guides meet each landmark, including occluded and eye-level slices', () => {
  const { pose,sectionStudy } = SphereStudies;
  const saved = {...pose};
  Object.assign(pen,{ putImageData(){}, drawImage(){}, save(){}, restore(){} });
  try {
    for (const perspective of [false,true]) {
      for (const [yaw,slice,time,pitch] of [[-.53,.5,6,.355],[.68,.28,2.5,-.18],[1.5,0,1,.82],[-2.9,1,4,null]]) {
        Object.assign(pose,{ perspective,yaw,slice,pitch:pitch??PepperCarving.levelPitch({slice,perspective}) });
        const study = sectionStudy(pen,time,600);
        assert.equal(study.level,pitch===null);
        assert.equal(study.viewLines.length,study.planLines.length);
        assert(study.viewLines.some(s=>s.hidden && s.gap));
        assert(study.viewLines.some(s=>!s.hidden && !s.gap));
        if (pitch===null) {
          for (const p of study.viewPoints) assert(Math.abs(p.y-study.viewPoints[0].y)<1e-8);
        }
        for (const view of ['plan','view']) {
          const points = study[view+'Points'];
          for (const [i,guide] of study.guides.entries()) {
            const p = points[i];
            assert(p.x>0 && p.x<600 && p.y>0 && p.y<600);
            for (const [a,b] of guide[view]) {
              assert(Math.abs((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x))<1e-7);
              assert((p.x-a.x)*(p.x-b.x)+(p.y-a.y)*(p.y-b.y)<1e-6);
            }
          }
        }
      }
    }
  } finally { Object.assign(pose,saved); }
});
