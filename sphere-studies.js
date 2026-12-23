// Both views use the same centres and scalar radii in world space.
// +Y is up, +Z faces the observer at zero yaw.
window.SphereStudies = (() => {
  'use strict';
  const palette = ['#80abc9','#65b8af','#e1aa6c','#c98f93','#a19acf','#89ad73'];
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const models = {};
  function model(id, title, desc, groups) {
    const balls = [];
    const layers = groups.map(([label, short, tip, spheres], i) => {
      for (const [x,y,z,r] of spheres) balls.push({x,y,z,r,group:i});
      return { id:'part'+i, label, color:palette[i], defaultOn:true };
    });
    models[id] = {id, title, desc, layers, spheres:true, balls, seconds:5.8,
      steps:groups.map(([title,short,tip])=>({title,short,tip})), build:()=>[]};
  }
  function lobe(x,z,r,dy) {
    return [[x, .47+dy, z, r], [x*.98, -.04+dy, z*.98, r*.96],
      [x*.9, -.49+dy, z*.93, r*.82], [x*.83, -.86+dy, z*.88, r*.67]];
  }
  model('pepper','青椒 · 从圆球到果瓣','看清每个果瓣的肩部、腹部和底端。拖动模型，观察正球怎样沿深度方向互相遮挡。',[
    ['定位前瓣','一个大球定肩部','用一个正球定前瓣最饱满的位置。转动它，从任何方向看，单个球的轮廓都是圆。',[[0,.5,.55,.61]]],
    ['接出长果瓣','球心下移，半径递减','在大球下方叠入三个正球。球心略向里收，底端自然变窄。试试拆开，看清各球的大小。',lobe(0,.55,.61,.03).slice(1)],
    ['添加左瓣','往侧后方错开一组球','左瓣的球心向左后方移动，肩部稍高。观察两组球相交时，外缘在哪里交接。',lobe(-.62,.03,.56,.075)],
    ['添加右瓣','比较两侧的高低与宽窄','右瓣略低，底端向内收。转到正面，比较左右轮廓，避免把两侧画成镜像。',lobe(.61,.02,.59,-.04)],
    ['补足背面','转到背面检查厚度','在背后补进一组球。从正面看它被遮住，转到侧面就能看出它给果实增加的厚度。',lobe(.02,-.52,.57,.01)],
    ['接上果柄','用一串小球带出弯曲','让小球沿弯曲的中心线重叠。合形时弱化相邻球的接缝，保留果瓣之间的凹沟。',[[0,.85,0,.29],[-.03,1.02,0,.19],[0,1.15,0,.151],[.055,1.26,-.02,.14],[.14,1.35,-.04,.13],[.245,1.42,-.07,.12]]]
  ]);
  const pair = rows => rows.flatMap(([x,y,z,r])=>[[-x,y,z,r],[x,y,z,r]]);
  model('face','头像 · 球体与转折','从颅骨大球开始，用不同半径的正球定位面部体块。右侧把这些球接成头像，切出侧面和眼窝。',[
    ['定颅骨','先看头顶和后脑的体积','先把颅骨看成正球。右侧头像的太阳穴向内切，留下侧面。转到侧面检查后脑的厚度。',[[0,.425,-.17,.94]]],
    ['接下颌与下巴','从耳下向前下方收','一对球定下颌角，中间的小球定下巴。侧看下巴在面部前方，后脑在颈部上方。',[...pair([[.41,-.36,.13,.35],[.25,-.61,.41,.33]]),[0,-.77,.62,.286]]],
    ['建立脸部宽度','颧骨向两侧，口部向前','左右两球表示颧骨下方的体积，中央球托住口部。球心有前后之分，转动时近侧会遮住远侧。',[...pair([[.395,-.015,.446,.43]]),[0,-.385,.58,.387]]],
    ['找眉弓和眼球','眼球藏在眉弓下','成对的小球定位眼睛。右侧在眉弓下切出眼窝，只露出眼球朝前的一小部分。',pair([[.34,.35,.621,.273],[.34,.11,.723,.176]])],
    ['推出鼻部和嘴唇','沿面中线比较突出程度','从鼻根到鼻尖逐渐向前移球心，鼻翼分在两侧。转到侧面，比较鼻尖、嘴唇和下巴。',[[0,.20,.795,.149],[0,.085,.89,.142],[0,-.052,.985,.14],[0,-.157,1.072,.143],...pair([[.133,-.197,.961,.095],[.07,-.418,.922,.080],[.169,-.445,.86,.065]]),[0,-.531,.923,.097]]],
    ['补耳与颈部','从侧面复核头颈衔接','耳朵用上大下小的球组合。颈部由球向后下方延伸，注意颈根在下巴之后。', [...pair([[.825,.067,-.09,.163],[.82,-.104,-.067,.135],[.80,-.217,-.052,.10]]),[0,-.59,-.208,.54],[0,-.94,-.28,.538],[0,-1.29,-.36,.554]]]
  ]);

  // Polynomial smooth union of signed distances, in model units.
  function join(a,b,k) {
    const h = Math.max(0,k-Math.abs(a-b));
    return Math.min(a,b) - h*h/(4*k);
  }
  // Surface nets: one vertex in each sign-changing cell, connected around
  // crossing edges. Build the teaching target once, independent of the camera.
  function sculpt(model) {
    const head = model.id === 'face';
    const n=head?132:112, nn=n*n, size=n*nn, unit=3.84/(n-1), c=(n-1)/2;
    const field = new Float32Array(size).fill(1);
    for (const {x,y,z,r,group} of model.balls) {
      const k = head ? [.01,.21,.23,.18,.108,.14][group] : group===5 ? .074 : .185;
      const range = (r+k+.08)/unit;
      const bounds = p=>[Math.max(0,Math.floor(c+p/unit-range)),Math.min(n-1,Math.ceil(c+p/unit+range))];
      const [x0,x1]=bounds(x),[y0,y1]=bounds(y),[z0,z1]=bounds(z);
      for(let iz=z0;iz<=z1;iz++) for(let iy=y0;iy<=y1;iy++){
        const yz=((iz-c)*unit-z)**2+((iy-c)*unit-y)**2;
        for(let ix=x0,i=iz*nn+iy*n+x0;ix<=x1;ix++,i++){
          let d=Math.sqrt(((ix-c)*unit-x)**2+yz)-r;
          // Plane cuts are local to the cranium and jaw, before adding ears and neck.
          if(head && group===0) d=Math.max(d,Math.abs(ix-c)*unit-.80);
          if(head && group===1) d=Math.max(d,Math.abs(ix-c)*unit-.74-((iy-c)*unit+.36)*.60);
          field[i]=join(field[i],d,k);
        }
      }
    }
    if(head) for(let i=0;i<size;i++){
      const x=Math.abs(i%n-c)*unit,y=(Math.floor(i/n)%n-c)*unit,z=(Math.floor(i/nn)-c)*unit;
      let d=field[i];
      if(d>.14) continue;
      d=Math.max(d,-1.425-y);
      if(x>.8) d=Math.max(d,.124-Math.hypot(x-1.04,y-.04,z+.08));
      if(z>.4 && y>-.3 && y<.52) {
        const dx=x-.34,dy=y-.11;
        const socket=Math.hypot(dx,dy,z-1.195)-.34;
        d=-join(-d,socket,.045);
        const opening=Math.max(Math.hypot(dx,dy+.23)-.295, Math.hypot(dx,dy-.25)-.295,.78-z);
        d=Math.min(Math.max(d,-opening),Math.hypot(dx,dy,z-.723)-.176);
      }
      if(z>.73 && y<-.25) d=Math.max(d,Math.min(.015-Math.abs(y+.46+.17*x*x),z-.942+x*.27,.245-x));
      field[i]=d;
    }
    const axes=[1,n,nn], offsets=[0,1,n,n+1,nn,nn+1,nn+n,nn+n+1];
    const ids=new Int32Array(size), vertices=[], indices=[];
    for(let z=1;z<n-2;z++) for(let y=1;y<n-2;y++) for(let x=1,i=z*nn+y*n+1;x<n-2;x++,i++){
      if(Math.abs(field[i])>unit*2.3) continue;
      let count=0, sx=0,sy=0,sz=0;
      for(let m=0;m<8;m++) for(let axis=0;axis<3;axis++){
        if(m&(1<<axis))continue;
        const j=i+offsets[m],a=field[j],b=field[j+axes[axis]];
        if((a<0)===(b<0))continue;
        const u=a/(a-b);
        sx+=(m&1)+(axis===0?u:0);
        sy+=((m>>1)&1)+(axis===1?u:0);
        sz+=(m>>2)+(axis===2?u:0);
        count++;
      }
      if(!count) continue;
      let nx=0,ny=0,nz=0;
      for(const off of offsets){
        const j=i+off;
        nx+=field[j+1]-field[j-1];ny+=field[j+n]-field[j-n];nz+=field[j+nn]-field[j-nn];
      }
      const len=Math.hypot(nx,ny,nz)||1;
      const v=vertices.length/6;
      vertices.push((x-c+sx/count)*unit,(y-c+sy/count)*unit,(z-c+sz/count)*unit,nx/len,ny/len,nz/len);
      ids[i]=v;
      for(let axis=0;axis<3;axis++){
        if((field[i]<0)===(field[i+axes[axis]]<0)) continue;
        const a=axes[(axis+1)%3],b=axes[(axis+2)%3];
        indices.push(v,ids[i-a],ids[i-a-b],v,ids[i-a-b],ids[i-b]);
      }
    }
    // Soft accents follow the mesh as it turns.
    const tone=new Float32Array(vertices.length/6).fill(1);
    if(head) for(let i=0;i<vertices.length;i+=6){
      const x=Math.abs(vertices[i]),y=vertices[i+1],z=vertices[i+2];
      if(z<.64) continue;
      const u=(x-.34)/.19;
      if(Math.abs(u)<1){
        const lid=.11+.07*(1-u*u);
        tone[i/6]-=.53*Math.exp(-((y-lid)**2)/.00048);
        tone[i/6]-=.22*Math.exp(-((y-.304+.05*u*u)**2)/.0018);
      }
      if(x<.25) tone[i/6]-=.48*Math.exp(-((y+.46+.17*x*x)**2)/.0005);
    }
    return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),
      projected:new Float32Array(vertices.length),tone};
  }

  const colors=palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
  const targets = new Map();
  const N=520, center=N/2;
  const buffer=document.createElement('canvas');
  buffer.width=buffer.height=N;
  const pen=buffer.getContext('2d'), pixels=pen.createImageData(N,N);
  const depth=new Float32Array(N*N);
  const light=(x,y,z)=>.53+.50*Math.max(0,-.51*x+.76*y+.39*z)+.09*Math.max(0,x-y)+.08*(1-Math.abs(z))**3;
  function paint(i,rgb,value) {
    const data=pixels.data,p=i*4;
    data[p]=rgb[0]*value;data[p+1]=rgb[1]*value;data[p+2]=rgb[2]*value;data[p+3]=255;
  }
  function rotation(yaw,pitch){
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    return (x,y,z)=>[a*x+b*z,c*y-d*(a*z-b*x),d*y+c*(a*z-b*x)];
  }
  function sphere(x,y,z,r,color) {
    for(let v=Math.max(0,Math.ceil(y-r));v<=Math.min(N-1,y+r);v++){
      const dy=y-v, q=r*r-dy*dy, span=Math.sqrt(q);
      for(let u=Math.max(0,Math.ceil(x-span));u<=Math.min(N-1,x+span);u++){
        const dx=u-x, dz=Math.sqrt(Math.max(0,q-dx*dx)), i=v*N+u;
        if(z+dz<=depth[i]) continue;
        depth[i]=z+dz;
        paint(i,color,light(dx/r,dy/r,dz/r));
      }
    }
  }
  function raster(model,rotate,scale) {
    if(!targets.has(model.id)) targets.set(model.id,sculpt(model));
    const {vertices:v,indices:tri,projected,tone}=targets.get(model.id);
    for(let i=0;i<v.length;i+=6){
      const [x,y,z]=rotate(v[i],v[i+1],v[i+2]);
      const normal=rotate(v[i+3],v[i+4],v[i+5]);
      projected[i]=center+x*scale;projected[i+1]=center-y*scale;
      projected[i+2]=z*scale;
      projected[i+3]=light(...normal)*tone[i/6];
      projected[i+4]=v[i+1];
    }
    const p=projected,clay=[228,218,202],green=[122,164,83],stem=[99,129,64];
    for(let j=0;j<tri.length;j+=3){
      const a=tri[j]*6,b=tri[j+1]*6,c=tri[j+2]*6;
      const ax=p[a],ay=p[a+1],ux=p[b]-ax,uy=p[b+1]-ay,vx=p[c]-ax,vy=p[c+1]-ay;
      const det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-6)continue;
      const x0=Math.max(0,Math.ceil(ax+Math.min(0,ux,vx))),x1=Math.min(N-1,ax+Math.max(0,ux,vx));
      const y0=Math.max(0,Math.ceil(ay+Math.min(0,uy,vy))),y1=Math.min(N-1,ay+Math.max(0,uy,vy));
      const rgb=model.id==='face'?clay:(p[a+4]>1.1?stem:green);
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=((x-ax)*vy-(y-ay)*vx)/det,w=((y-ay)*ux-(x-ax)*uy)/det,t=1-u-w;
        if(Math.min(t,u,w)<-1e-6)continue;
        const z=t*p[a+2]+u*p[b+2]+w*p[c+2],i=y*N+x;
        if(z<=depth[i])continue;
        depth[i]=z;
        paint(i,rgb,t*p[a+3]+u*p[b+3]+w*p[c+3]);
      }
    }
  }
  function finish(ctx,cx,cy,size) {
    // Ambient contact between overlapping parts, computed from visible depths.
    const data=pixels.data;
    for(let i=N*12;i<depth.length-N*12;i++){
      const z=depth[i];
      if(z===-Infinity)continue;
      const shade=1-.075*(clamp((depth[i-10]-z-5)/20)+clamp((depth[i+10]-z-5)/20)+
        clamp((depth[i-N*10]-z-5)/20)+clamp((depth[i+N*10]-z-5)/20));
      for(let k=i*4;k<i*4+3;k++) data[k]*=shade;
    }
    pen.putImageData(pixels,0,0);
    ctx.drawImage(buffer,cx-size/2,cy-size/2,size,size);
  }
  function view(model,ctx,stage,rotate,spread,layers,target,cx,cy,size,fraction=1) {
    const count=model.balls.filter(b=>b.group===stage).length;
    let index=0,visible=0;
    depth.fill(-Infinity);pixels.data.fill(0);
    const scale=model.id==='face'?130:148;
    if(target) raster(model,rotate,scale);
    else for(const {x,y,z,r,group} of model.balls){
      if(group>stage || layers['part'+group]===false) continue;
      const progress=group===stage && stage>0 ? smooth(fraction*(count+1)/.8-index++) : 1;
      if(!progress) continue;
      visible++;
      const [u,v,w]=rotate(x,y,z);
      // Expand around the centre without stretching any ball.
      const zoom=scale/(1+spread*.69);
      sphere(center+u*zoom*(1+spread*.85),center-v*zoom*(1+spread*.85),w*zoom*(1+spread*.85),
        r*progress*zoom,colors[group]);
    }
    finish(ctx,cx,cy,size);
    return visible;
  }
  const pose={};
  function reset(model) {
    Object.assign(pose,{yaw:model.id==='pepper'?-.32:-.57,pitch:.13,spread:0});
  }
  function draw(ctx,model,time,layers) {
    const step=Math.max(0,Math.ceil(time)-1), fraction=clamp(time-step);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let turn=Math.sin(fraction*Math.PI)**2 * (step%2 ? .4 : -.43);
    let growth=fraction;
    // Hold the rear view at the end of step five, including when seeking.
    if(model.id==='pepper' && step>=4 && !reduced){
      const progress=smooth(fraction/.36);
      turn=-2.6*(step===4 ? progress : 1-progress);
      growth=clamp((fraction-.27)/.73);
    }
    const rotate=rotation(pose.yaw+(reduced ? 0 : turn),pose.pitch);
    SketchEngine.renderFrame(ctx,[],0,{},{});
    ctx.save();
    ctx.fillStyle='#c5cec9';ctx.fillRect(559,85,1,515);
    ctx.font='600 22px "PingFang SC", sans-serif';
    ctx.textAlign='center';
    ctx.fillStyle='#30443f';
    ctx.fillText('基础球体',286,72);ctx.fillText('合成形体',834,72);
    const total=view(model,ctx,step,rotate,pose.spread,layers,false,286,337,500,growth);
    view(model,ctx,step,rotate,0,layers,true,834,337,500);
    ctx.font='500 17px "PingFang SC", sans-serif';
    ctx.fillStyle='#42504d';
    ctx.fillText(total+' 个正球  ·  '+model.steps[step].title,286,629);
    ctx.fillText(model.id==='pepper'?'保留果瓣间的凹沟':'切出颅骨侧面和眼窝',834,629);
    ctx.restore();
  }
  function thumb(ctx,model,i) {
    view(model,ctx,i,rotation(model.id==='face'?-.57:(i===4?-2.92:-.32),.13),0,{},false,72,72,144);
  }
  return {models,pose,reset,draw,thumb};
})();
