// The guides use the same paper coordinates as the drawing. Clipping and
// magnification are presentation choices and never enter the construction.
window.Placement = (() => {
  'use strict';
  const PE = PerspectiveEngine;
  const point = (x,y) => ({x,y});
  const mix = (a,b,t) => point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
  const length = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const percent = t => (100*t).toFixed(1)+'%';
  const path = (points,style='ink',closed=false) => ({points,style,closed});
  const edge = (a,b,style='blue') => path([a,b],style);
  const guide = (a,b,style='guide') => ({ ...edge(a,b,style), extend:true });
  const loop = (points,style='ink') => path(points,style,true);
  const dot = (p,label='',style='blue') => ({point:p,label,style});
  const dots = (points,names='',style) => points.map((p,i)=>dot(p,names[i],style));
  const frame = (title,text,...marks) => ({title,text,marks:marks.flat(Infinity)});
  const check = (name,a,b) => ({name,a,b});
  const ask = (question,target,checks,...marks) => ({question,target,checks,marks:marks.flat(Infinity)});
  const topic = (id,title,chapters,focus,frames,trials,level) =>
    ({id,title,chapters,focus,frames,trials:[trials].flat().filter(Boolean),level});
  const bounds = points => PE.screenBounds(points);
  function rectangle({minX:l,maxX:r,minY:t,maxY:b}) {
    return [point(l,t),point(r,t),point(r,b),point(l,b)];
  }
  function boxEdges(box) {
    return box.edges.map(e=>edge(e.a,e.b,e.visible?'ink':'hidden'));
  }
  function rings(top,bottom) {
    return [loop(top.circle),loop(bottom.circle),edge(top.leftTangent,bottom.leftTangent,'ink'),
      edge(top.rightTangent,bottom.rightTangent,'ink')];
  }
  function cross(p) {
    return [check('水平线',p,point(p.x+1,p.y)),check('垂线',p,point(p.x,p.y+1))];
  }
  function ratio(p,a,b) {
    const total = length(a,b);
    return total<1e-7 ? '重合' : percent(length(p,a)/total);
  }
  function bearing(a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const h=dx>0?'右':'左',v=dy>0?'下':'上';
    return '向'+(Math.abs(dx)<Math.abs(dy)*.12?v:Math.abs(dy)<Math.abs(dx)*.12?h:h+v);
  }
  // The perpendicular foot is independent of zoom and of the two endpoints
  // used to describe a receding line. Both distances use the same page width.
  function deviation(p,trial,span,visible=()=>true) {
    const offsets = trial.checks.flatMap(({name,a,b})=>{
      const len=length(a,b);
      if (len<1e-7) return [];
      const along=((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/(len*len);
      const foot=mix(a,b,along);
      return [{name,foot,error:length(p,foot)/span}];
    }).sort((a,b)=>b.error-a.error);
    const {target:t}=trial;
    const error=length(t,p)/span;
    if (error < .005) return {error,offsets,text:'已对准。落点与目标相距不到图宽的 0.5%。'};
    const first=offsets.find(o=>o.error>.004 && visible(o.foot));
    const total='总偏差为图宽的 '+percent(error)+'。';
    if (!first) return {error,offsets,text:bearing(p,t)+'修正。'+total};
    const along=length(first.foot,t)/span;
    if (along<.005) return {error,offsets,text:bearing(p,t)+'回到'+first.name+'。'+total};
    const text='先'+bearing(p,first.foot)+'移到'+first.name+'，再沿线'+bearing(first.foot,t)+'找到绿点。'+total;
    return {error,offsets,text,foot:first.foot};
  }
  // Uniform fit even for very flat or edge-on planes. Limit a magnified
  // detail to the requested geometry. The context can be shown at full size.
  function viewBox(points,w,h,pad=42) {
    const b=bounds(points);
    const k=Math.min(Math.max(1,w-2*pad)/Math.max(1,b.w),Math.max(1,h-2*pad)/Math.max(1,b.h));
    const cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2;
    const toView=p=>point((p.x-cx)*k+w/2,(p.y-cy)*k+h/2);
    const toPaper=p=>point((p.x-w/2)/k+cx,(p.y-h/2)/k+cy);
    return {toView,toPaper,span:w/k,k,w,h};
  }
  function clipLine(a,b,w,h,pad=9) {
    let lo=-Infinity, hi=Infinity;
    for (const [key,extent] of [['x',w],['y',h]]) {
      const d=b[key]-a[key];
      if (Math.abs(d)<1e-8) {
        if (a[key]<pad || a[key]>extent-pad) return null;
        continue;
      }
      const t=(pad-a[key])/d, u=(extent-pad-a[key])/d;
      lo=Math.max(lo,Math.min(t,u));
      hi=Math.min(hi,Math.max(t,u));
    }
    if (!(lo<hi && Number.isFinite(lo) && Number.isFinite(hi))) return null;
    return [mix(a,b,lo),mix(a,b,hi)];
  }
  function stageFor(topics,chapter) {
    return topics.find(t=>t.chapters.includes(chapter)) || topics.at(-1);
  }
  return {point,mix,length,percent,path,edge,guide,loop,dot,dots,frame,check,ask,topic,
    bounds,rectangle,boxEdges,rings,cross,ratio,deviation,viewBox,clipLine,stageFor};
})();
