'use strict';
const assert = require('node:assert/strict');
global.window = global;
global.matchMedia = () => ({matches: true});
global.SketchEngine = {renderFrame() {}};
let frame;
const pen = {
  createImageData: (w,h) => ({data: new Uint8ClampedArray(w*h*4),width:w}),
  putImageData: img => { frame = img; }
};
global.document = {createElement: () => ({getContext: () => pen})};
require('../sphere-studies');
const {models,draw,pose,reset} = SphereStudies;
const views = [];
const ctx = {
  save(){},restore(){},fillRect(){},fillText(){},
  drawImage(){
    const {width:n,data} = frame;
    let left=n,right=-1,top=n,bottom=-1,count=0;
    for(let i=0;i<n*n;i++) if(data[4*i+3]){
      const x=i%n,y=Math.floor(i/n);
      left=Math.min(x,left);right=Math.max(x,right);
      top=Math.min(y,top);bottom=Math.max(y,bottom);
      count++;
    }
    assert(left>0 && top>0 && right<n-1 && bottom<n-1, 'clipped geometry');
    views.push({width:right-left+1,height:bottom-top+1,count});
  }
};
for(const model of Object.values(models)){
  reset(model);
  function sample(time,layers={}){
    views.length=0;
    draw(ctx,model,time,layers);
    assert(views[1].count>10000);
    return views[0];
  }
  const first=sample(1);
  assert(first.count>10000);
  assert(sample(1.17).count>first.count);
  assert(sample(1.17).count<sample(2).count);
  assert.equal(sample(1,{part0:false}).count,0);
  for(const [yaw,pitch] of [[0,0],[Math.PI/2,0],[Math.PI,0],[-.72,1.45],[2,-1.45]]){
    Object.assign(pose,{yaw,pitch,spread:0});
    const ball=sample(1);
    assert(Math.abs(ball.width-ball.height)<=1);
    assert(Math.abs(ball.width-first.width)<=1);
    assert(Math.abs(ball.count-Math.PI*(ball.width/2)**2)<ball.count*.02);
    const full=sample(6);
    pose.spread=1;
    assert(sample(6).count<full.count);
  }
  console.log(model.id,model.balls.length,'balls OK');
}
