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
  const total=model.steps.length;
  assert(total>6);
  for(let step=1;step<=total;step++){
    const frame=sample(step);
    assert.equal(frame.length,1,'one model on the sheet');
    const current=frame[0];
    assert(current.count>10000);
    if(prior)assert(!current.data.equals(prior.data),'each step changes the model');
    assert.equal(sample(step).length,0,'hold the cached frame');
    if(step<total){
      const next=sample(step+.000001)[0];
      assert(next.data.equals(current.data),'step boundary jump '+step);
    }
    if(step>=7){
      const mid=sample(step-.5)[0];
      assert(!mid.data.equals(prior.data) && !mid.data.equals(current.data),'intermediate sculpt');
      assert(sample(step)[0].data.equals(current.data),'repeatable after rewind');
    }
    prior=current;
  }
  assert.equal(sample(1,{part0:false})[0].count,0);
  const assembly=sample(6)[0];
  pose.spread=.5;
  assert(sample(total)[0].data.equals(assembly.data),'undo shaping before disassembly');
  pose.spread=0;
  const final=sample(total)[0];
  assert(final.data.equals(prior.data),'return to the previous sculpt');
  for(const [yaw,pitch] of [[0,0],[Math.PI/2,0],[Math.PI,0],[-.72,1.45],[2,-1.45]]){
    Object.assign(pose,{yaw,pitch,spread:0});
    if(model.id==='face'){
      const ball=sample(1)[0];
      assert(Math.abs(ball.width-ball.height)<=1);
      assert(Math.abs(ball.count-Math.PI*(ball.width/2)**2)<ball.count*.02);
    }
    const full=sample(6)[0];
    const cut=sample(6.81)[0];
    // Re-tessellation of the cut exterior must not cause a one-frame pulse.
    const mid=sample(6.905)[0],end=sample(7)[0];
    for(let i=3;i<cut.data.length;i+=4){
      if(cut.data[i]===255 && end.data[i]===255){
        const a=cut.data[i-2],b=end.data[i-2],v=mid.data[i-2];
        assert(v>=Math.min(a,b) && v<=Math.max(a,b));
      }
    }
    assert(sample(total)[0].count>10000);
    pose.spread=1;
    assert(sample(total)[0].count<full.count);
  }
  reset(model);
  const colored=sample(total)[0];
  pose.plaster=true;
  const plaster=sample(total)[0];
  assert(!plaster.data.equals(colored.data),'plaster mode updates render');
  let maxChroma=0;
  for(let i=0;i<plaster.data.length;i+=4){
    if(plaster.data[i+3]!==255)continue;
    const r=plaster.data[i],g=plaster.data[i+1],b=plaster.data[i+2];
    maxChroma=Math.max(maxChroma,Math.abs(r-g),Math.abs(r-b),Math.abs(g-b));
  }
  assert(maxChroma<24,'plaster mode stays matte achromatic, got '+maxChroma);
  pose.plaster=false;
  console.log(model.id,total,'stages, continuity, framing, rewind, separation and plaster passed');
}
