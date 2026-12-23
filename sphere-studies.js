// Orthographic construction studies. Y up, Z toward the viewer.
// Each chapter uses the same clock for its primitives and the corresponding surface.
window.SphereStudies = (() => {
  'use strict';
  const {sin,cos,abs,PI,max,min,sqrt,exp} = Math;
  const clamp = x=>max(0,min(1,x));
  const smooth = x=>clamp(x)**2*(3-2*clamp(x));
  const mix = (a,b,t)=>a+(b-a)*t;
  const bell = a=>exp(-a*a);
  const palette=['#80abc9','#65b8af','#e1aa6c','#c98f93','#a19acf','#89ad73'];
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const colors=palette.map(rgb);
  function study(id,title,desc,chapters) {
    return {id,title,desc,spheres:true,seconds:4.4,build:()=>[],
      steps:chapters.map(([title,short,tip,result])=>({title,short,tip,result})),
      layers:chapters.map(([label],i)=>({id:'part'+i,label,color:palette[i],defaultOn:true}))};
  }
  const models={
    pepper:study('pepper','青椒 · 从圆柱到果瓣','先搭果身，再用大小球叠出长果瓣。拖动两边的模型，观察同一部位从不同角度看到的轮廓。',[
      ['圆柱定果身','先看粗细和朝向','用短圆柱确定上半部的宽度。观察顶面圆的朝向，再沿轴线向下找果底。','定出果肩的宽度'],
      ['接倒圆台','从中段向果底收窄','把倒圆锥截去尖端，接在圆柱下面。收窄下口，保留能承托果瓣的宽底。','向下收窄，磨圆底边'],
      ['前后叠球','大球定肩，小球收底','沿前后两条中心线各叠三个正球。上球饱满，下球稍小，球心往轴线靠拢。','合并相邻球，保留纵向起伏'],
      ['补两侧果瓣','左右高低略有差别','在左右两侧各叠一组球。把接缝收成浅沟，让四瓣在顶部隆起，在底部分开。','压低瓣沟，错开果肩'],
      ['倒圆锥定果萼','尖端向下嵌入果肩','把小圆锥的尖端插进顶部凹处，摊开宽边，沿果肩贴出萼片。','摊开萼片，围住柄根'],
      ['短圆柱接柄','分段转向，逐渐变细','用几段短圆柱接出弯曲的果柄。顺着中心线消去接头，保留从粗到细的变化。','顺着弯曲的轴线接成果柄']
    ]),
    face:study('face','头像 · 从颅球到五官','从颅球和下颌块搭出头部，再把眉眼、鼻、口安放在脸的曲面上。拖动模型可对照正面和侧面。',[
      ['球体定颅骨','比较头顶与后脑','用正球概括颅骨。两侧略切平，留出太阳穴的位置，后脑仍保持圆润。','削平两侧，保留后脑'],
      ['长方体接下颌','收窄下颌，向前留出下巴','在球的前下方嵌入长方体。收进两个下角，把正面和侧面柔和地接到颅骨上。','从颧部逐渐收向下巴'],
      ['圆柱接颈部','耳廓用上下两球定位','颈柱接在头底偏后，给下巴留出空间。耳朵由两颗大小不同的球上下相叠，约在眉弓与鼻底之间。','接出颈部和耳廓'],
      ['圆锥定鼻部','从鼻根向鼻尖推出','沿面中线放一枚倾斜的小圆锥。鼻根窄，鼻底宽，转到侧面比较鼻尖与下巴的前后关系。','柔化鼻梁，分出鼻翼'],
      ['球体定眉眼','眼睑包住眼球','两个等大的球嵌进眉弓下方。跟随球面起伏塑出上下眼睑，用闭眼的弧线观察眼皮怎样包住球体。','顺着眼球弧度合上眼睑'],
      ['横圆柱定口部','嘴角随面部向后转','用一段横放的小圆柱确定口部宽度。将两端收进脸颊，分出上唇、下唇和下巴的转折。','嘴角向后收，柔化唇颏转折']
    ])
  };

  const pose={};
  function reset(model){
    Object.assign(pose,{yaw:model.id==='pepper'?-.38:-.48,pitch:model.id==='pepper'?.355:.055,spread:0});
  }
  // Shared depth buffer. Shade vertices before interpolation so a change of
  // triangle at a pixel cannot switch the material of an entire patch.
  const N=520, side=N/2;
  const buffer=document.createElement('canvas');
  buffer.width=buffer.height=N;
  const pen=buffer.getContext('2d'),pixels=pen.createImageData(N,N);
  const depth=new Float32Array(N*N);
  const points=new Float64Array(240*170*6);
  let ca,sa,cb,sb,scale;
  function triangle(a,b,c){
    const p=points,ax=p[a],ay=p[a+1],ux=p[b]-ax,uy=p[b+1]-ay,vx=p[c]-ax,vy=p[c+1]-ay;
    const det=ux*vy-uy*vx;
    // All patches have outward winding. Only front faces can win depth.
    if(det>=-1e-7)return;
    const x0=max(0,Math.ceil(ax+min(0,ux,vx))),x1=min(N-1,Math.floor(ax+max(0,ux,vx)));
    const y0=max(0,Math.ceil(ay+min(0,uy,vy))),y1=min(N-1,Math.floor(ay+max(0,uy,vy)));
    const data=pixels.data;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=((x-ax)*vy-(y-ay)*vx)/det,w=((y-ay)*ux-(x-ax)*uy)/det,t=1-u-w;
      if(min(t,u,w)<-1e-6)continue;
      const z=t*p[a+2]+u*p[b+2]+w*p[c+2],i=y*N+x;
      if(z<=depth[i])continue;
      depth[i]=z;
      for(let k=0;k<3;k++)data[i*4+k]=t*p[a+3+k]+u*p[b+3+k]+w*p[c+3+k];
      data[i*4+3]=255;
    }
  }
  // Rings run counterclockwise from +Z toward +X, rows from bottom to top.
  // Use the same grid throughout a morph, including at the longitudinal seam.
  function surface(cols,rows,at,color){
    const p=points,stride=cols*6;
    for(let j=0,i=0;j<=rows;j++)for(let k=0;k<cols;k++,i+=6){
      const [x,y,z,tint=1]=at(k*2*PI/cols,j/rows);
      const d=ca*z-sa*x;
      p[i]=side+(ca*x+sa*z)*scale;
      p[i+1]=side-(cb*y-sb*d)*scale;
      p[i+2]=(sb*y+cb*d)*scale;
      p[i+3]=tint;
    }
    for(let j=0,i=0;j<=rows;j++)for(let k=0;k<cols;k++,i+=6){
      // Borrow the adjacent tangent at a collapsed pole.
      const ring=i+(j===0?stride:j===rows?-stride:0);
      const a=k?ring-6:ring+stride-6,b=k===cols-1?ring-stride+6:ring+6;
      const c=j?i-stride:i,d=j<rows?i+stride:i;
      const ux=p[b]-p[a],uy=p[a+1]-p[b+1],uz=p[b+2]-p[a+2];
      const vx=p[d]-p[c],vy=p[c+1]-p[d+1],vz=p[d+2]-p[c+2];
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
      const len=sqrt(x*x+y*y+z*z)||1;
      const light=p[i+3]*(.59+.46*max(0,(-.48*x+.68*y+.55*z)/len)+.06*max(0,-y/len));
      for(let n=0;n<3;n++)p[i+3+n]=color[n]*light;
    }
    for(let j=0,i=0;j<rows;j++)for(let k=0;k<cols;k++,i+=6){
      const b=k===cols-1?i-stride+6:i+6;
      triangle(i,b,i+stride);
      triangle(b,b+stride,i+stride);
    }
  }
  // Closed circular sections with independent cap rings.
  function section(t){
    return [clamp((t-.1)/.8),min(1,t*10,(1-t)*10)];
  }
  function primitives(id,g,spread,first,last){
    const offset=1+spread*.63;
    function part(group,x,y,z,shape,rx,h,rz=rx,top=rx,roll=0,tilt=0,delay=0){
      if(group<first || group>last)return;
      const growth=group===0 && g[0] ? (id==='pepper'?1:.5+.5*g[0]) : smooth((g[group]-delay)/(1-delay));
      if(!growth)return;
      const ball=shape==='ball',box=shape==='box';
      const cr=cos(roll),sr=sin(roll),ct=cos(tilt),st=sin(tilt);
      surface(ball?56:64,ball?32:20,(a,t)=>{
        let u,v,w;
        if(ball){
          const lat=(t-.5)*PI;
          u=rx*cos(lat)*sin(a);v=rx*sin(lat);w=rx*cos(lat)*cos(a);
        } else {
          const [f,cap]=section(t);
          const r=cap*mix(rx,top,f)/(box?max(abs(sin(a)),abs(cos(a))):1);
          u=r*sin(a);v=h*(f-.5);w=r*cos(a)*rz/rx;
        }
        const q=v*ct-w*st;
        return [x*offset+growth*(u*cr-q*sr),y*offset+growth*(u*sr+q*cr),z*offset+growth*(w*ct+v*st)];
      },colors[group]);
    }
    if(id==='pepper'){
      part(0,0,.85-.49*g[0],0,'cylinder',.76,.98*g[0]);
      part(1,0,-.625,0,'frustum',.52,.99,.52,.76);
      for(let i=0;i<4;i++){
        const a=i*PI/2,dy=.07*sin(a);
        for(const [j,y,r] of [[0,.46,.57],[1,-.1,.52],[2,-.66,.43]]){
          const d=.56-.045*j;
          part(i%2?3:2,d*sin(a),y+dy,d*cos(a),'ball',r,0,r,r,0,0,j*.23);
        }
      }
      part(4,0,.92,0,'cone',.001,.34,.001,.39);
      part(5,0,1.16,0,'cylinder',.12,.31);
      part(5,.081,1.38,0,'cylinder',.102,.29,.102,.102,-.74,0,.35);
    }else{
      part(0,0,.38,-.13,'ball',.94);
      part(1,0,-.32,.21,'box',.635,1.33,.551);
      part(2,0,-.95,-.22,'cylinder',.46,1.12,.46,.46,0,.18);
      for(const s of [-1,1]){
        part(2,s*.805,.07,-.055,'ball',.148);
        part(2,s*.8,-.115,-.04,'ball',.117);
        part(4,s*.33,.063,.70,'ball',.185);
      }
      part(3,0,-.02,.858,'cone',.166,.56,.166,.001,0,-.41);
      part(5,0,-.47,.753,'cylinder',.089,.51,.089,.089,PI/2);
    }
  }
  // Interpolate the meridian of each solid, then sweep it around the axis.
  function profile(rows,t){
    const f=t*(rows.length-1),i=min(rows.length-2,Math.floor(f)),u=f-i;
    const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(rows.length-1,i+2)];
    return b.map((v,k)=>v+.5*u*((c[k]-a[k])+u*((2*a[k]-5*v+4*c[k]-d[k])+u*(3*(v-c[k])+d[k]-a[k]))));
  }
  const fruit=[[0,-.92],[.39,-1.065],[.59,-1.04],[.72,-.87],[.81,-.43],[.915,.17],
    [.945,.49],[.874,.78],[.68,.946],[.46,.957],[.245,.83],[0,.76]];
  const fruitRings=Array.from({length:71},(_,i)=>profile(fruit,i/70));
  function pepper(g){
    const [body,base,front,sides,cap,stem]=g;
    const round=max(front,sides);
    surface(120,70,(a,t)=>{
      const [f,end]=section(t),[radius,y]=fruitRings[Math.round(t*70)];
      const h=mix(.85-.98*body,-1.12,base);
      const taper=base*.24*max(0,1-2*f);
      const s=sin(a),c=cos(a);
      const ridge=(front*c*c+sides*s*s)*(1-.27*(2*c*s)**4);
      const r=mix((.76-taper)*end,radius,round)*(1+.214*ridge-.132*round*(2*c*s)**6);
      const seam=(2*c*s)**8*round;
      const lift=.064*s*sides+.143*ridge*Math.tanh(y*4)-.058*seam*Math.tanh(y*4);
      return [r*s,mix(mix(h,.85,f),y,round)+lift,r*c,1-.135*seam];
    },[121,169,77]);
    if(cap)surface(90,24,(a,t)=>{
      const lip=sin(t*PI),r=cap*(.135+.395*lip**2*(.73+.27*cos(5*a)))*min(1,t*8,(1-t)*8);
      return [r*sin(a),.77+cap*(.39*t+.136*lip+.047*cos(5*a)*lip),r*cos(a)];
    },[86,130,58]);
    if(stem)surface(48,32,(a,t)=>{
      const [f,end]=section(t),u=f*stem,r=(.137-.052*u)*end*stem*(1+.056*cos(6*a));
      return [.235*u*u+r*sin(a),1.052+.47*u-r*sin(a)*u*.65,r*cos(a)];
    },[100,144,65]);
  }

  // Height, half-width, front and back extents, in head coordinates.
  const head=[[ -1,0,.52,.52],[-.958,.24,.705,.28],[-.84,.435,.785,.025],
    [-.64,.575,.785,-.285],[-.40,.68,.82,-.6],[-.15,.754,.824,-.865],
    [.10,.795,.823,-.99],[.34,.818,.849,-1.042],[.59,.805,.80,-1.02],
    [.845,.735,.66,-.94],[1.076,.577,.442,-.75],[1.242,.348,.206,-.52],[1.31,0,-.14,-.14]];
  const clay=[235,211,184];
  const headRings=Array.from({length:159},(_,i)=>profile(head,i/158));
  function face(g){
    const [skull,jaw,neck,nose,eyes,mouth]=g;
    if(neck){
      surface(64,30,(a,t)=>{
        const [f,end]=section(t),r=(.437+.096*(1-f)**4)*end*neck;
        return [r*sin(a),-.38-1.13*(1-f)*neck,-.11-.21*(1-f)+r*cos(a)];
      },clay);
      for(const sign of [-1,1])surface(48,30,(a,t)=>{
        const angle=(t-.5)*PI,r=.158*cos(angle)*neck;
        const inset=bell((t-.53)/.17)*max(0,sign*sin(a));
        return [sign*.772+r*sin(a)*(1-.47*inset),.012+.242*neck*sin(angle),-.075+r*cos(a)-.06*sin(angle),1-.21*inset];
      },clay);
    }
    surface(208,158,(a,t)=>{
      const lat=(t-.5)*PI,s=sin(a),c=cos(a);
      const [height,width,front,back]=headRings[Math.round(t*158)];
      const r=.94*cos(lat),cut=.94-.102*skull;
      // The jaw passes through a squared-off block before rounding.
      const corner=sin(PI*jaw)*smooth((.36-height)/.58);
      const edge=1/max(abs(c),abs(s));
      const x=mix(max(-cut,min(cut,r*s)),width*s,jaw)*(1+.47*corner*(edge-1));
      const y=mix(.38+.94*sin(lat),height,jaw);
      const flat=(c>0?c*(1+.21*s*s):c)*(1+.38*corner*(edge-1));
      let z=mix(r*c-.13,mix(back,front,(flat+1)/2),jaw),tone=1;
      if(c>0){
        const u=abs(x),eye=(u-.326)/.195;
        const weight=smooth(c*3);
        let relief=jaw*(.065*bell((u-.435)/.24)*bell((y+.131)/.198)-.044*bell((y+.47)/.21)*bell((u-.526)/.174));
        // Bridge, tip, wings. Taper both width and projection toward the brow.
        const w=.103+.046*smooth((.19-y)/.45);
        relief+=nose*(.192*bell(x/w)*bell((y+.074)/.31)+.112*bell(x/.133)*bell((y+.185)/.108)
          +.104*bell((u-.133)/.072)*bell((y+.234)/.064));
        tone-=nose*.29*bell((u-.105)/.045)*bell((y+.262)/.021);
        // Shallow orbit with a continuous lid. No Boolean holes or floating eyes.
        const lid=.04+.041*eye*eye+.012*eye,brow=.247-.049*eye*eye+.018*eye;
        const span=smooth((1.14-abs(eye))/.32);
        relief+=eyes*bell(eye*.76)*(-.071*bell((y-.096)/.152)+.08*bell((y-.068)/.079)+.052*bell((y-brow)/.091));
        tone-=eyes*span*(.69*bell((y-lid)/.014)+.36*bell((y-brow)/.026));
        const line=-.488+.027*(u/.26)**2-.009*bell(x/.045);
        const lips=mouth*bell((x/.237)**2);
        relief+=lips*(.058*bell((y-line-.032)/.029)+.065*bell((y-line+.048)/.044)
          -.027*bell((y+.615)/.045)+.034*bell((y+.785)/.097));
        tone-=lips*(.43*bell((y-line)/.014)+.116*bell((y-line-.03)/.041));
        z+=weight*relief;
        tone=mix(1,tone,weight);
      }
      return [x,y,z,tone];
    },clay);
  }

  // Cache both colour and depth of completed layers. New primitives
  // still pass the same depth test, even when they grow behind old ones.
  const baseDepth=new Float32Array(N*N),basePixels=new Uint8ClampedArray(N*N*4);
  let baseKey='';
  function view(ctx,model,g,yaw,pitch,spread,target,x,y,size){
    ca=cos(yaw);sa=sin(yaw);cb=cos(pitch);sb=sin(pitch);
    scale=144/(1+.54*spread);
    pixels.data.fill(0);depth.fill(-Infinity);
    if(target){
      if(model.id==='pepper')pepper(g);else face(g);
    }else if(size===144){
      primitives(model.id,g,spread,0,5);
    }else{
      const active=g.findIndex(value=>value>0 && value<1);
      const end=active<0?6:active;
      const key=[model.id,yaw,pitch,spread,end,...g.slice(0,end)].join(',');
      if(key!==baseKey){
        primitives(model.id,g,spread,0,end-1);
        baseDepth.set(depth);basePixels.set(pixels.data);baseKey=key;
      }else{
        depth.set(baseDepth);pixels.data.set(basePixels);
      }
      if(active>=0)primitives(model.id,g,spread,active,active);
    }
    pen.putImageData(pixels,0,0);
    ctx.drawImage(buffer,x-size/2,y-size/2,size,size);
  }
  function progress(time,delay){
    return Array.from({length:6},(_,i)=>i===0?.64+.36*smooth((time-delay)/.68):smooth((time-i-delay)/.68));
  }
  // Compose on a separate canvas so the visible page receives a whole
  // pair together. Reuse held frames while the timeline is still running.
  const sheet=document.createElement('canvas');
  sheet.width=1120;sheet.height=700;
  let previous='';
  function draw(output,model,time,layers){
    const step=max(0,Math.ceil(time)-1);
    const current=model.steps[step];
    const left=progress(time,0).map((p,i)=>layers['part'+i]===false?0:p);
    const right=progress(time,.24);
    const key=[model.id,step,pose.yaw,pose.pitch,pose.spread,...left,...right].join(',');
    if(previous===key){
      output.drawImage(sheet,0,0);
      return;
    }
    const ctx=sheet.getContext('2d');
    SketchEngine.renderFrame(ctx,[],0,{},{});
    ctx.save();
    ctx.fillStyle='#c5cec9';ctx.fillRect(559,85,1,515);
    ctx.font='600 22px "PingFang SC", sans-serif';ctx.textAlign='center';
    ctx.fillStyle='#30443f';
    ctx.fillText('基本形体',286,72);ctx.fillText('逐步塑形',834,72);
    view(ctx,model,left,pose.yaw,pose.pitch,pose.spread,false,286,337,500);
    view(ctx,model,right,pose.yaw,pose.pitch,0,true,834,337,500);
    ctx.font='500 18px "PingFang SC", sans-serif';ctx.fillStyle='#42504d';
    ctx.fillText(current.title,286,629);ctx.fillText(current.result,834,629);
    ctx.restore();
    output.drawImage(sheet,0,0);
    previous=key;
  }
  function thumb(ctx,model,i){
    view(ctx,model,progress(i+1,0),-.48,.18,0,false,72,72,144);
  }
  return {models,pose,reset,draw,thumb};
})();
