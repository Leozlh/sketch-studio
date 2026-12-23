'use strict';
const assert=require('node:assert/strict');
global.window=global;
global.SketchEngine={renderFrame(){}};
let image,views,blits;
const pen={
  createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4),width}),
  putImageData(img){image=img;},
  save(){},restore(){},fillRect(){},fillText(){},
  drawImage(){
    const {width:n,data}=image;
    let l=n,r=-1,t=n,b=-1,count=0;
    for(let i=0;i<n*n;i++) if(data[i*4+3]){
      const x=i%n,y=Math.floor(i/n);
      l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
      count++;
    }
    assert(l>0 && t>0 && r<n-1 && b<n-1,'clipped geometry');
    views.push({width:r-l+1,height:b-t+1,count,data:Buffer.from(data)});
  }
};
global.document={createElement:()=>({getContext:()=>pen})};
const output={drawImage(){blits++;}};
require('../sphere-studies');
const {models,pose,draw,reset}=SphereStudies;
for(const model of Object.values(models)){
  reset(model);
  function sample(time,layers={}){
    views=[];blits=0;
    draw(output,model,time,layers);
    assert.equal(blits,1,'present one complete frame');
    return views;
  }
  let prior;
  for(let step=1;step<=6;step++){
    const pair=sample(step);
    assert.equal(pair.length,2);
    for(let i=0;i<2;i++){
      assert(pair[i].count>10000);
      if(prior) assert(!pair[i].data.equals(prior[i].data),'both sides must develop');
    }
    assert.equal(sample(step).length,0,'hold the cached frame');
    if(step<6){
      const next=sample(step+.000001);
      for(let i=0;i<2;i++)assert(next[i].data.equals(pair[i].data),'step boundary jump');
    }
    prior=pair;
  }
  assert.equal(sample(1,{part0:false})[0].count,0);
  for(const [yaw,pitch] of [[0,0],[Math.PI/2,0],[Math.PI,0],[-.72,1.45],[2,-1.45]]){
    Object.assign(pose,{yaw,pitch,spread:0});
    if(model.id==='face'){
      const ball=sample(1)[0];
      assert(Math.abs(ball.width-ball.height)<=1);
      assert(Math.abs(ball.count-Math.PI*(ball.width/2)**2)<ball.count*.02);
    }
    const [full,target]=sample(6);
    pose.spread=1;
    const [split,reference]=sample(6);
    assert(split.count<full.count);
    assert(target.data.equals(reference.data));
  }
  console.log(model.id,'six paired stages, continuity, framing and separation passed');
}
