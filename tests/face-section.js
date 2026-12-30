const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
global.SketchEngine={renderFrame(){}};
let frame;
const pen={
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(){}, save(){}, restore(){}, fillText(){}, drawImage(){}, stroke(){},
  beginPath(){}, moveTo(){}, lineTo(){}, setLineDash(){}, arc(){}, fill(){}
};
global.document={createElement:()=>({getContext:()=>pen})};
require('../face-section');
require('../sphere-studies');
const {create,camera,levelPitch}=FaceSection;
const {pose,models,reset,draw}=SphereStudies;
const overlay=FaceSection.draw;
FaceSection.draw=(ctx,section,pose,raster)=>{
  frame={section,raster};
  return overlay(ctx,section,pose,raster);
};

test('A plane cuts both faces of each patch, including the circular seam and an exact vertex row',()=>{
  const s=create('eyes');
  const vertices=s.reserve(12);
  const corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
  let i=0;
  for (const dy of [-1,0,1]) for (const [x,z] of corners) {
    vertices.set([x,s.height+dy,z],i);
    i+=3;
  }
  s.collect(4,2);
  assert.equal(s.segments.length,4);
  assert.equal(s.probes().length,3);
  for (const {z} of s.probes()) assert.equal(z,1);
});

test('All three head planes collapse at their own level pitch in both camera models',()=>{
  for (const probe of ['eyes','nose','mouth']) for (const perspective of [false,true]) {
    const s=create(probe);
    const pitch=levelPitch({perspective,probe});
    if (perspective) assert(Math.abs(FaceSection.distance*Math.sin(pitch)-s.height)<1e-10);
    for (const yaw of [-2.03,-.62,0,1.5]) {
      const {project}=camera({yaw,pitch,perspective},s.height,180);
      const ps=[{x:.32,z:.86},{x:0,z:.98},{x:-.7,z:-.1}].map(project);
      assert(Math.max(...ps.map(p=>p.y))-Math.min(...ps.map(p=>p.y))<1e-9);
      assert(Math.abs(ps[0].x-ps[1].x)>1e-3);
    }
  }
});

test('Live head cuts follow the sculpture, respect occlusion and are independent of the viewing angle',()=>{
  const face=models.face;
  reset(face);
  for (const probe of ['eyes','nose','mouth']) {
    pose.probe=probe;
    let points;
    for (const perspective of [false,true]) for (const yaw of [-.64,0,Math.PI]) {
      Object.assign(pose,{perspective,yaw});
      pose.pitch=levelPitch(pose);
      assert.match(draw(pen,face,12,{}),/同一行/);
      const {section,raster:{scale,side,depth}}=frame;
      const samples=section.probes();
      assert.equal(samples.length,3);
      assert(section.segments.length>350);
      points ||= samples;
      assert.deepEqual(samples,points);
      const {project}=camera(pose,section.height,scale);
      const screen=samples.map(project);
      for (const p of screen) {
        const front=depth[Math.round(p.y+side)*(2*side)+Math.round(p.x+side)];
        assert(Number.isFinite(front));
        if (yaw===0) assert(Math.abs(front-p.depth)<3);
        if (yaw===Math.PI) assert(front-p.depth>100);
      }
      pose.pitch=.41;
      assert.match(draw(pen,face,12,{}),/纸上高差/);
    }
    const finished=points;
    draw(pen,face,6,{});
    assert.notDeepEqual(frame.section.probes(),finished);
    draw(pen,face,6.94,{});
    const before=frame.section.probes();
    draw(pen,face,6.95,{});
    assert.deepEqual(frame.section.probes(),before);
  }
  reset(face);
  assert(!pose.probe && !pose.perspective);
});

test('Perspective does not crop the head after rotation, assembly or separation',()=>{
  const face=models.face;
  reset(face);
  pose.probe='eyes';
  pose.perspective=true;
  for (const [step,spread] of [[6,0],[6,1],[12,0],[12,.64]])
    for (const yaw of [0,-.78,1.58,2.98])
      for (const pitch of [-1.45,-.56,0,.37,1.45]) {
        Object.assign(pose,{yaw,pitch,spread});
        draw(pen,face,step,{});
        const {side,depth}=frame.raster,n=side*2;
        for (let k=0;k<n;k++)
          for (const i of [k,k+(n-1)*n,k*n,k*n+n-1])
            assert.equal(depth[i],-Infinity,'cropped '+[step,spread,yaw,pitch]);
      }
});
