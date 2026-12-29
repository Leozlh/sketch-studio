// Point placement uses lesson coordinates throughout. Reference and answer
// share a square crop, so a resize never changes a measurement.
window.Practice = (() => {
  'use strict';
  const PE = PerspectiveEngine;
  const square = 600;
  const point = (p, name, hint) => ({ x:p.x, y:p.y, name, hint });

  function copyStudy(lesson, ops, camera) {
    let crop, targets, source, scene;
    if (lesson.id === 'pepper' || lesson.id === 'face') {
      // The authored paper study is independent of the 3D posing controls.
      source = OrganicLessons[lesson.id].build();
      const at = (id,i) => source.find(o => o.id === id).points.at(i);
      if (lesson.id === 'pepper') {
        crop = [282,55,550];
        targets = [
          point(at('pep-final-stem-l',0),'果柄顶端左角','先量顶端到上边的留白，再看它离画面中线有多远。'),
          point(at('pep-final-body-l',3),'左侧轮廓转折','比较左侧留白与上方留白，先定宽度，再定高度。'),
          point(at('pep-final-body-r',2),'右肩转折','看果柄顶端到肩部的落差。右肩和左侧最宽处并不等高。'),
          point(at('pep-final-body-r',-1),'中瓣底端','从柄根向下比一条垂线，检查中瓣偏向哪一边。')
        ];
      } else {
        crop = [263,39,600];
        targets = [
          point(at('fc-final-head-l',-1),'下巴中点','先定下巴，再看鼻尖和嘴角落在它的哪一侧。'),
          point(at('fc-ear-final',1),'耳廓上缘','比较耳顶和眉眼的高度，再量耳后到右边的留白。'),
          point(at('fc-nose-final',2),'鼻尖转折','对照下巴中点的垂线，找出鼻尖向左偏了多少。'),
          point(at('fc-lip-line',-1),'右侧嘴角','看嘴角在鼻底和下巴之间的高度，再核对它与鼻尖的水平距离。')
        ];
      }
    } else if (lesson.paper) {
      const pierce = lesson.id === 'cone-cross';
      scene = StillLife.scene(camera,pierce);
      const { cam, groups } = scene;
      const base = groups[0].map(cam.project);
      const tip = cam.project(groups[1].at(-1));
      const { base:center,u,v,r } = scene.solids[2];
      const rim = PE.buildCuttingCircle(cam,center,u,v,r);
      const foot = rim.circle.reduce((a,b) => a.y>b.y ? a : b);
      crop = [-130,0,1060];
      targets = [
        point(tip,'圆锥尖','比较锥尖到上边的距离，再检查它在底座上方的水平位置。'),
        point(base[3],'底座左前下角','沿左前竖棱向下量，核对落地位置。'),
        point(base[2],'底座右前下角','看两只前角之间的斜率。它们在同一桌面上，画面高度可能不同。'),
        point(foot,'右侧圆柱最低点','找底部椭圆的最低处。它和底座前沿的接触参照点可能分开。')
      ];
    } else {
      source = ops;
      const { bounds, points } = ops.practice;
      const side = Math.max(bounds.w,bounds.h)*1.23;
      crop = [bounds.minX+(bounds.w-side)/2,bounds.minY+(bounds.h-side)/2,side];
      targets = points.map(args => point(...args));
    }
    const [x,y,size] = crop;
    const tasks = targets.map(t => ({ ...t, x:(t.x-x)*square/size, y:(t.y-y)*square/size }));
    return { source, scene, crop, tasks, width:square, height:square };
  }

  function paintReference(canvas, study) {
    const image = document.createElement('canvas');
    image.width = study.scene ? 800 : SketchEngine.WIDTH;
    image.height = study.scene ? 1060 : SketchEngine.HEIGHT;
    const ctx = image.getContext('2d',{willReadFrequently:true});
    if (study.scene) {
      ModelView.render(ctx,{scene:study.scene,triangles:ModelView.mesh(study.scene)},'match');
    } else {
      // No margin notes or side-by-side miniatures in a reference tile.
      const strokes = study.source.filter(o => o.type !== 'label' && o.layer !== 'compare');
      SketchEngine.renderFrame(ctx,strokes,6,{ref:false,guide:false,axis:false,shapes:false,cuts:false},{});
    }
    const out = canvas.getContext('2d');
    const [x,y,side] = study.crop;
    out.fillStyle = study.scene ? '#e7eeee' : '#f7f6f1';
    out.fillRect(0,0,canvas.width,canvas.height);
    out.drawImage(image,x,y,side,side,0,0,canvas.width,canvas.height);
  }

  // A fresh square for each round. All answer points come from projecting
  // the actual solid, independently of the construction lines used to check it.
  function construction(round=0) {
    const index = round % 6;
    const yawDeg = [39,51,43,48,41,50][index];
    const eyeY = [3.05,2.7,3.15,2.45,2.85,3.1][index];
    const cam = PE.createCamera({cx:450,horizonY:93,dist:5.1,eyeY,subjectScale:60,yawDeg});
    const shape = PE.buildCuttingCircle(cam,{x:0,y:0,z:0},{x:1,y:0,z:0},{x:0,y:0,z:1},1.9);
    const [a,b,c,d] = shape.sqCorners;
    const { vpL:l, vpR:r } = cam;
    const center = shape.center;
    const [upA,upB,upC,upD] = PE.buildBox(cam,{
      x0:-1.9,x1:1.9,z0:-1.9,z1:1.9,y0:0,y1:1.45
    }).p.slice(4);
    const base = [[a,b],[b,c],[c,d],[d,a]];
    const letters = [[a,'A',-22,0],[b,'B',0,-25],[c,'C',22,0],[d,'D',0,28]];
    const tasks = [
      { ...point(d,'补出桌面近角 D','沿 AB 的方向找右灭点，沿 BC 的方向找左灭点。过 C 和 A 分别连接相应灭点，再向近处延长。'),
        prompt:'A、B、C 是水平正方形连续三个角。第四个角在哪里？',
        lines:base.slice(0,2), labels:letters.slice(0,3), proof:[[l,d],[r,d]] },
      { ...point(center,'找正方形中心的投影','连接 AC 和 BD。两条对角线在空间中相交，投影后依然相交。'),
        prompt:'在透视方框内，标出原正方形中心 O 的位置。',
        lines:base, labels:letters, proof:[[a,c],[b,d]] },
      { ...point(shape.midpoints[2],'找内切圆与 CD 的切点','原正方形的切点在 CD 中点。过 O 作与 BC 同向的线，向左灭点收拢，延长后与 CD 相交。'),
        prompt:'O 是圆心的投影。圆与 CD 的切点落在哪里？',
        lines:base, labels:[...letters,[center,'O',0,-25]], proof:[[l,shape.midpoints[2]]], circle:shape.circle },
      { ...point(upD,'把上层近角放到同一平面','从 D 竖直向上。上层的前沿和 CD 共用右灭点，侧边和 AD 共用左灭点。三条线交于同一点。'),
        prompt:'竖棱与桌面垂直。找出 D 正上方与三个蓝点等高的顶角。',
        lines:[...base,[a,upA],[b,upB],[c,upC],[upA,upB],[upB,upC]],
        labels:[letters[3],[upA,'',0,0],[upB,'',0,0],[upC,'',0,0]],
        proof:[[d,upD],[l,upD],[r,upD]] }
    ];
    return { width:900, height:560, tasks, l, r };
  }

  function deviation(guess,target,study) {
    const dx = guess.x-target.x, dy = guess.y-target.y;
    const error = Math.hypot(dx,dy) * 100 / study.width;
    const directions = [];
    if (Math.abs(dx) >= .001*study.width) directions.push((dx<0?'偏左':'偏右') + '纸宽的 '+(100*Math.abs(dx)/study.width).toFixed(1)+'%');
    if (Math.abs(dy) >= .001*study.height) directions.push((dy<0?'偏上':'偏下') + '纸高的 '+(100*Math.abs(dy)/study.height).toFixed(1)+'%');
    return { dx,dy,error, text:directions.join('，') || '位置吻合' };
  }

  function setup() {
    const dialog = document.getElementById('practice');
    const el = name => document.getElementById('practice-'+name);
    const paper = el('paper');
    const example = el('example');
    const reference = example.querySelector('svg');
    const ink = example.querySelector('canvas');
    const tracing = dialog.querySelector('.practice-answer canvas');
    const buttons = [...dialog.querySelectorAll('[data-drill]')];
    let mode, round=0, sessions, pointer, course;
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = sliceCanvas.height = 960;
    function sectionStudy(time,layers) {
      const ctx = sliceCanvas.getContext('2d');
      ctx.clearRect(0,0,960,960);
      ctx.save();
      ctx.scale(960/square,960/square);
      const data = SphereStudies.sectionStudy(ctx,time,square,layers);
      ctx.restore();
      const transfer = data.level ? '平视时，整个截面压成一条线。先找这一行，再检查左右位置。' :
        data.perspective ? '过目标点沿两组框边作线。透视图里，同向的线也要跟着框边收拢。' :
          '过目标点沿两组框边作线。在正投影中，平行的线仍然平行。';
      const tasks = data.viewPoints.map((p,i) => ({
        ...point(p,'还原截面点 '+'ABCD'[i],(p.hidden?'此点被遮挡。':'此点可见。')+transfer),
        prompt:'俯视图下方为近侧。参照蓝色角标，在模型上标出红圈的位置。'
      }));
      return { ...data,tasks,width:square,height:square };
    }
    const current = () => sessions[mode];
    const task = () => current().study.tasks[current().index];
    const make = study => ({ study, index:0, attempts:[], guess:null, checked:false, hint:false });
    const blue = '#225d8a', green = '#08705b', red = '#b03925';
    function shape(parent,type,attributes,text) {
      const node = document.createElementNS('http://www.w3.org/2000/svg',type);
      for (const [name,value] of Object.entries(attributes)) node.setAttribute(name,value);
      if (text) node.textContent = text;
      parent.append(node);
      return node;
    }
    function line(svg,a,b,color,width=2,dash='none') {
      shape(svg,'line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:color,'stroke-width':width,'stroke-dasharray':dash});
    }
    function label(svg,p,text,color,dx=0,dy=0) {
      shape(svg,'text',{x:p.x+dx,y:p.y+dy,'text-anchor':'middle','dominant-baseline':'central',
        'font-size':23,'font-weight':600,fill:color,stroke:'#f7f6f1','stroke-width':5,'paint-order':'stroke'},text);
    }
    function mark(svg,p,color,r=8) {
      shape(svg,'circle',{cx:p.x,cy:p.y,r,fill:color,stroke:'#fff','stroke-width':2.6});
    }
    function target(svg,p,color) {
      for (const [stroke,width] of [['white',7],[color,3]]) {
        shape(svg,'circle',{cx:p.x,cy:p.y,r:16,fill:'none',stroke,'stroke-width':width});
      }
      mark(svg,p,color,5);
    }
    function frame(svg,{width:w,height:h}) {
      svg.replaceChildren();
      if (el('grid').checked) {
        for (let i=1;i<4;i++) {
          const x = w*i/4, y = h*i/4;
          line(svg,{x,y:0},{x,y:h},'#206e695e',1.6,'7 5');
          line(svg,{x:0,y},{x:w,y},'#206e695e',1.6,'7 5');
        }
      }
      for (const y of [0,h-14]) line(svg,{x:w/2,y},{x:w/2,y:y+14},'#50635c',3);
      for (const x of [0,w-14]) line(svg,{x,y:h/2},{x:x+14,y:h/2},'#50635c',3);
    }
    function drawConstruction({l,r,width}, item, checked) {
      line(paper,{x:18,y:l.y},{x:width-18,y:l.y},'#67988a',2,'9 6');
      for (const [p,name] of [[l,'左灭点'],[r,'右灭点']]) {
        mark(paper,p,green,6);
        label(paper,p,name,green,0,-32);
      }
      for (const [a,b] of item.lines) line(paper,a,b,'#293732',3.3);
      if (checked) {
        if (item.circle) shape(paper,'polygon',{points:item.circle.map(p=>p.x+','+p.y).join(' '),
          stroke:green,'stroke-width':2.5,fill:'#2c75550b'});
        for (const [a,b] of item.proof) line(paper,a,b,green,2.8,'9 5');
      }
      for (const [p,name,dx,dy] of item.labels) {
        mark(paper,p,blue,7);
        if (name) label(paper,p,name,blue,dx,dy);
      }
    }
    function drawSlice(study,index,checked) {
      frame(reference,study);
      const loop = (svg,points,color) => shape(svg,'polygon',{
        points:points.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:color,'stroke-width':2.7
      });
      const contour = (svg,lines,stroke,width) => shape(svg,'path',{
        d:lines.map(([a,b])=>'M'+a.x+','+a.y+'L'+b.x+','+b.y).join(''),
        fill:'none',stroke,'stroke-linecap':'round','stroke-width':width
      });
      loop(reference,study.planBox,blue);
      contour(reference,study.planLines,green,3.6);
      label(reference,{x:300,y:567},'近侧',blue);
      loop(paper,study.viewBox,'#fff');
      shape(paper,'polygon',{points:study.viewBox.map(p=>p.x+','+p.y).join(' '),
        fill:'#92cbe830',stroke:blue,'stroke-width':2,'stroke-dasharray':'7 4'});
      mark(reference,study.planBox[0],blue,8);
      mark(paper,study.viewBox[0],blue,8);
      if (checked) {
        for (const hidden of [true,false]) {
          const parts = study.viewLines.filter(s=>s.hidden===hidden && !s.gap).map(s=>[s.a,s.b]);
          contour(paper,parts,'#fffcf0',hidden?3:7);
          if (!hidden) contour(paper,parts,green,3.5);
        }
        for (const [svg,lines] of [[reference,study.guides[index].plan],[paper,study.guides[index].view]]) {
          for (const [a,b] of lines) {
            line(svg,a,b,'#fff7e1',5,'10 5');
            line(svg,a,b,'#9d5311',2.3,'10 5');
          }
        }
      }
      for (let i=0;i<index;i++) {
        mark(reference,study.planPoints[i],green,7);
        mark(paper,study.viewPoints[i],green,7);
      }
      target(reference,study.planPoints[index],red);
    }
    function paint() {
      const { study, index, guess, checked, attempts } = current();
      const item = task();
      frame(paper,study);
      tracing.hidden = mode === 'construct' || (mode === 'copy' && !checked);
      if (mode === 'copy') {
        frame(reference,study);
        for (const previous of study.tasks.slice(0,index)) {
          mark(reference,previous,green,6);
          mark(paper,previous,green,6);
        }
        target(reference,item,red);
      } else if (mode==='slice') drawSlice(study,index,checked);
      else drawConstruction(study,item,checked);
      if (checked) {
        line(paper,guess,item,'#fff',6);
        line(paper,guess,item,red,3,'6 4');
        target(paper,item,green);
        mark(paper,guess,red,7);
        if (index === study.tasks.length-1 && mode==='copy') {
          for (const [i,{ guess:initial }] of attempts.entries()) {
            if (i===index) continue;
            line(paper,initial,study.tasks[i],red,2,'5 4');
            mark(paper,initial,red,5);
          }
        }
      } else if (guess) {
        const cursor = shape(paper,'g',{'data-guess':'',transform:'translate('+guess.x+' '+guess.y+')'});
        target(cursor,{x:0,y:0},red);
      }
    }
    function update() {
      const { study, index, guess, checked, hint, attempts } = current();
      const item = task();
      const last = index===study.tasks.length-1;
      el('count').textContent = (index+1)+' / '+study.tasks.length;
      el('question').textContent = item.name;
      el('instruction').textContent = item.prompt || '观察范画红圈，在另一张纸上标出相同位置。可拖动微调。';
      el('submit').disabled = !guess;
      el('submit').textContent = !checked ? '核对位置' : last ? (mode==='construct'?'换个视角':'再练一轮') : '下一点';
      el('retry').disabled = !guess;
      el('nudge').hidden = checked || !guess || hint;
      el('hint').disabled = checked && !last;
      el('hint').textContent = checked && last ? (hint?'看小结':'看提示') : hint && !checked ? '收起提示' : '看提示';
      paper.setAttribute('aria-disabled',String(checked));
      if (checked) {
        const result = deviation(guess,item,study);
        el('result').textContent = result.text+'。';
        if (last && !hint) {
          const mean = attempts.reduce((sum,p) => sum+p.error,0)/attempts.length;
          const worst = attempts.reduce((a,b) => a.error>=b.error?a:b);
          el('note').textContent = '首次落点平均偏差为纸宽的 '+mean.toFixed(1)+'%。'+
            (worst.error>=.1?'建议复练「'+worst.name+'」。':'四点都已对齐。');
        } else el('note').textContent = item.hint;
      } else {
        el('result').textContent = mode==='copy' ? '先比两侧留白，再比上下距离。' :
          mode==='slice' ? '先对齐蓝点，再看前后。' : '先看同组边朝哪个灭点收拢。';
        el('note').textContent = hint ? item.hint : '拖动或用方向键微调，回车核对。绿圈标出目标。';
      }
      paint();
    }
    function select(next) {
      pointer = null;
      mode = next;
      dialog.dataset.drill = mode;
      el('title').textContent = '落点练习 · '+(mode==='construct'?'两点透视':course);
      for (const btn of buttons) btn.setAttribute('aria-pressed',String(btn.dataset.drill===mode));
      example.hidden = mode==='construct';
      if (!example.hidden) {
        const ctx = tracing.getContext('2d');
        ctx.clearRect(0,0,960,960);
        ctx.drawImage(mode==='slice'?sliceCanvas:ink,0,0);
      }
      const {width,height} = current().study;
      paper.setAttribute('viewBox','0 0 '+width+' '+height);
      update();
    }
    function submit() {
      const s = current();
      if (!s.guess) return;
      pointer = null;
      if (!s.checked) {
        s.checked = true;
        s.hint = false;
        if (!s.attempts[s.index]) s.attempts.push({
          name:task().name, guess:s.guess, error:deviation(s.guess,task(),s.study).error
        });
      } else {
        if (s.index===s.study.tasks.length-1) {
          sessions[mode] = make(mode==='construct'?construction(++round):s.study);
        } else {
          s.index++;
          s.guess = null;
          s.checked = s.hint = false;
        }
        paper.focus({preventScroll:true});
      }
      update();
    }
    function place(x,y) {
      const s = current();
      const first = !s.guess;
      s.guess = { x:Math.min(s.study.width,Math.max(0,x)), y:Math.min(s.study.height,Math.max(0,y)) };
      if (first) update();
      else paper.querySelector('[data-guess]').setAttribute('transform','translate('+s.guess.x+' '+s.guess.y+')');
    }
    function locate(event) {
      const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(paper.getScreenCTM().inverse());
      place(p.x,p.y);
    }
    paper.onpointerdown = e => {
      if (pointer!==null || e.button!==0 || current().checked) return;
      pointer = e.pointerId;
      paper.setPointerCapture(pointer);
      paper.focus({preventScroll:true});
      locate(e);
    };
    paper.onpointermove = e => { if (pointer===e.pointerId) locate(e); };
    paper.onpointerup = paper.onpointercancel = paper.onlostpointercapture = e => {
      if (pointer===e.pointerId) pointer = null;
    };
    const arrows = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    function nudge(direction,amount) {
      const {guess,study,checked} = current();
      if (checked) return;
      const [dx,dy] = arrows[direction];
      place((guess?.x ?? study.width/2)+dx*amount,(guess?.y ?? study.height/2)+dy*amount);
    }
    for (const button of el('nudge').querySelectorAll('[data-move]')) {
      button.onclick = () => nudge(button.dataset.move,current().study.width/300);
    }
    paper.onkeydown = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key==='Enter') {
        e.preventDefault();
        if (!e.repeat) submit();
        return;
      }
      if (!arrows[e.key] || current().checked) return;
      e.preventDefault();
      nudge(e.key,e.shiftKey ? 15 : 1);
    };
    for (const button of buttons) button.onclick = () => select(button.dataset.drill);
    el('grid').onchange = paint;
    el('hint').onclick = () => { current().hint = !current().hint; update(); };
    el('retry').onclick = () => {
      pointer = null;
      Object.assign(current(),{checked:false,guess:null,hint:false});
      update();
      paper.focus({preventScroll:true});
    };
    el('submit').onclick = submit;
    dialog.onclose = () => { if (!dialog.open) pointer = sessions = null; };
    return (lesson,ops,camera,time,layers) => {
      const copy = copyStudy(lesson,ops,camera);
      paintReference(ink,copy);
      sessions = { copy:make(copy), construct:make(construction(round)) };
      course = document.getElementById('tab-'+lesson.id).textContent.trim();
      const slice = lesson.carve && lesson.spheres;
      dialog.querySelector('[data-drill="slice"]').hidden = !slice;
      if (slice) sessions.slice = make(sectionStudy(time,layers));
      select(slice?'slice':'copy');
      dialog.showModal();
    };
  }
  return { copyStudy, construction, deviation, setup };
})();
