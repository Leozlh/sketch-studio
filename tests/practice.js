const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../sketch-engine');
require('../perspective-engine');
require('../lessons-organic');
require('../lessons-geo');
require('../still-life');
require('../practice');

function onLine(a,b,p) {
  const area = (p.x-a.x)*(b.y-a.y)-(p.y-a.y)*(b.x-a.x);
  assert(Math.abs(area) < 1e-7, 'missed line by '+area/Math.hypot(b.x-a.x,b.y-a.y));
}
function inside(study,{x,y}) {
  assert(x>0 && y>0 && x<study.width && y<study.height,'point outside paper '+[x,y]);
}

test('All six practice views share the vanishing points, diagonals and true projected midpoints', () => {
  const views = new Set();
  for (let i=0;i<6;i++) {
    const study = Practice.construction(i);
    const {l,r,tasks} = study;
    const [d,o,touch,top] = tasks;
    const [[a,b],[,c]] = d.lines;
    for (const p of [l,r,...tasks]) inside(study,p);
    for (const t of tasks) for (const [p] of t.labels) inside(study,p);
    onLine(a,b,r);
    onLine(b,c,l);
    onLine(a,d,l);
    onLine(c,d,r);
    onLine(a,c,o);
    onLine(b,d,o);
    onLine(l,o,touch);
    onLine(c,d,touch);
    assert(Math.hypot(touch.x-(c.x+d.x)/2,touch.y-(c.y+d.y)/2)>10);
    assert(touch.circle.some(p => Math.hypot(touch.x-p.x,touch.y-p.y)<1e-8));
    const [, [upA],[upB],[upC]] = top.labels;
    onLine(upA,upB,r);
    onLine(upB,upC,l);
    onLine(upA,top,l);
    onLine(upC,top,r);
    assert.equal(d.x,top.x);
    assert(top.y < d.y && top.y > l.y);
    views.add(l.x);
  }
  assert.equal(views.size,6);
  assert.deepEqual(Practice.construction(6),Practice.construction(0));
});

test('Copy drills keep all four targets on the same reference crop at camera limits', () => {
  for (const lesson of [OrganicLessons.pepper, OrganicLessons.face,
    GeoLessons['geo-combo'], GeoLessons['cut-circle'], StudioLessons['still-life'], StudioLessons['cone-cross']]) {
    const limits = lesson.cameraLimits || {};
    const cameras = [lesson.defaultCam];
    if (lesson.isPerspective) {
      for (const yawDeg of [limits.minYaw??15,limits.yaw??75])
        for (const eyeY of [limits.minEye??1.35,limits.eye??4.4])
          for (const dist of [limits.minDist??7.2,limits.dist??18]) cameras.push({ yawDeg,eyeY,dist });
    }
    for (const camera of cameras) {
      const ops = GeoLessons[lesson.id]?.build(camera);
      const study = Practice.copyStudy(lesson,ops,camera);
      assert.equal(study.tasks.length,4);
      assert.equal(new Set(study.tasks.map(t=>t.name)).size,4);
      for (const [i,t] of study.tasks.entries()) {
        inside(study,t);
        assert(t.hint && t.name);
        const [x,y,size] = study.crop;
        const px = x + size*t.x/study.width, py = y + size*t.y/study.height;
        assert(px>=0 && px<=(study.scene?800:1120) && py>=0 && py<=(study.scene?1060:700),lesson.id+' '+[px,py]);
        if (ops) {
          const [target] = ops.practice.points[i];
          assert(Math.hypot(px-target.x,py-target.y)<1e-8);
        }
      }
    }
  }
});

test('Feedback measures horizontal and vertical miss by their own spans and distance by width',()=>{
  const paper = {width:900,height:560}, target = {x:420,y:300};
  const e = Practice.deviation({x:330,y:328},target,paper);
  assert.equal(e.dx,-90);
  assert.equal(e.dy,28);
  assert.equal(e.text,'偏左纸宽的 10.0%，偏下纸高的 5.0%');
  assert(Math.abs(e.error-Math.hypot(90,28)/9)<1e-8);
  assert.equal(Practice.deviation(target,target,paper).text,'位置吻合');
  assert.equal(Practice.deviation({x:421,y:299},target,paper).text,'偏右纸宽的 0.1%，偏上纸高的 0.2%');
});
