// Render paper-space constructions at any size. The camera here is a local
// copy: even a sequence of trial views leaves the lesson and bookmark intact.
window.PlacementView = (() => {
  'use strict';
  const {viewBox,clipLine,length,point}=Placement;
  function svgNode(parent,tag,attrs,text) {
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    if (text) node.textContent=text;
    parent.append(node);
    return node;
  }

  function placeLabels(pins,lines,w,h,size) {
    const used=[],gap=size*1.24;
    for (const p of pins) {
      if (!p.label) continue;
      const width=size*(p.label.length+.18);
      let best=Infinity;
      for (const offset of [1,1.6,2.25]) for (let i=0;i<12;i++) {
        const angle=(i-3)*Math.PI/6;
        const at=point(p.x+Math.cos(angle)*gap*offset,p.y+Math.sin(angle)*gap*offset);
        if (at.x<width/2+3 || at.y<size*.65 || at.x>w-width/2-3 || at.y>h-size*.65) continue;
        let score=4*offset+i*.009;
        if (used.some(q=>Math.abs(at.x-q.x)<(width+q.width)/2+2 && Math.abs(at.y-q.y)<gap)) score+=500;
        if (pins.some(q=>length(at,q)<size*.92)) score+=200;
        if (score>=best) continue;
        for (const [a,b] of lines) {
          const dx=b.x-a.x,dy=b.y-a.y;
          const t=Math.max(0,Math.min(1,((at.x-a.x)*dx+(at.y-a.y)*dy)/(dx*dx+dy*dy||1)));
          if (Math.hypot(at.x-a.x-t*dx,at.y-a.y-t*dy)<size*.58) score+=6;
        }
        if (score<best) {
          best=score;
          p.at={...at,width,leader:offset>1.1};
        }
      }
      if (p.at) used.push(p.at);
    }
  }

  function paint(svg,focus,base,marks,animate=false,small=false) {
    const scale=small ? Math.max(1,295/svg.clientWidth) : Math.max(1,430/svg.clientWidth);
    const w=svg.clientWidth*scale,h=svg.clientHeight*scale;
    if (!w || !h) return;
    const fit=viewBox(focus,w,h,small?22:42);
    const map=fit.toView;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.replaceChildren();
    const pins=[],lines=[];
    const path=(mark,layer,ghost=false)=>{
      if (mark.point) {
        const p=map(mark.point);
        if (p.x>=0 && p.x<=w && p.y>=0 && p.y<=h) pins.push({...p,style:mark.style,label:mark.label});
        return;
      }
      let pts=mark.points.map(map);
      if (mark.extend) pts=clipLine(...pts,w,h);
      if (!pts || pts.length<2) return;
      if (!ghost && !['hidden','muted','wash','waste'].includes(mark.style)) {
        for (let i=1;i<pts.length;i++) lines.push([pts[i-1],pts[i]]);
        if (mark.closed) lines.push([pts[0],pts.at(-1)]);
      }
      const d=pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join('')+(mark.closed?'Z':'');
      const trace=animate && !ghost && ['hot','teal','blue'].includes(mark.style);
      svgNode(layer,'path',{d,class:'pen-'+mark.style+(trace?' ink-in':''),...(trace?{pathLength:1}:{})});
    };
    const ground=svgNode(svg,'g',{class:'place-ghost'});
    for (const mark of base) path(mark,ground,true);
    const front=svgNode(svg,'g',{class:'place-front'});
    for (const mark of marks) path(mark,front);
    const size=small?12:15*Math.min(scale,1.3);
    placeLabels(pins,lines,w,h,size);
    for (const p of pins) {
      const accent=p.style==='hot';
      const radius=small?3.2:p.style==='target'?8:accent?5.7:4.5;
      const g=svgNode(svg,'g',{class:'place-pin pin-'+p.style});
      if (p.at?.leader) svgNode(g,'line',{x1:p.x,y1:p.y,x2:p.at.x,y2:p.at.y});
      if (accent && !small) svgNode(g,'circle',{cx:p.x,cy:p.y,r:10.5,class:'pin-halo'});
      svgNode(g,'circle',{cx:p.x,cy:p.y,r:radius});
      if (p.at) svgNode(g,'text',{x:p.at.x,y:p.at.y,'font-size':size,'text-anchor':'middle',
        'dominant-baseline':'central'},p.label);
    }
    return fit;
  }
  function setup() {
    const el=id=>document.getElementById('place-'+id);
    const dialog=document.getElementById('placement');
    const paper=el('paper'),menu=el('topic'),small=el('small');
    const controls={yawDeg:el('yaw'),eyeY:el('eye'),dist:el('dist')};
    const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const panel=dialog.querySelector('.place-panel');
    let course,initial,camera,study,which,step,fit,trial,question,guess,checked,pointer,previousHeight;
    const topic=()=>study.topics[which];
    const current=()=>topic().frames[step];
    const task=()=>topic().trials[question];
    const leveled=()=>Math.abs(camera.eyeY-topic().level)<1e-7;
    function draw(animate=false) {
      if (!dialog.open) return;
      const t=topic();
      const focus=el('whole').checked && !trial?study.all:t.focus;
      const base=el('reference').checked && !trial ? study.base : [];
      const marks=trial ? task().marks.slice() : current().marks;
      if (trial && checked) {
        const {target}=task();
        for (const c of task().checks) marks.push(Placement.guide(c.a,c.b));
        if (checked.foot) {
          marks.push(Placement.edge(guess,checked.foot,'error'),Placement.edge(checked.foot,target,'teal'),
            Placement.dot(checked.foot,'','blue'));
        } else marks.push(Placement.edge(guess,target,'error'));
        marks.push(Placement.dot(target,'','target'));
      }
      fit=paint(paper,focus,base,marks,animate);
      if (!fit) return;
      if (trial && guess) {
        const p=fit.toView(guess);
        // On rotation keep a misplaced point visible. Never zoom in response
        // to pressing Check on the same size of sheet.
        if (p.x<0 || p.x>fit.w || p.y<0 || p.y>fit.h)
          fit=paint(paper,[...focus,guess],base,marks);
      }
      if (!small.hidden) paint(el('inset'),t.diagram.focus,[],t.diagram.marks,false,true);
      if (trial && guess) cursor();
    }
    function cursor() {
      let mark=paper.querySelector('.place-cursor');
      const p=fit.toView(guess);
      if (!mark) {
        mark=svgNode(paper,'g',{class:'place-cursor'});
        if (!checked) svgNode(mark,'circle',{cx:0,cy:0,r:11,class:'pin-halo'});
        svgNode(mark,'circle',{cx:0,cy:0,r:checked?3.5:5});
      }
      mark.setAttribute('transform','translate('+p.x+' '+p.y+')');
    }
    function refresh(animate=false) {
      const t=topic(), last=step===t.frames.length-1;
      dialog.classList.toggle('trying',trial);
      paper.dataset.edit=String(trial && !checked);
      paper.setAttribute('aria-label',trial?'点按落点或用方向键微调，回车核对':'分步作图，左右键切换步骤');
      const count=trial && t.trials.length>1 ? (question+1)+' / '+t.trials.length+'　':'';
      el('name').textContent=trial?count+(checked?'核对落点':'自己标出这一点'):current().title;
      el('instruction').textContent=trial?task().question:current().text;
      el('stages').hidden=trial;
      if (el('stages').children.length!==t.frames.length) {
        el('stages').replaceChildren(...t.frames.map((_,i)=>{
          const button=document.createElement('button');
          button.textContent=String(i+1);
          button.onclick=()=>{step=i; clearTrial(); refresh(true);};
          return button;
        }));
      }
      Array.from(el('stages').children).forEach((button,i)=>{
        button.setAttribute('aria-current',i===step && !trial?'step':'false');
        button.setAttribute('aria-label','第 '+(i+1)+' 笔，'+t.frames[i].title);
        button.title=t.frames[i].title;
      });
      small.hidden=!t.diagram || trial;
      if (!small.hidden) el('caption').textContent=t.diagram.caption||'俯视截面 · 下方为近侧';
      el('controls').hidden=!camera || trial;
      el('adjust').hidden=!camera || trial;
      el('adjust').textContent=dialog.classList.contains('adjusting')?'看步骤':t.section?'调截面与视角':'调视角';
      if (camera) {
        el('yaw-value').textContent=Math.round(camera.yawDeg)+'°';
        el('eye-value').textContent=camera.eyeY.toFixed(2);
        el('dist-value').textContent=camera.dist.toFixed(1);
        el('section').hidden=!t.section;
        if (t.section) el('section-value').textContent=t.section.y.toFixed(2);
        el('level').hidden=t.level==null;
        el('level').setAttribute('aria-pressed',String(leveled()));
        el('level').textContent=leveled()?'恢复高度':'平视此面';
        for (const [key,input] of Object.entries(controls)) input.value=camera[key];
      }
      el('reference').disabled=trial;
      el('whole').disabled=trial;
      el('feedback').hidden=!trial;
      el('try').disabled=!t.trials.length;
      el('try').title=t.trials.length?'遮住答案，自己找点':'正平视时交点重合，请先改变视点高度';
      el('try').textContent=trial?'回到分解':'自己试';
      el('prev').disabled=trial?!guess:step===0 && which===0;
      el('prev').textContent=trial?(checked?'修正':'清除'):'上一笔';
      el('next').disabled=trial && !guess;
      const afterCheck=question+1<t.trials.length?'下一点':'看分解';
      el('next').textContent=trial?(checked?afterCheck:'核对') : last?(which===study.topics.length-1?'回到开头':'下一组'):'下一笔';
      el('feedback').querySelector('.place-nudge').hidden=checked;
      draw(animate);
      if (trial) el('answer').textContent=checked ?
        checked.text+' 绿点是目标，红点是你的落点。':'点按或拖动，再用箭头微调。';
    }
    function adjust(show) {
      dialog.classList.toggle('adjusting',show);
      el('adjust').setAttribute('aria-pressed',String(show));
      panel.scrollTop=0;
    }
    function clearTrial() {
      adjust(false);
      question=0;
      trial=checked=false;
      pointer=guess=null;
    }
    function select(index,goBack=false) {
      clearTrial();
      which=index;
      step=goBack?topic().frames.length-1:0;
      menu.selectedIndex=which;
      refresh(true);
    }
    function rebuild() {
      study=PlacementLessons.build(course,camera,Number(el('slice').value)/100);
      study.topics.forEach((t,i)=>{
        const title=(i+1)+'　'+t.title;
        if (menu.options[i].text!==title) menu.options[i].text=title;
      });
      step=Math.min(step,topic().frames.length-1);
      refresh();
    }
    function restore() {
      camera={...initial};
      previousHeight=camera.eyeY;
      el('slice').value=0;
      rebuild();
    }
    function next() {
      if (trial) {
        if (!guess) return;
        if (!checked) {
          pointer=null;
          checked=Placement.deviation(guess,task(),fit.span,p=>{
            const {x,y}=fit.toView(p);
            return x>6 && y>6 && x<fit.w-6 && y<fit.h-6;
          });
        } else if (question+1<topic().trials.length) {
          question++;
          guess=null;
          checked=false;
        } else clearTrial();
      } else if (step===topic().frames.length-1) return select((which+1)%study.topics.length);
      else step++;
      panel.scrollTop=0;
      refresh(true);
    }
    function prev() {
      if (trial) {
        pointer=null;
        if (!checked) guess=null;
        checked=false;
        paper.focus({preventScroll:true});
      }
      else if (step>0) step--;
      else if (which>0) return select(which-1,true);
      panel.scrollTop=0;
      refresh();
    }
    function move(p) {
      const x=Math.min(fit.w,Math.max(0,p.x)),y=Math.min(fit.h,Math.max(0,p.y));
      guess=fit.toPaper(point(x,y));
      el('next').disabled=el('prev').disabled=false;
      cursor();
    }
    function locate(e) {
      move(new DOMPoint(e.clientX,e.clientY).matrixTransform(paper.getScreenCTM().inverse()));
    }
    function nudge(direction,amount=1) {
      const p=guess?fit.toView(guess):point(fit.w/2,fit.h/2);
      const [dx,dy]=arrows[direction];
      move(point(p.x+dx*amount,p.y+dy*amount));
    }
    paper.onpointerdown=e=>{
      if (!trial || checked || pointer!=null || e.button!==0) return;
      pointer=e.pointerId;
      paper.setPointerCapture(pointer);
      paper.focus({preventScroll:true});
      locate(e);
    };
    paper.onpointermove=e=>{ if (pointer===e.pointerId) locate(e); };
    paper.onlostpointercapture=paper.onpointerup=paper.onpointercancel=e=>{
      if (pointer===e.pointerId) pointer=null;
    };
    paper.onkeydown=e=>{
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key==='Enter') { e.preventDefault(); if (!e.repeat) next(); }
      else if (arrows[e.key]) {
        e.preventDefault();
        if (trial) { if (!checked) nudge(e.key,e.shiftKey?12:1); }
        else if (e.key==='ArrowRight') next();
        else if (e.key==='ArrowLeft') prev();
      }
    };
    for (const b of dialog.querySelectorAll('[data-shift]')) b.onclick=()=>nudge(b.dataset.shift,2);
    el('try').onclick=()=>{
      const active=trial;
      clearTrial();
      trial=!active;
      refresh();
      paper.focus({preventScroll:true});
    };
    el('next').onclick=next;
    el('prev').onclick=prev;
    el('adjust').onclick=()=>{
      adjust(!dialog.classList.contains('adjusting'));
      refresh();
    };
    el('reference').onchange=el('whole').onchange=()=>draw();
    menu.onchange=()=>select(menu.selectedIndex);
    el('level').onclick=()=>{
      if (leveled()) camera.eyeY=previousHeight===camera.eyeY ? Number(controls.eyeY.max) : previousHeight;
      else { previousHeight=camera.eyeY; camera.eyeY=topic().level; }
      rebuild();
    };
    for (const [key,input] of Object.entries(controls)) input.oninput=()=>{
      camera[key]=Number(input.value);
      rebuild();
    };
    el('slice').oninput=()=>rebuild();
    el('reset').onclick=restore;
    new ResizeObserver(()=>draw()).observe(paper);
    dialog.onclose=()=>{if (!dialog.open) { clearTrial(); study=fit=null; }};
    return (lesson,pose,chapter)=>{
      course=lesson.id;
      clearTrial();
      initial=pose?{...pose}:null;
      camera=initial?{...initial}:null;
      if (camera) {
        previousHeight=camera.eyeY;
        for (const input of Object.values(controls)) {
          const source=document.getElementById(input.id.replace('place-','ctrl-'));
          for (const key of ['min','max','step']) input[key]=source[key];
        }
        // A demonstration may also show the still-life tabletop support
        // edge-on, slightly below the minimum height of the main camera.
        if (course==='still-life') controls.eyeY.min=StillLife.box.y1;
      }
      el('slice').value=0;
      study=PlacementLessons.build(course,camera);
      el('title').textContent=(course==='face'?'人脸二维':document.getElementById('tab-'+course).textContent.trim())+' · 定位分解';
      menu.replaceChildren(...study.topics.map((t,i)=>new Option((i+1)+'　'+t.title,t.id)));
      const currentTopic=Placement.stageFor(study.topics,PlacementLessons.chapter(lesson,chapter));
      el('whole').checked=false;
      dialog.showModal();
      select(study.topics.indexOf(currentTopic));
    };
  }
  return {setup};
})();
