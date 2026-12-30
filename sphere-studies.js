// Orthographic construction studies. Y up, Z toward the viewer.
// One model, first assembled from solids and then carved in world coordinates.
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
      steps:chapters.map(([title,short,tip],i)=>({title,short,tip,seconds:i<6?2.65:5.4})),
      layers:chapters.slice(0,6).map(([label],i)=>({id:'part'+i,label,color:palette[i],defaultOn:true}))};
  }
  const models={
    pepper:study('pepper','青椒 · 从圆柱到果瓣','前六步搭出整颗青椒，再削去硬边、融合果瓣、压出纵沟，最后修整果萼和果柄。',[
      ['圆柱定果身','先看粗细和朝向','用短圆柱确定上半部的宽度。观察顶面圆的朝向，再沿轴线向下找果底。'],
      ['接倒圆台','从中段向果底收窄','把倒圆锥截去尖端，接在圆柱下面。收窄下口，保留能承托果瓣的宽底。'],
      ['前后叠球','大球定肩，小球收底','沿前后两条中心线各叠三个正球。上球饱满，下球稍小，球心往轴线靠拢。'],
      ['补两侧果瓣','左右高低略有差别','在左右两侧各叠一组球。保留球与球的交界，比较两侧肩部的高度。'],
      ['倒圆锥定果萼','尖端向下嵌入果肩','把小圆锥的尖端插进顶部凹处，宽边朝上，稍后再把它摊开成萼片。'],
      ['短圆柱接柄','分段转向，逐渐变细','用几段短圆柱接出弯曲的果柄。转动模型检查所有体块是否相接。'],
      ['切去底角','削平底端，收拢下缘','先统一果身的颜色，方便看清转折。在底面向上切，削去下排球过低的部分，再斜切圆台的底角。'],
      ['融合叠球','沿纵向抹平横缝','从果肩向下推，把每组三个球之间的横向凹陷填平。留下四个果瓣的大起伏。'],
      ['刻出瓣沟','向内压出四条浅沟','沿相邻果瓣的交界向下压。让沟底圆转，保持左右果肩有高低差，果底仍分成几瓣。'],
      ['摊开果萼','把锥口压成五片萼片','保留锥尖插入果肩的位置，拉开锥口的五处边缘，向下贴住果肩。'],
      ['修顺果柄','接通两段圆柱的轴线','保持柄根不动，沿转折处弯曲两段圆柱，再收细末端。拖动模型检查侧面的弧线。']
    ]),
    face:study('face','头像 · 从颅球到五官','先搭完整头像，再削颅侧和下颌角，融合头面，最后顺着面部的曲面收进五官。',[
      ['球体定颅骨','比较头顶与后脑','用正球概括颅骨。先保留完整球面，比较前额与后脑的位置。'],
      ['长方体接下颌','收窄下颌，向前留出下巴','在球的前下方嵌入长方体。暂时保留两个下角，观察下巴和颅球的前后关系。'],
      ['圆柱接颈部','耳廓用上下两球定位','颈柱接在头底偏后，给下巴留出空间。耳朵由两颗大小不同的球上下相叠，约在眉弓与鼻底之间。'],
      ['圆锥定鼻部','从鼻根向鼻尖推出','沿面中线放一枚倾斜的小圆锥。鼻根窄，鼻底宽，转到侧面比较鼻尖与下巴的前后关系。'],
      ['球体定眉眼','眼睑包住眼球','两个等大的球嵌进眉弓下方。保留部分球面，给后面的眼睑留出体积。'],
      ['横圆柱定口部','嘴角随面部向后转','用一段横放的小圆柱确定口部宽度。转到侧面，核对鼻尖、嘴唇和下巴的前后关系。'],
      ['切出侧面','削平颅侧，斜切下颌','统一颅球和颌块的颜色。先切出两侧太阳穴，再从两边斜削方块的下角，留出下巴。'],
      ['融合头面','从额角过渡到颧骨和下颌','沿球与方块的交界向下抹平硬边。保留颧骨的宽度，让脸颊逐渐收向下巴。'],
      ['修整耳颈','合并耳廓，放宽颈根','把耳朵上下两球连成耳廓，压出耳窝。顺势放宽颈柱的下端，保留下颌的转折。'],
      ['塑造鼻梁','收窄鼻根，柔化鼻翼','从鼻根向下收进圆锥，把锥底的硬边揉成鼻头和两侧鼻翼。侧看鼻尖仍是最突出的地方。'],
      ['包住眼球','压出眼窝，合拢眼睑','逐渐把球体嵌进眼窝，沿球面塑出眉弓与眼睑，保留闭眼时的弧线。'],
      ['收出口唇','让嘴角顺着脸颊向后转','先收横圆柱两端，再塑出唇线。比较下唇、唇下凹陷与下巴的起伏。']
    ])
  };

  const pose={};
  function reset(model){
    Object.assign(pose,{yaw:model.id==='pepper'?-.53:-.62,pitch:model.id==='pepper'?.355:.055,spread:0,slice:.5,perspective:false,marks:false,probe:''});
  }
  // Shared depth buffer. Shade vertices before interpolation so a change of
  // triangle at a pixel cannot switch the material of an entire patch.
  const N=680, side=N/2;
  const buffer=document.createElement('canvas');
  buffer.width=buffer.height=N;
  const pen=buffer.getContext('2d'),pixels=pen.createImageData(N,N);
  const depth=new Float64Array(N*N);
  const points=new Float64Array(240*170*6);
  let ca,sa,cb,sb,scale,monochrome=false,focal=0,sectionCut=null;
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
  function surface(cols,rows,at,color,gloss=0){
    const p=points,stride=cols*6;
    const raw=sectionCut?.reserve(cols*(rows+1));
    for(let j=0,i=0;j<=rows;j++)for(let k=0;k<cols;k++,i+=6){
      const [x,y,z,tint=1]=at(k*2*PI/cols,j/rows);
      if(raw){raw[i/2]=x;raw[i/2+1]=y;raw[i/2+2]=z;}
      const d=ca*z-sa*x;
      p[i]=side+(ca*x+sa*z)*scale;
      p[i+1]=side-(cb*y-sb*d)*scale;
      p[i+2]=(sb*y+cb*d)*scale;
      p[i+3]=tint;
    }
    if(sectionCut)sectionCut.collect(cols,rows);
    for(let j=0,i=0;j<=rows;j++)for(let k=0;k<cols;k++,i+=6){
      // Borrow the adjacent tangent at a collapsed pole.
      const ring=i+(j===0?stride:j===rows?-stride:0);
      const a=k?ring-6:ring+stride-6,b=k===cols-1?ring-stride+6:ring+6;
      const c=j?i-stride:i,d=j<rows?i+stride:i;
      const ux=p[b]-p[a],uy=p[a+1]-p[b+1],uz=p[b+2]-p[a+2];
      const vx=p[d]-p[c],vy=p[c+1]-p[d+1],vz=p[d+2]-p[c+2];
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
      const len=sqrt(x*x+y*y+z*z)||1;
      // A broad upper-left window, cool fill and a warm reflection from
      // below. Reflections follow the surface normal as the model rotates.
      const nx=x/len,ny=y/len,nz=z/len,tint=p[i+3];
      const base=monochrome?[218,214,206]:color;
      const shine=monochrome?0:gloss;
      const incidence=-.48*nx+.68*ny+.55*nz;
      const key=.5*(incidence+sqrt(incidence*incidence+.032));
      const light=monochrome?.36+.66*key+.05*max(0,ny):.44+.60*key+.06*max(0,ny);
      const bounce=max(0,-ny)*(monochrome?.15-.08*key:.13-.07*key);
      const rim=(1-clamp(nz))**3*max(0,nx*.8+ny*.2);
      const spec=max(0,-.273*nx+.386*ny+.88*nz);
      const windowLight=shine*(31*spec**12+98*spec**115);
      p[i+3]=tint*(base[0]*(light+bounce)+rim*(monochrome?18:29)+windowLight);
      p[i+4]=tint*(base[1]*(light+(monochrome?.96:.82)*bounce)+rim*(monochrome?18:34)+windowLight);
      p[i+5]=tint*(base[2]*(light+(monochrome?.92:.68)*bounce)+rim*(monochrome?20:44)+(monochrome?4:10)*(1-key)+windowLight*.93);
    }
    // Shade in camera space first. z/(1-z/f) is affine in screen
    // barycentrics (a scaled reciprocal depth), so occlusion remains exact.
    if(focal)for(let i=0;i<(rows+1)*stride;i+=6){
      const q=focal/(focal-p[i+2]);
      p[i]=side+(p[i]-side)*q;
      p[i+1]=side+(p[i+1]-side)*q;
      p[i+2]*=q;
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

  // Build a single list. Both the assembly and the fused skin use these exact
  // dimensions. Body solids lie on the world axes. Accessories have local axes.
  function parts(id){
    const list=[];
    function part(group,x,y,z,shape,rx,h=0,rz=rx,top=rx,roll=0,tilt=0,delay=0){
      list.push({group,x,y,z,shape,rx,h,rz,top,roll,tilt,delay});
    }
    if(id==='pepper'){
      part(0,0,.36,0,'cylinder',.76,.98);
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

    return list;
  }
  const solids={pepper:parts('pepper'),face:parts('face')};
  const clay=[220,214,204], green=[100,161,65], calyx=[77,126,52], stalk=[119,153,63];
  const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const isBody=(id,p)=>p.group<(id==='pepper'?4:2);

  // The far intersection of a ray with one of the construction solids.
  // Keep the furthest exit of the union, never an interior contact surface.
  function exit(p,ox,oy,oz,dx,dy,dz){
    const x=ox-p.x,y=oy-p.y,z=oz-p.z;
    if(p.shape==='ball'){
      const a=dx*dx+dy*dy+dz*dz,b=x*dx+y*dy+z*dz;
      const disc=b*b-a*(x*x+y*y+z*z-p.rx*p.rx);
      return disc>=0 ? (sqrt(disc)-b)/a : 0;
    }
    const half=p.h/2;
    let lo=0,hi=Infinity;
    if(abs(dy)<1e-9){
      if(abs(y)>half)return 0;
    }else{
      lo=max(0,(-y-Math.sign(dy)*half)/dy);
      hi=(-y+Math.sign(dy)*half)/dy;
    }
    if(hi<=lo)return 0;
    if(p.shape==='box'){
      // The chosen head origin lies inside the jaw block.
      return min(hi,dx?(Math.sign(dx)*p.rx-x)/dx:Infinity,dz?(Math.sign(dz)*p.rz-z)/dz:Infinity);
    }
    // Cylinder and frustum share the axis of the pepper. The ray starts
    // inside the cylinder. Intersect the conical wall and the two caps.
    const slope=(p.top-p.rx)/p.h;
    const rate=sqrt(dx*dx+dz*dz)-dy*slope;
    if(rate>0)hi=min(hi,(p.rx+(y+half)*slope)/rate);
    return hi>=lo?hi:0;
  }
  function cut(id,x,y,z,t){
    if(t===0)return [x,y,z];
    if(id==='face'){
      const temple=.94-.135*smooth(t*1.8);
      const jaw=1.09-.69*smooth((t-.27)/.73)+.56*(y+.98);
      const w=min(temple,jaw);
      return [max(-w,min(x,w)),y,z];
    }
    const floor=-1.19+.198*smooth(t*1.7);
    const r=sqrt(x*x+z*z);
    const bevel=-1.77+.51*smooth((t-.25)/.75)+.51*r;
    return [x,max(y,floor,bevel),z];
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
  // Height, half-width, front and back extents, in head coordinates.
  const head=[[ -1,0,.52,.52],[-.958,.24,.705,.28],[-.84,.435,.785,.025],
    [-.64,.575,.785,-.285],[-.40,.68,.82,-.6],[-.15,.754,.824,-.865],
    [.10,.795,.823,-.99],[.34,.818,.849,-1.042],[.59,.805,.80,-1.02],
    [.845,.735,.66,-.94],[1.076,.577,.442,-.75],[1.242,.348,.206,-.52],[1.31,0,-.14,-.14]];

  const headRings=Array.from({length:159},(_,i)=>profile(head,i/158));

  // Correspondence stays in world space, independent of camera and playback.
  // Sample the cut exterior along each modelling direction once. The same
  // vertices then travel along the surface as the sculpting front passes.
  const skins={};
  function skin(id){
    if(skins[id])return skins[id];
    const face=id==='face',cols=face?208:160,rows=face?158:70;
    const core=solids[id].filter(p=>isBody(id,p));
    const oy=face?.04:0,oz=face?.17:0;
    const vertices=[];
    for(let j=0;j<=rows;j++)for(let k=0;k<cols;k++){
      const a=k*2*PI/cols,s=sin(a),c=cos(a);
      let x,y,z;
      if(face){
        const [h,width,front,back]=headRings[j];
        x=width*s;y=h;z=mix(back,front,((c>0?c*(1+.21*s*s):c)+1)/2);
      }else{
        const [radius,h]=fruitRings[j];
        const r=radius*(1+.125*(1-(2*c*s)**4));
        x=r*s;y=h;z=r*c;
      }
      let distance=0;
      for(const p of core)distance=max(distance,exit(p,0,oy,oz,x,y-oy,z-oz));
      const start=cut(id,x*distance,oy+(y-oy)*distance,oz+(z-oz)*distance,1);
      vertices.push({start,x,y,z,s,c});
    }
    return skins[id]={cols,rows,vertices};
  }

  function fruitPoint({x,y,z,s,c},a,row,grooves){
    // The shoulders rise unequally. Grooves soften through the belly
    // and draw in at the blossom end instead of cutting straight slots.
    const radius=fruitRings[row][0];
    const seam=(2*c*s)**6;
    const turn=.043*sin(y*2.4)+.018*s;
    const lobe=1+.023*s+.012*c+.012*cos(3*a+y*2);
    const r=radius*(1.19-.055*(2*c*s)**4-(.11+.062*y*y)*seam)*lobe;
    const X=mix(x,r*(s+c*turn),grooves);
    const Z=mix(z,r*(c-s*turn),grooves);
    const pole=min(1,radius*3);
    const Y=y+pole*(.061*s-.029*c+(.09+.05*grooves-.118*grooves*seam)*Math.tanh(y*4));
    const tone=1-grooves*(.21*seam+.28*bell(radius/.43)*smooth(y*3));
    return [X,Y,Z,tone];
  }

  let carvingMesh;
  function carving(){
    if(!carvingMesh){
      const {vertices,cols,rows}=skin('pepper');
      const target=vertices.map((p,i)=>fruitPoint(p,(i%cols)*2*PI/cols,Math.floor(i/cols),1));
      carvingMesh=PepperCarving.prepare(target,cols,rows);
    }
    return carvingMesh;
  }

  function sculpt(id,time){
    const {cols,rows,vertices}=skin(id);
    const grooves=smooth(time-8),nose=smooth(time-9),eyes=smooth(time-10),mouth=smooth(time-11);
    let index=0;
    surface(cols,rows,(a,t)=>{
      const {start,x,y,z,s,c}=vertices[index++];
      const join=smooth((time-7-.48*(1-t))/.49);
      let X=x,Y=y,Z=z,tone=1;
      if(id==='pepper'){
        [X,Y,Z,tone]=fruitPoint(vertices[index-1],a,Math.round(t*rows),grooves);
      }else if(c>0){
        const u=abs(x),eye=(u-.318)/.19;
        const weight=smooth(c*3);
        // Sculptural facial planes: zygomatic arch, cheek hollow, jaw angle, and chin block.
        let relief=(.082*bell((u-.44)/.21)*bell((y+.115)/.175)
          -.062*bell((y+.46)/.20)*bell((u-.505)/.17)
          +.038*bell((u-.56)/.15)*bell((y+.56)/.18)
          +.048*bell(u/.175)*bell((y+.805)/.11));
        // Glabella keystone + crisp nasal bridge tapering to tip & alar wings.
        const w=.092+.044*smooth((.18-y)/.44);
        relief+=nose*(.218*bell(x/w)*bell((y+.072)/.30)+.118*bell(x/.122)*bell((y+.188)/.096)
          +.102*bell((u-.128)/.066)*bell((y+.234)/.058)
          +.038*bell(x/.11)*bell((y-.235)/.075));
        relief+=nose*(.032*bell(x/.044)*bell((y+.254)/.05)
          -.034*bell((u-.104)/.048)*bell((y+.262)/.032));
        tone-=nose*(.42*bell((u-.102)/.044)*bell((y+.262)/.022)+.16*bell((y+.282)/.034)*bell(u/.165));
        // Classical plaster brow overhang and recessed orbital socket (avoids puffy floating lids).
        const lid=.048+.034*eye*eye+.014*eye,brow=.248-.054*eye*eye+.022*eye;
        const span=smooth((1.08-abs(eye))/.30);
        relief+=eyes*bell(eye*.78)*(-.102*bell((y-.088)/.148)+.056*bell((y-.064)/.066)+.074*bell((y-brow)/.082));
        relief+=eyes*span*(.018*bell((y-lid-.024)/.024)-.018*bell((y-lid+.006)/.018)
          +.012*bell((y-lid+.054)/.028));
        tone-=eyes*span*(.44*bell((y-lid)/.016)+.24*bell((y-brow+.055)/.048)+.22*bell((y-brow)/.024));
        // Sculpted mouth barrel, shadowed upper lip plane, fuller lower lip & mentolabial crease.
        const line=-.485+.025*(u/.25)**2-.011*bell(x/.042);
        const lips=mouth*bell((x/.228)**2);
        relief+=lips*(.052*bell((y-line-.030)/.026)+.068*bell((y-line+.044)/.038)
          -.044*bell((y+.615)/.042)+.042*bell((y+.79)/.095));
        relief+=mouth*(.018*bell((u-.038)/.024)*bell((y+.375)/.068)
          -.022*bell((u-.222)/.036)*bell((y+.474)/.034));
        tone-=lips*(.36*bell((y-line)/.016)+.16*bell((y-line-.028)/.034)+.10*bell((y+.615)/.038));
        Z+=weight*relief;
        tone=mix(1,tone,weight);
      }
      return [mix(start[0],X,join),mix(start[1],Y,join),mix(start[2],Z,join),tone];
    },id==='pepper'?green:clay,id==='pepper'?.88*grooves:.02*eyes);
  }

  // Bend the two stem segments about one shared centreline. The cone and
  // cylinders retain their cap rings; the facial solids recede into the relief.
  function shapePart(p,id,a,t,x,y,z,f,cap,q){
    const s=sin(a),c=cos(a);
    if(id==='pepper'){
      if(p.group===4){
        const lip=sin(t*PI),r=(.135+.395*lip**2*(.73+.27*cos(5*a)))*cap;
        return [mix(x,r*s,q),mix(y,.77+.39*t+.136*lip+.047*cos(5*a)*lip,q),mix(z,r*c,q)];
      }
      const u=p.roll?.5+.5*f:.5*f;
      const rib=cos(7*a+.4*u);
      const r=(.137-.052*u)*cap*(1+.062*rib);
      return [mix(x,.235*u*u+r*s,q),mix(y,1.052+.47*u-r*s*u*.65,q),mix(z,r*c,q),1+q*(.055*rib-.08*(1-u))];
    }
    if(p.group===2){
      if(p.shape==='cylinder'){
        const r=(.437+.096*(1-f)**4)*cap;
        return [mix(x,r*s,q),mix(y,-1.51+1.13*f,q),mix(z,-.32+.21*f+r*c,q)];
      }
      const sign=Math.sign(p.x),v=p.y>0?.5+t*.5:t*.5;
      const angle=(v-.5)*PI,r=.158*cos(angle);
      const fold=bell((v-.53)/.215)*max(0,sign*s);
      const inset=fold*(.54+.43*bell((c-.19)/.45));
      return [mix(x,sign*.772+r*s*(1-.46*inset),q),mix(y,.012+.242*sin(angle),q),
        mix(z,-.075+r*c-.06*sin(angle),q),1-.30*inset*q];
    }
    if(p.group===3)return [x*(1-.17*q),y,z-q*(.21+.21*f)];
    if(p.group===4)return [x,y,z-.276*q];
    return [x,y,z-q*(.14+.25*(x/.26)**2)];
  }
  function renderPart(id,p,amount,spread,time){
    const {group,shape,rx,h,rz,top,roll,tilt,delay}=p;
    const growth=group===0 ? amount : smooth((amount-delay)/(1-delay));
    if(!growth)return;
    const core=isBody(id,p),ball=shape==='ball';
    const cr=cos(roll),sr=sin(roll),ct=cos(tilt),st=sin(tilt);
    const offset=1+spread*.63;
    const start=core?6:id==='pepper'?group+5:group+6;
    const q=smooth((time-start-.13)/.87);
    const material=id==='face'?clay:core?green:group===4?calyx:stalk;
    const color=blend(colors[group],material,smooth((time-start)*2.4));
    surface(ball?56:64,ball?32:30,(a,t)=>{
      const [f,cap]=section(t);
      const lat=(t-.5)*PI;
      const r=ball?rx*cos(lat):cap*mix(rx,top,f)/(shape==='box'?max(abs(sin(a)),abs(cos(a))):1);
      const u=r*sin(a),v=ball?rx*sin(lat):h*(f-.5),w=r*cos(a)*rz/rx;
      const b=v*ct-w*st;
      const x=p.x*offset+growth*(u*cr-b*sr),y=p.y*offset+growth*(u*sr+b*cr),z=p.z*offset+growth*(w*ct+v*st);
      if(core)return cut(id,x,y,z,clamp((time-6)/.81));
      return q?shapePart(p,id,a,t,x,y,z,f,cap,q):[x,y,z];
    },color,id==='pepper' && !core?.19*q:0);
  }

  function raster(id,time,layers,spread){
    pixels.data.fill(0);depth.fill(-Infinity);
    if(sectionCut)sectionCut.segments.length=0;
    if(time>=7)sculpt(id,time);
    for(const p of solids[id]){
      if(layers['part'+p.group]===false || (time>=7 && isBody(id,p)))continue;
      const amount=p.group===0 ? .76+.24*smooth(time) : clamp((time-p.group)/.87);
      if(amount)renderPart(id,p,amount,spread,time);
    }
  }

  // At the end of the cut the model is stationary. Resampling the same
  // surface on a joined grid changes edge coverage and interpolated normals.
  // Resolve those small differences over the hold before moving any vertices.
  let hold;
  function resample(id,yaw,pitch,time,plaster){
    const data=pixels.data;
    if(!hold || hold.id!==id || hold.yaw!==yaw || hold.pitch!==pitch || hold.plaster!==plaster || hold.focal!==focal){
      raster(id,6.81,{},0);
      const cutPixels=data.slice();
      raster(id,7,{},0);
      hold={id,yaw,pitch,plaster,focal,cutPixels,joined:data.slice()};
    }else if(sectionCut)raster(id,7,{},0);
    const w=smooth((time-6.81)/.19);
    const {cutPixels:a,joined:b}=hold;
    for(let i=0;i<data.length;i+=4){
      const opacity=mix(a[i+3],b[i+3],w);
      data[i+3]=opacity;
      if(!opacity)continue;
      const amount=b[i+3]*w/opacity;
      for(let k=i;k<i+3;k++)data[k]=mix(a[k],b[k],amount);
    }
  }
  function carvedView(ctx,time,layers,yaw,x,y,size,plaster,showGuides){
    const mesh=carving(),vertices=PepperCarving.sample(mesh,time);
    // Fixed magnification fits the original block even when seen diagonally.
    scale=.87*side/mesh.projectedRadius;
    const distance=showGuides && pose.perspective ? PepperCarving.distance*scale : 0;
    focal=distance;
    pixels.data.fill(0);
    depth.fill(-Infinity);
    monochrome=plaster;
    try{
      let i=0;
      surface(mesh.cols,mesh.rows,()=>vertices[i++],green,.88*smooth(time-5));
      if(layers.stem!==false){
        for(const p of solids.pepper)if(!isBody('pepper',p))renderPart('pepper',p,1,0,11);
      }
    }finally{monochrome=false;focal=0;}
    pen.putImageData(pixels,0,0);
    ctx.drawImage(buffer,x-size/2,y-size/2,size,size);
    if(!showGuides)return;
    const project=([u,v,w])=>{
      const d=ca*w-sa*u,dx=(ca*u+sa*w)*scale,dy=(sb*d-cb*v)*scale;
      const z=(sb*v+cb*d)*scale;
      const q=distance?distance/(distance-z):1;
      const visible=depth[Math.round(side+dy*q)*N+Math.round(side+dx*q)];
      return {x:x+dx*q*size/N,y:y+dy*q*size/N,hidden:z*q<visible-3};
    };
    PepperCarving.guides(ctx,mesh,vertices,{yaw,slice:pose.slice,marks:pose.marks},layers,project,time);
    return {mesh,vertices,project};
  }

  // Snapshot the same mesh and projection as the lesson without drawing
  // the answer. Resolve visibility now, before the next shared buffer draw.
  function sectionStudy(ctx,time,size,layers={}){
    const {yaw,pitch,slice,plaster,perspective}=pose;
    ca=cos(yaw);sa=sin(yaw);cb=cos(pitch);sb=sin(pitch);
    const {mesh,vertices,project}=carvedView(ctx,time,{box:false,section:false,stem:layers.stem},yaw,size/2,size/2,size,plaster,true);
    const h=PepperCarving.sliceHeight(slice);
    const paths=PepperCarving.section(mesh,vertices,h,project);
    const corners=PepperCarving.landmarks(paths);
    const [right,left,,,front,back]=mesh.bounds;
    const frame=[[-left,h,-back],[right,h,-back],[right,h,front],[-left,h,front]];
    const plan=([x,,z])=>({x:size/2+size*.25*(ca*x+sa*z),y:size/2+size*.25*(ca*z-sa*x)});
    // Transfer the point along the two world directions, before projection.
    // Screen-space interpolation would fail for the oblique perspective view.
    const guides=corners.map(([x,,z])=>{
      const lines=[[[-left,h,z],[right,h,z]],[[x,h,-back],[x,h,front]]];
      return {plan:lines.map(line=>line.map(plan)),view:lines.map(line=>line.map(project))};
    });
    return {
      guides,perspective,level:abs(pitch-PepperCarving.levelPitch(pose))<.0001,
      planBox:frame.map(plan),viewBox:frame.map(project),planPoints:corners.map(plan),
      viewPoints:corners.map(project),planLines:paths.map(edge=>edge.map(plan)),
      viewLines:PepperCarving.projectSection(paths,project)
    };
  }

  function view(ctx,model,time,layers,yaw,pitch,spread,x,y,size,plaster=false,showGuides=false){
    ca=cos(yaw);sa=sin(yaw);cb=cos(pitch);sb=sin(pitch);
    if(model.carve)return carvedView(ctx,time,layers,yaw,x,y,size,plaster,showGuides);
    const face=showGuides && model.id==='face';
    const perspective=face && pose.perspective;
    const cut=face && pose.probe ? FaceSection.create(pose.probe) : null;
    scale=(perspective?180:193)/(1+.56*spread);
    focal=perspective?FaceSection.distance*scale:0;
    sectionCut=cut;
    monochrome=!!plaster;
    try{
      if(time>6.81 && time<7)resample(model.id,yaw,pitch,time,monochrome);
      else raster(model.id,time,layers,spread);
    }finally{monochrome=false;focal=0;sectionCut=null;}
    pen.putImageData(pixels,0,0);
    ctx.drawImage(buffer,x-size/2,y-size/2,size,size);
    if(cut)return FaceSection.draw(ctx,cut,pose,{depth,side,scale,x,y,size});
  }
  const sheet=document.createElement('canvas');
  sheet.width=1120;sheet.height=700;
  const ctx=sheet.getContext('2d');
  let previous='',lastCaption='';
  function draw(output,model,time,layers){
    const step=max(0,Math.ceil(time)-1),current=model.steps[step];
    const hidden=model.layers.some(l=>layers[l.id]===false);
    // Looking inside a fused form first undoes the shaping, then separates
    // the actual components. Returning the slider restores the same instant.
    const inspection=time>6 && (hidden || pose.spread>0);
    const stamp=hidden?min(6,time):mix(time,min(6,time),smooth(pose.spread*2));
    const spread=time>6&&!hidden?max(0,pose.spread*2-1):pose.spread;
    const plaster=!!pose.plaster;
    const key=[model.id,model.carve,pose.slice,pose.perspective,pose.marks,pose.probe,time,pose.yaw,pose.pitch,pose.spread,plaster,...model.layers.map(l=>layers[l.id]!==false)].join(',');
    if(key!==previous){
      SketchEngine.renderFrame(ctx,[],0,{},{});
      ctx.save();
      ctx.textAlign='center';
      ctx.fillStyle=model.id==='pepper'?'#285f4c':'#455d81';
      ctx.font='600 21px "PingFang SC", sans-serif';
      const phase=model.carve?(pose.perspective?'减法 · 透视':'减法 · 正投影'):inspection?'查看基本体':step<6?'组合':step===6?'切削':step===7?'融合':'塑形';
      ctx.fillText(inspection?phase:phase+'   /   '+current.title,560,63);
      const overlay=view(ctx,model,stamp,layers,pose.yaw,pose.pitch,spread,560,model.carve?350:340,620,plaster,true);
      ctx.font='500 19px "PingFang SC", sans-serif';
      ctx.fillStyle='#42504d';
      const level=model.carve && layers.section!==false && abs(pose.pitch-PepperCarving.levelPitch(pose))<.0001;
      const caption=level?'平视截面 · 等高点投影在同一直线上':current.short;
      const guidance=inspection?'合拢并打开全部图层，回到当前塑形进度':caption;
      lastCaption=typeof overlay==='string'?overlay:guidance;
      ctx.fillText(lastCaption,560,649);
      ctx.restore();
      previous=key;
    }
    output.drawImage(sheet,0,0);
    return lastCaption;
  }
  function thumb(ctx,model,i){
    const size=ctx.canvas.width;
    ctx.clearRect(0,0,size,size);
    view(ctx,model,i+1,{},-.55,model.id==='pepper'?.34:.08,0,size/2,size/2,size);
  }
  return {models,pose,reset,draw,thumb,carving,sectionStudy};
})();
