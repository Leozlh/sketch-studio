// Subtractive study. Work in the same world coordinates as the additive
// pepper. A supporting plane touches the final mesh without cutting into it.
window.PepperCarving = (() => {
  'use strict';
  const { sin, cos, PI, min, max } = Math;
  const distance = 5.6;
  const sliceHeight = slice => (slice-.5)*1.72;
  // For an orbit about the origin the camera's world height is D sin(pitch).
  // A horizontal plane projects to a line when it contains the eye.
  const levelPitch = pose => pose.perspective ? Math.asin(sliceHeight(pose.slice)/distance) : 0;
  const chapters = [
    ['框住果身', '先定宽、高和深度', '果柄单独保留。看蓝框怎样包住果身，转到侧面再核对厚度。切换正投影和透视，看同一组平行棱在纸上是否收拢。'],
    ['削去四条竖棱', '观察竖棱被削成斜面', '把截面移到中段。先看左图四个角被削去多少，再转动果身，找每个新面与旧面相交的棱。'],
    ['从腰部向下收', '下端比肩部窄', '把截面从中段降到底部，比较左右和前后各收进多少。保留最宽处，别把整个果身一起缩小。'],
    ['斜切肩部', '比较各瓣肩部的高低', '从正面和侧面轮流看。肩部高低不同，切面贴着各自的转折走。打开“共面四点”，观察等高的四点为什么在纸上一高一低。'],
    ['削小棱角', '用短切面逼近曲面', '看截面上的直边怎样变短。各个平面只能削掉外凸的部分，果瓣之间向内凹的沟还没出现。'],
    ['刻出瓣沟', '凹处收进，保留瓣峰', '把截面移到中部，找出四道内凹。实线在前，虚线被果身遮住。关掉蓝框与截面，与加法最后一步比较同一颗青椒。']
  ];
  const model = {
    id: 'pepper', carve: true, spheres: true, build: () => [],
    title: '青椒 · 从方块削出果瓣',
    desc: '蓝框固定果身的范围。打开共面四点，点“平视截面”让四点排成一线，再移动截面核对前后遮挡。',
    steps: chapters.map(([title, short, tip]) => ({ title, short, tip, seconds: 4.2 })),
    layers: [
      { id: 'box', label: '原始包围框', color: '#43799b' },
      { id: 'section', label: '水平截面与俯视图', color: '#b63d2d' },
      { id: 'stem', label: '果萼与果柄', color: '#698748' }
    ]
  };

  // For a ray t*p, each plane n·x <= h limits t to h/(n·p).
  // All stages are nested. Moving planes interpolate their offsets, not
  // screen pixels. Only the last pass can reach non-convex grooves.
  function prepare(vertices, cols, rows) {
    const stages = [
      [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
      [], [], [], []
    ];
    function around(stage, count, slope, offset = 0) {
      for (let i = 0; i < count; i++) {
        const a = (i + offset) * 2 * PI / count;
        stages[stage].push([sin(a), slope, cos(a)]);
      }
    }
    around(1, 4, 0, .5);
    around(2, 8, -.48);
    around(2, 8, -1.6);
    around(3, 8, .85);
    for (const slope of [-3, -.95, -.2, 0, .38, 1.7, 3]) around(4, 16, slope);
    const bounds = [];
    const passes = stages.map((normals, stage) => normals.map(([a,b,c]) => {
      let h = -Infinity;
      for (const [x,y,z] of vertices) h = max(h, a*x + b*y + c*z);
      if (!stage) bounds.push(h);
      const outer = stage === 0 ? h : max(a*bounds[0], -a*bounds[1]) + max(b*bounds[2], -b*bounds[3]) +
        max(c*bounds[4], -c*bounds[5]);
      return { a, b, c, h, outer };
    }));
    // Cache completed passes for scrubbing and repeated camera changes.
    const limits = [];
    for (const planes of passes) {
      const prior = limits.at(-1);
      limits.push(vertices.map(([x,y,z], i) => {
        let k = prior ? prior[i] : Infinity;
        for (const {a,b,c,h} of planes) {
          const dot = a*x + b*y + c*z;
          if (dot > 0) k = min(k, h / dot);
        }
        return max(1,k);
      }));
    }
    // A tangent from the eye to the circumsphere bounds every possible
    // projected corner. Reserve this space once to keep the scale stable.
    const radius = Math.hypot(...[0,2,4].map(i => max(bounds[i],bounds[i+1])));
    const projectedRadius = radius / Math.sqrt(1-(radius/distance)**2);
    return { vertices, cols, rows, bounds, limits, passes, projectedRadius };
  }

  function sample(mesh, time) {
    const { limits, passes, vertices } = mesh;
    const stage = min(5, max(0, Math.ceil(time)-1));
    const t = min(1, max(0, (time - stage) / .9));
    const u = t*t*(3-2*t);
    if (stage === 5 && u === 1) return vertices;
    const moving = stage > 0 && stage < 5 && u < 1;
    const planes = moving && passes[stage].map(p => ({ ...p, h: p.outer + (p.h-p.outer)*u }));
    return vertices.map(([x,y,z,tone], i) => {
      let k = limits[moving ? stage-1 : min(stage,4)][i];
      if (moving) {
        for (const p of planes) {
          const dot = p.a*x + p.b*y + p.c*z;
          if (dot > 0) k = min(k, p.h / dot);
        }
      }
      if (stage === 5) k += (1-k)*u;
      return [x*k, y*k, z*k, stage === 5 ? 1 + (tone-1)*u : 1];
    });
  }

  // Intersect the very same triangle diagonals as the depth rasterizer.
  function section({cols, rows}, points, height, project) {
    const segments = [];
    function intersect(a,b,c) {
      if ((a[1] < height) === (b[1] < height) && (a[1] < height) === (c[1] < height)) return;
      const line = [];
      for (const [p,q] of [[a,b],[b,c],[c,a]]) {
        if ((p[1] < height) === (q[1] < height)) continue;
        const t = (height-p[1]) / (q[1]-p[1]);
        line.push([p[0]+t*(q[0]-p[0]), height, p[2]+t*(q[2]-p[2])]);
      }
      if (project) {
        // Use the same winding as the rasterizer, including at silhouettes
        // where a rounded pixel sample may fall outside the mesh.
        const p = project(a), q = project(b), r = project(c);
        line.back = (q.x-p.x)*(r.y-p.y) >= (q.y-p.y)*(r.x-p.x);
      }
      segments.push(line);
    }
    for (let j=0;j<rows;j++) for (let k=0;k<cols;k++) {
      const i=j*cols+k, b=j*cols+(k+1)%cols;
      intersect(points[i],points[b],points[i+cols]);
      intersect(points[b],points[b+cols],points[i+cols]);
    }
    return segments;
  }

  // Intersect the actual section with the four horizontal half-axes.
  // In a concavity, retain the outermost crossing on each ray.
  function landmarks(segments) {
    return [0,1,2,3].map(i => {
      const axis = i%2 === 0 ? 2 : 0, across = 2-axis;
      const sign = i<2 ? 1 : -1;
      let best = 0, point;
      for (const [a,b] of segments) {
        if ((a[across]<0) === (b[across]<0)) continue;
        const t = a[across]/(a[across]-b[across]);
        const d = sign*(a[axis]+t*(b[axis]-a[axis]));
        if (d <= best) continue;
        best = d;
        point = [0,a[1],0];
        point[axis] = sign*d;
      }
      return point;
    });
  }

  function markPlane(ctx, corners, map) {
    const dots = corners.map(map);
    ctx.save();
    ctx.strokeStyle = '#155066';
    ctx.fillStyle = '#89d7ed40';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5,4]);
    ctx.beginPath();
    dots.forEach(p => ctx.lineTo(p.x,p.y));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 15px system-ui';
    ctx.textBaseline = 'middle';
    const placed = [];
    const ys = dots.map(p => p.y);
    const edgeOn = max(...ys) - min(...ys) < 12;
    // At grazing angles projected points may coincide. Displace the
    // secondary label only and keep its leader on the exact projection.
    dots.map((p,i) => ({...p,i})).sort((a,b) => Number(a.hidden)-Number(b.hidden)).forEach(p => {
      const anchorY = p.y;
      if (edgeOn || placed.some(q => Math.hypot(p.x-q.x,p.y-q.y) < 25)) {
        const direction = edgeOn ? (p.hidden ? -1 : 1) : (anchorY < 300 ? 1 : -1);
        p.y += direction*32;
        if (placed.some(q => Math.hypot(p.x-q.x,p.y-q.y) < 25)) p.y -= direction*64;
        ctx.beginPath();
        ctx.moveTo(p.x,anchorY);
        ctx.lineTo(p.x,p.y);
        ctx.strokeStyle = '#fffdf3';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = '#14485c';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x,anchorY,4,0,2*PI);
        ctx.fillStyle = '#14485c';
        ctx.fill();
        ctx.strokeStyle = '#fffdf3';
        ctx.stroke();
      }
      placed.push(p);
      ctx.fillStyle = p.hidden ? '#fffdf3' : '#14485c';
      ctx.strokeStyle = p.hidden ? '#14485c' : '#fffdf3';
      ctx.beginPath();
      ctx.arc(p.x,p.y,11,0,2*PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText('ABCD'[p.i],p.x,p.y+.5);
    });
    ctx.restore();
  }

  // Keep the lesson and its exercises on the same visibility rule. A
  // continuous angular phase avoids restarting dashes at every mesh edge.
  function projectSection(segments, project) {
    return segments.map(segment => {
      const [a,b] = segment;
      const m = a.map((v,i) => (v+b[i])/2);
      const hidden = segment.back || project(m).hidden;
      return { a:project(a), b:project(b), hidden, gap:hidden && sin(Math.atan2(m[0],m[2])*54)<0 };
    });
  }

  function guides(ctx, mesh, points, pose, layers, project, time) {
    const [right,left,top,bottom,front,back] = mesh.bounds;
    const box = [];
    for (const y of [-bottom,top]) {
      box.push([-left,y,-back],[right,y,-back],[right,y,front],[-left,y,front]);
    }
    function line(a,b) {
      ctx.moveTo(a.x,a.y);
      ctx.lineTo(b.x,b.y);
    }
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    if (layers.box !== false) {
      ctx.strokeStyle = '#30658a';
      ctx.lineWidth = 1.65;
      ctx.setLineDash([7,5]);
      ctx.globalAlpha = .75;
      ctx.beginPath();
      const edges = [];
      for (let i=0;i<4;i++) edges.push([i,(i+1)%4],[i+4,4+(i+1)%4],[i,i+4]);
      edges.forEach(([i,j],k) => {
        const t = min(1,max(0,time*13-k));
        line(project(box[i]),project(box[i].map((v,n) => v+t*(box[j][n]-v))));
      });
      ctx.stroke();
    }
    if (layers.section !== false) {
      const height = sliceHeight(pose.slice);
      const segments = section(mesh, points, height, project);
      const plan = ([x,,z]) => ({ x: 157 + 62*(cos(pose.yaw)*x+sin(pose.yaw)*z),
        y: 338 + 62*(cos(pose.yaw)*z-sin(pose.yaw)*x) });
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
      ctx.strokeStyle = '#527386';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i=0;i<4;i++) line(plan(box[i]),plan(box[(i+1)%4]));
      ctx.stroke();
      ctx.strokeStyle = '#52738680';
      ctx.setLineDash([4,5]);
      ctx.beginPath();
      line({x:50,y:338},{x:264,y:338});
      line({x:157,y:231},{x:157,y:445});
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '500 19px "PingFang SC", sans-serif';
      ctx.fillStyle = '#315564';
      ctx.fillText('截面俯视图',157,206);
      ctx.fillText('近侧',157,477);
      // Compare widths in the model axes, independent of camera yaw.
      const extent = axis => {
        let lo=Infinity, hi=-Infinity;
        for (const line of segments) for (const p of line) {
          lo = min(lo,p[axis]);
          hi = max(hi,p[axis]);
        }
        return hi-lo;
      };
      if (segments.length) {
        const w = Math.round(100*extent(0)/(right+left));
        const d = Math.round(100*extent(2)/(front+back));
        ctx.fillText(`宽 ${w}%   深 ${d}%`,157,540);
        ctx.font = '16px "PingFang SC", sans-serif';
        ctx.fillText('相对原框，沿框边量',157,568);
      }
      ctx.strokeStyle = '#af3929';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (const [a,b] of segments) line(plan(a),plan(b));
      ctx.stroke();
      const projected = projectSection(segments,project);
      for (const hidden of [true,false]) {
        ctx.beginPath();
        for (const seg of projected) {
          if (seg.hidden !== hidden || seg.gap) continue;
          line(seg.a,seg.b);
        }
        ctx.globalAlpha = hidden ? .58 : 1;
        ctx.strokeStyle = '#fff7e8';
        ctx.lineWidth = hidden ? 1.6 : 5.2;
        ctx.stroke();
        if (!hidden) {
          ctx.strokeStyle = '#b92e20';
          ctx.lineWidth = 2.9;
          ctx.stroke();
        }
      }
      if (pose.marks) {
        const corners = landmarks(segments);
        if (corners.every(Boolean)) {
          markPlane(ctx,corners,plan);
          markPlane(ctx,corners,project);
        }
      }
    }
    ctx.restore();
  }

  // The existing two-dimensional sketch is an independent drawing. Find
  // support lines from its sampled graphite paths, never from the 3D camera.
  function buildDrawing() {
    const source = OrganicLessons.pepper.build();
    const contour = source.filter(o => o.id.startsWith('pep-final-body'))
      .flatMap(o => SketchEngine.sampleSmoothCurve(o.points, false, o.tension, 12));
    const support = (a,b) => max(...contour.map(p => a*p.x + b*p.y));
    const l = -support(-1,0), r = support(1,0), t = -support(0,-1), b = support(0,1);
    let polygon = [{x:l,y:t},{x:r,y:t},{x:r,y:b},{x:l,y:b}];
    const P = SketchEngine.PALETTE;
    const ops = source.filter(o => o.id === 'pep-axis' || (o.id.startsWith('pep-ref-') && o.type === 'fill'));
    const add = (step, layer, type, options) => ops.push({
      id: 'sub-' + ops.length, step, layer, type, color: P.blue, width: 1.5,
      t0: 0, t1: .85, fadeAfter: 4.05, fadeTo: .08, ...options
    });
    add(0,'guide','polyline',{ points: polygon, closed: true, t1: .58 });
    const stem = source.filter(o => o.id.startsWith('pep-final-stem') || o.id === 'pep-stem-cap');
    for (const o of stem) ops.push({ ...o, step: 0 });
    add(0,'guide','label',{ x:560, y:80, align:'center', fadeTo:0, text:'果柄单独定位，外框只包住果身' });
    const notes = [
      ['对齐最宽处', '先比果身的高和宽'],
      ['肩部留白', '比较两个上角的斜率'],
      ['下端收窄', '下角留白大于上角'],
      ['细分转折', '短线贴近外轮廓'],
      ['压进凹口', '找果蒂和瓣沟的位置']
    ];
    notes.forEach(([title, detail],step) => {
      const style = { fadeAfter: step+1, fadeTo:0, fadeDur:.12, align:'center' };
      add(step,'guide','label',{ ...style, x:182, y:299, text:title, font:'600 22px sans-serif' });
      add(step,'guide','label',{ ...style, x:182, y:333, text:detail, font:'16px sans-serif', color:P.graphite });
    });
    // Clip the previous convex outline and retain the discarded wedge.
    function shave(step, a, b, i, count) {
      const h = support(a,b);
      const kept = [], removed = [], edge = [];
      polygon.forEach((p,j) => {
        const q = polygon[(j+1)%polygon.length];
        const d = a*p.x + b*p.y - h, e = a*q.x + b*q.y - h;
        (d > 0 ? removed : kept).push(p);
        if ((d>0) === (e>0)) return;
        const u = d/(d-e);
        const hit = { x:p.x+u*(q.x-p.x), y:p.y+u*(q.y-p.y) };
        kept.push(hit);
        removed.push(hit);
        edge.push(hit);
      });
      if (edge.length < 2) return;
      polygon = kept;
      const t0 = i/count, t1 = (i+.9)/count;
      const color = step === 1 ? '#b4492f' : step === 2 ? '#247866' : '#805027';
      add(step,'waste','fill',{ t0, t1, points:removed, color, alpha:.24, fadeTo:0 });
      add(step,'cuts','polyline',{ t0, t1, points:edge.sort((p,q) => p.y-q.y), color, width:2.1 });
    }
    const cuts = [
      [[-1,-1],[1,-1]],
      [[-1,.5],[1,.5],[-.45,1],[.45,1]],
      [[-1,-.32],[1,-.32],[-.32,-1],[.32,-1],[-1,.16],[1,.16],[-.13,1],[.13,1]]
    ];
    cuts.forEach((group,i) => group.forEach(([a,b],j) => shave(i+1,a,b,j,group.length)));
    add(3,'cuts','polyline',{ points:polygon,closed:true,t0:.82,t1:1,color:P.graphite,width:1.3,alpha:.65 });
    for (const o of source) {
      if ((o.step === 4 && !stem.includes(o)) || o.step === 5) ops.push(o);
    }
    return ops;
  }
  const drawing = {
    id:'pepper', carve:true, title:'青椒 · 从外框切形', seconds:4, build:buildDrawing,
    desc:'从果身的外接矩形往里切。用角落的空白检查倾斜和宽度，最后再找凹口。',
    layers: [
      ...OrganicLessons.pepper.layers.filter(l => l.id !== 'shapes'),
      {id:'waste',label:'削去的空白',color:'#b4492f'}
    ],
    steps: [
      ['外框与果柄','先定果身，再标柄长','先画果身的上下左右四条边，再把果柄放在上边之外。蓝框是纸面量距工具，不能当作空间里的一个面。'],
      ['切出两肩','比较左上和右上的空白','从每个上角往两边量，连成一条斜线。两块红色空白的宽高差，决定了肩部往哪边偏。'],
      ['收小果底','先切大块，再切小块','从两侧往下收，比较下角留下的绿色空白。找准最低点，别让左右两瓣一起落在底线上。'],
      ['细分切线','长斜边分成短折线','只在直线离轮廓还远的地方补一刀。关掉“削去的空白”，单看折线能否读出上宽下窄。'],
      ['收进凹处','从切线转入瓣沟','外切线够不到凹口。先看柄根两边缺了多少，再从果底反找瓣沟的起点，按遮挡关系收线。'],
      ['加减法对照','同一轮廓，两种找形顺序','看左边的叠圆和右边的折线。先用圆检查体积，再用轮廓外的空白检查位置，最后加上明暗。']
    ].map(([title,short,tip]) => ({title,short,tip}))
  };
  return { model, drawing, prepare, sample, section, landmarks, guides, projectSection, distance, sliceHeight, levelPitch };
})();
