// Cross sections of the live sculpture. Each horizontal plane cuts the
// triangles used for this frame, before projection, including moving parts.
window.FaceSection = (() => {
  'use strict';
  const distance=5.6;
  // Probe the front surface at symmetric offsets, in model coordinates.
  // These are comparison stations, not anatomical landmark predictions.
  const levels={
    eyes:{label:'眼部',height:.063,offset:.318},
    nose:{label:'鼻底',height:-.26,offset:.105},
    mouth:{label:'口部',height:-.47,offset:.22}
  };
  const valid=id=>Object.hasOwn(levels,id);
  const levelPitch=pose=>pose.perspective && valid(pose.probe)
    ? Math.asin(levels[pose.probe].height/distance) : 0;

  // Reuse storage across patches and frames. Nothing is copied or sliced
  // when the student is drawing without a section.
  let xyz=new Float64Array(0);
  function create(id) {
    const {height,offset,label}=levels[id];
    const segments=[];
    function reserve(count) {
      if (xyz.length<count*3) xyz=new Float64Array(count*3);
      return xyz;
    }
    function crossing(i,j) {
      const t=(height-xyz[i+1])/(xyz[j+1]-xyz[i+1]);
      return {x:xyz[i]+t*(xyz[j]-xyz[i]),z:xyz[i+2]+t*(xyz[j+2]-xyz[i+2])};
    }
    function triangle(i,j,k) {
      // Half-open edges own a vertex on the plane exactly once. Both edges
      // at the isolated vertex cross to the other side of the same face.
      const a=xyz[i+1]<height, b=xyz[j+1]<height, c=xyz[k+1]<height;
      if (a===b && b===c) return;
      const p=a!==b ? crossing(i,j) : crossing(i,k);
      const q=b!==c ? crossing(j,k) : crossing(i,k);
      if (Math.hypot(q.x-p.x,q.z-p.z)>1e-10) segments.push([p,q]);
    }
    function collect(cols,rows) {
      const stride=cols*3;
      for (let j=0,i=0;j<rows;j++) for (let k=0;k<cols;k++,i+=3) {
        const b=k===cols-1?i-stride+3:i+3;
        triangle(i,b,i+stride);
        triangle(b,b+stride,i+stride);
      }
    }
    function probes() {
      return [-offset,0,offset].flatMap((x,i)=>{
        let z=-Infinity;
        for (const [a,b] of segments) {
          if (x<Math.min(a.x,b.x)-1e-9 || x>Math.max(a.x,b.x)+1e-9) continue;
          const dz=Math.abs(a.x-b.x)<1e-10 ? Math.max(a.z,b.z) :
            a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x);
          z=Math.max(z,dz);
        }
        return Number.isFinite(z)?[{x,z,id:'ABC'[i]}]:[];
      });
    }
    return {height,label,segments,probes,collect,reserve};
  }

  // Coordinates here are measured in the same raster pixels as the z-buffer.
  function camera({yaw,pitch,perspective},height,scale) {
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
    const plan=({x,z})=>({x:ca*x+sa*z,y:ca*z-sa*x});
    const project=p=>{
      const {x,y:d}=plan(p),depth=sb*height+cb*d;
      const q=perspective?distance/(distance-depth):1;
      return {x:x*scale*q,y:(sb*d-cb*height)*scale*q,depth:depth*scale*q};
    };
    return {plan,project};
  }

  function draw(ctx,section,pose,raster) {
    const {depth,side,scale,x,y,size}=raster;
    const n=2*side;
    const {plan,project}=camera(pose,section.height,scale);
    const screen=p=>{
      const pt=project(p);
      const ix=Math.round(side+pt.x), iy=Math.round(side+pt.y);
      const hidden=ix<0 || iy<0 || ix>=n || iy>=n || pt.depth<depth[iy*n+ix]-3;
      return {x:x+pt.x*size/n,y:y+pt.y*size/n,hidden};
    };
    const marks=section.probes();
    const hits=marks.map(screen);
    const planLines=section.segments.map(line=>line.map(plan));
    if (!planLines.length) return section.label+'高度还没有碰到体块，继续播放或合拢体块';
    // All heights and stages share a fixed plan origin and ruler. Only
    // pulling the pieces apart changes the magnification.
    const k=78/(1+.56*pose.spread);
    const inset=p=>({x:154+k*p.x,y:332+k*p.y});
    const ink='#225a76', body='#203b43', teal='#087665', orange='#b94a24';
    const stroke=(lines,color,width)=>{
      ctx.beginPath();
      for (const [a,b] of lines) { ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); }
      ctx.lineCap='round';
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.stroke();
    };
    const pin=(p,color,radius)=>{
      ctx.beginPath();
      ctx.arc(p.x,p.y,radius,0,Math.PI*2);
      ctx.fillStyle=p.hidden?'#fffdf7':color;
      ctx.fill();
      ctx.strokeStyle=p.hidden?color:'#fffdf7';
      ctx.lineWidth=2;
      ctx.stroke();
    };
    ctx.save();
    ctx.textAlign='center';
    ctx.fillStyle=body;
    ctx.font='600 20px "PingFang SC", sans-serif';
    ctx.fillText(section.label+'截面 · 俯视',154,214);
    stroke(planLines.map(line=>line.map(inset)),ink,1.9);
    ctx.font='500 17px "PingFang SC", sans-serif';
    ctx.fillStyle=body;
    ctx.fillText('下方靠近观察者',154,456);
    ctx.fillText('空心点被遮挡',154,482);
    // Only visible intervals receive ink on the sculpture. A cap or a tall
    // flat side may leave a long chord, so sample that segment as well.
    const front=[];
    for (const [a,b] of section.segments) {
      const parts=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*scale/2));
      let start=screen(a);
      for (let i=1;i<=parts;i++) {
        const end=screen({x:a.x+(b.x-a.x)*i/parts,z:a.z+(b.z-a.z)*i/parts});
        if (!start.hidden && !end.hidden) front.push([start,end]);
        start=end;
      }
    }
    stroke(front,'#fffff3b0',4.3);
    stroke(front,teal,2.3);
    const dy=Math.max(...hits.map(p=>p.y))-Math.min(...hits.map(p=>p.y));
    if (hits.length===3 && dy>2) {
      const [a,,b]=[...hits].sort((a,b)=>a.x-b.x);
      ctx.setLineDash([5,5]);
      stroke(hits.map(p=>[p,{x:p.x<(a.x+b.x)/2?a.x-42:b.x+42,y:p.y}]),'#174e6f99',1.4);
      ctx.setLineDash([]);
    }
    // The middle station is warm in both projections. Draw hollow points
    // first so a coincident front mark is never buried behind a hidden one.
    for (const hidden of [true,false]) for (const [i,p] of marks.entries()) {
      if (hits[i].hidden!==hidden) continue;
      const color=p.id==='B'?orange:ink;
      pin(inset(plan(p)),color,4.5);
      pin(hits[i],color,5.5);
    }
    ctx.restore();
    if (hits.length<3) return '当前只截到部分体块，继续播放或合拢体块';
    const label=section.label+' · '+(pose.perspective?'透视':'正投影');
    if (Math.abs(pose.pitch-levelPitch(pose))<.0001) return label+' · 平视时等高的三点落在同一行';
    if (dy<.5) return label+' · 三点在纸上接近等高，试着抬高视点';
    return label+' · 三点实际等高，纸上高差约占纸高的 '+(100*dy/700).toFixed(1)+'%';
  }
  return {valid,create,camera,draw,levelPitch,distance};
})();
