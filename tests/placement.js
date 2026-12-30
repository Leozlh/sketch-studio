const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
for (const file of ['sketch-engine','perspective-engine','lessons-organic','lessons-geo',
  'still-life','placement','placement-lessons']) require('../'+file);

const courses=[OrganicLessons.face,...Object.values(GeoLessons),...Object.values(StudioLessons)];
const {length,mix,viewBox,clipLine,deviation}=Placement;
const {build}=PlacementLessons;
const close=(p,q,context)=>assert(length(p,q)<1e-7,context+' '+length(p,q));
const onLine=(p,a,b)=>assert(Math.abs((p.x-a.x)*(b.y-a.y)-(p.y-a.y)*(b.x-a.x))<1e-6);
const byId=(study,id)=>study.topics.find(t=>t.id===id);

function* views(course) {
  yield course.defaultCam;
  if (!course.isPerspective) return;
  const {minYaw=15,yaw=75,eye=4.4,minEye=1.35,dist:d=18,minDist=7.2}=course.cameraLimits||{};
  const levels=build(course.id,course.defaultCam).topics.map(t=>t.level).filter(Number.isFinite);
  for (const yawDeg of [minYaw,...minYaw<0?[0,6]:[],yaw])
    for (const eyeY of new Set([minEye,...levels,eye]))
      for (const dist of [minDist,d]) yield {yawDeg,eyeY,dist};
}

test('The construction for every source step stays finite and solvable at camera limits',()=>{
  for (const course of courses) for (const cam of views(course)) {
    const study=build(course.id,cam);
    const where=course.id+' '+JSON.stringify(cam);
    const {topics,base,all}=study;
    assert.equal(new Set(topics.map(t=>t.id)).size,topics.length);
    for (let i=1;i<=course.steps.length;i++)
      assert.equal(topics.filter(t=>t.chapters.includes(i)).length,1,where+' step '+i);
    const finite=p=>assert(Number.isFinite(p.x) && Number.isFinite(p.y),where);
    const marks=arr=>arr.forEach(m=>m.point?finite(m.point):m.points.forEach(finite));
    all.forEach(finite);
    marks(base);
    for (const t of topics) {
      const key=where+' '+t.id;
      t.focus.forEach(finite);
      assert(t.frames.length>1 && (t.trials.length || t.section?.level),key);
      const fit=viewBox(t.focus,430,300);
      assert(fit.k>0 && Number.isFinite(fit.k),key);
      if (t.diagram) { marks(t.diagram.marks); t.diagram.focus.forEach(finite); }
      for (const step of [...t.frames,...t.trials]) {
        marks(step.marks);
        assert.doesNotMatch(step.text||step.question,/NaN|Infinity|undefined/);
        for (const m of step.marks.filter(m=>m.label)) {
          const p=fit.toView(m.point);
          assert(p.x>=0 && p.x<=fit.w && p.y>=0 && p.y<=fit.h,key+' missing label '+m.label);
        }
      }
      for (const trial of t.trials) {
        const target=trial.target;
        finite(target);
        const p=fit.toView(target);
        close(target,fit.toPaper(p),key);
        assert(p.x>0 && p.x<fit.w && p.y>0 && p.y<fit.h,key+' target outside the sheet');
        const result=deviation(target,trial,fit.span);
        assert(result.offsets.length && result.offsets.every(x=>x.error<1e-8),key+' inconsistent guides');
        assert.equal(result.error,0);
      }
    }
  }
});

test('Projected contacts obey the two vanishing directions and keep their 3D diagonal fractions',()=>{
  for (const params of views(GeoLessons['cut-circle'])) {
    const study=build('cut-circle',params);
    const {ccBot:c,cam}=GeoLessons['cut-circle'].geometry(params);
    const [a,b,right,d]=c.sqCorners;
    const [corner,center]=byId(study,'square').trials;
    const touch=byId(study,'contact').trials.at(-1).target;
    const diag=byId(study,'octagon').trials[0].target;
    close(corner.target,d);
    onLine(corner.target,a,cam.vpL);
    onLine(corner.target,right,cam.vpR);
    onLine(center.target,a,right);
    onLine(center.target,b,d);
    onLine(touch,right,d);
    onLine(touch,center.target,cam.vpL);
    assert(length(touch,mix(right,d,.5))>1);
    onLine(diag,center.target,right);
    onLine(diag,c.octCorners[3],c.octCorners[4]);
    close(diag,cam.project({x:1.35/Math.SQRT2,y:0,z:1.35/Math.SQRT2}));
  }
});

test('The tabletop tangency belongs to the front edge even when the lowest point does not',()=>{
  for (const course of Object.values(StudioLessons)) for (const params of views(course)) {
    const scene=StillLife.scene(params,course.id==='cone-cross');
    const {cam,groups,solids:[box,cone,column]}=scene;
    const {topics}=build(course.id,params);
    const [touch,low]=byId({topics},'table').trials.map(t=>t.target);
    const [left,right]=groups[0].slice(2,4).map(cam.project);
    onLine(touch,left,right);
    close(touch,cam.project({...column.base,z:box.z1}));
    assert(low.y>=touch.y-1e-6);
    if (params.yawDeg===0) close(touch,low);
    else assert(length(touch,low)>1);
    const corners=byId({topics},'corners');
    const onPlane=cam.eyeY===box.y1;
    const top=groups[0].slice(4).map(cam.project);
    assert.equal(top.every(p=>Math.abs(p.y-cam.horizonY)<1e-7),onPlane);
    assert.equal(corners.trials[1].checks.length,onPlane?2:3);
    const center=byId({topics},'cone').trials;
    assert.equal(center.length,onPlane?1:3);
    close(center.at(-1).target,cam.project(cone.base));
  }
});

test('A horizontal section meets both real surfaces and the correct ends of each seam',()=>{
  const id='cone-cross';
  for (const f of [-1,-.99,-.3,0,.78,.99,1]) for (const yawDeg of [-15,0,6,84]) {
    const params={...StudioLessons[id].defaultCam,yawDeg};
    const {cam,solids:[,cone,,beam]}=StillLife.scene(params,true);
    const topic=byId(build(id,params,f),'joint');
    const {section,diagram,trials}=topic;
    assert.equal(section.points.length,Math.abs(f)===1?2:4);
    assert.equal(diagram.marks.filter(m=>m.point).length,section.points.length);
    close(trials[0].target,cam.project(section.points[1]));
    for (const {joints,ends} of section.lines) {
      const along=p=>(p.x-beam.base.x)*beam.axis.x+(p.z-beam.base.z)*beam.axis.z;
      assert(along(joints[0])<along(joints[1]));
      for (const p of joints) {
        assert(Math.abs(p.y-section.y)<1e-9);
        assert(Math.abs(Math.hypot(p.x-cone.base.x,p.z-cone.base.z)-section.radius)<1e-9);
        const across=(p.x-beam.base.x)*beam.v.x+(p.z-beam.base.z)*beam.v.z;
        assert(Math.abs(Math.hypot(p.y-beam.base.y,across)-beam.r)<1e-9);
        onLine(cam.project(p),...ends.map(cam.project));
      }
    }
    const flat=byId(build(id,{...params,eyeY:section.y},f),'joint');
    assert(flat.section.level && !flat.trials.length);
  }
});

test('A trial reports the largest perpendicular slip and fits an edge-on diagram uniformly',()=>{
  const p={x:34,y:11}, trial={target:p,checks:Placement.cross(p)};
  const err=deviation({x:33,y:21},trial,100);
  assert.equal(err.offsets[0].name,'水平线');
  close(err.offsets[0].foot,{x:33,y:11});
  close(err.foot,{x:33,y:11});
  assert.match(err.text,/向上.*10.0%/);
  const slant={target:{x:0,y:0},checks:[Placement.check('斜边',{x:0,y:0},{x:3,y:3})]};
  const diag=deviation({x:0,y:8},slant,100);
  close(diag.foot,{x:4,y:4});
  assert.match(diag.text,/向右上.*斜边.*向左上/);
  assert(!deviation({x:0,y:8},slant,100,()=>false).foot);
  assert.deepEqual(clipLine({x:5,y:8},{x:5,y:14},70,60,3),[{x:5,y:3},{x:5,y:57}]);
  assert.equal(clipLine(p,p,70,60),null);
  const fit=viewBox([p,{x:48,y:11}],320,65,22);
  close(fit.toPaper(fit.toView(p)),p);
  assert.equal(fit.toView(p).y,32.5);
});

test('Main block-in marks measure silhouettes and the last corner follows the first three',()=>{
  const lesson=GeoLessons['geo-combo'];
  for (const camera of views(lesson)) {
    const {vBox,beamParts,cylBot,cylTop,cam}=lesson.geometry(camera);
    const all=[...vBox.p,...beamParts.leftPart.p,...beamParts.rightPart.p,...cylBot.circle,...cylTop.circle];
    const ops=lesson.build(camera), get=id=>ops.find(o=>o.id===id);
    const bounds=Placement.bounds(all), rim=Placement.bounds(cylBot.circle.concat(cylTop.circle));
    assert.equal(get('gc-pos-cyl-0').x1,rim.minX);
    assert.equal(get('gc-pos-cyl-0').x2,rim.maxX);
    const [low,high,left,right]=[0,1,2,3].map(i=>get('gc-stop-'+i));
    for (const p of [low,high,left,right]) assert(all.some(q=>length(p,q)<1e-7));
    assert.deepEqual([low.y,high.y,left.x,right.x],[bounds.maxY,bounds.minY,bounds.minX,bounds.maxX]);
    for (const [i,vp] of [cam.vpL,cam.vpR].entries()) {
      const off=vp.x<24 || vp.x>1096;
      assert.equal(get('gc-vp'+(i+1)+'-marker').type,off?'polyline':'dot');
    }
  }
  const cut=GeoLessons['cut-circle'];
  for (const camera of views(cut)) {
    const ops=cut.build(camera),get=id=>ops.find(o=>o.id===id);
    const {ccBot,cam}=cut.geometry(camera);
    const d=get('cc-corner-3');
    assert(get('cc-given').t1<d.t0);
    for (const i of [0,1]) {
      const [from,to]=get('cc-meet-'+i).points;
      close(to,d);
      onLine(from,d,i===0?cam.vpR:cam.vpL);
    }
    close(d,ccBot.sqCorners[3]);
  }
});

test('Portrait guides sit on the actual ellipse, eye corners and final mouth',()=>{
  const ops=OrganicLessons.face.build();
  const get=id=>ops.find(o=>o.id==='fc-'+id);
  const {cx,cy,rx,ry,rot}=get('side-plane'), axis=get('side-v');
  const ellipse=SketchEngine.sampleEllipse(cx,cy,rx,ry,rot,4);
  close({x:axis.x1,y:axis.y1},ellipse[3]);
  close({x:axis.x2,y:axis.y2},ellipse[1]);
  assert.equal(get('third-chin').y1,get('final-head-l').points.at(-1).y);
  const [a,b,c]=get('lip-plumb').points;
  assert.equal(a.x,b.x);
  assert.equal(b.y,c.y);
  close(a,get('eye-r').points[0]);
  close(c,get('lip-line').points.at(-1));
  close(c,byId(build('face'),'features').trials[0].target);
});

test('The readable depth edge agrees in the still life and its construction after turning',()=>{
  for (const lesson of Object.values(StudioLessons)) for (const pose of views(lesson)) {
    const {support:s,groups,cam}=StillLife.scene(pose,lesson.id==='cone-cross');
    const [a,b,c,d]=groups[0].slice(4).map(cam.project);
    assert(Math.abs(length(s.front,s.back)-Math.max(length(d,a),length(c,b)))<1e-7);
    assert(s.fraction>0 && s.fraction<1);
    close(s.depth,mix(s.front,s.back,s.fraction));
    const trials=byId(build(lesson.id,pose),'cone').trials;
    if (trials.length>1) close(trials[1].target,s.depth);
  }
});
