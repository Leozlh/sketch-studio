// Each topic is a succession of constructions on a single unchanging sheet.
// Chapters are the one-based numbers printed in the lesson list.
window.PlacementLessons = (() => {
  'use strict';
  const PE=PerspectiveEngine;
  const {point,mix,length,percent,path,edge,guide,loop,dot,dots,frame,check,ask,
    topic,bounds,rectangle,boxEdges,rings,cross,ratio}=Placement;
  const horizontal=p=>guide(p,point(p.x+1,p.y));
  const plumb=p=>guide(p,point(p.x,p.y+1));
  const end=s=>({ x:s.base.x+s.h*s.axis.x,y:s.base.y+s.h*s.axis.y,z:s.base.z+s.h*s.axis.z });
  const circle=(cam,s,upper=false)=>PE.buildCuttingCircle(cam,upper?end(s):s.base,s.u,s.v,s.r);
  const diagonals=([a,b,c,d])=>[edge(a,c,'guide'),edge(b,d,'guide')];
  const stub=(a,b,style='blue')=>edge(a,mix(a,b,.23),style);
  const findCenter=([a,b,c,d],center,name='O')=>ask(
    '补出方框中心的投影 '+name+'。在心里连两条对角线，用它们的交点定位。',center,
    [check('第一条对角线',a,c),check('第二条对角线',b,d)],loop([a,b,c,d],'wash'),dots([a,b,c,d]));
  const rail=(top,bottom,key)=>edge(top[key],bottom[key],'ink');
  function limits(points) {
    return ['x','x','y','y'].map((k,i)=>points.reduce((p,q)=>
      (i%2 ? q[k]>p[k] : q[k]<p[k]) ? q : p));
  }
  function envelope(groups,chapters,solid='底座') {
    const all=groups.flat(), [l,r,t,b]=limits(all);
    const whole=bounds(all), main=bounds(groups[0]), column=bounds(groups[2]);
    const outer=rectangle(whole), base=rectangle(main), barrel=rectangle(column);
    const unit=column.w, count=n=>(n/unit).toFixed(2);
    const gap=Math.max(column.minX-main.maxX,main.minX-column.maxX);
    const overlap=Math.min(column.maxX,main.maxX)-Math.max(column.minX,main.minX);
    const space=Math.abs(gap)<.05*unit ? '两框几乎贴合。' : gap>0 ?
      '两框之间空出 '+count(gap)+' 个柱宽。' : '两框的横向范围重叠 '+count(overlap)+' 个柱宽，留意遮挡。';
    const target=base[2];
    return topic('extent','四点定外框',chapters,all,[
      frame('先卡一段柱宽','以圆柱两侧竖切线的间距为一份。平移笔杆比量全组，左右极点相距约 '+count(whole.w)+' 份。',
        loop(barrel,'wash'),plumb(l),plumb(r),edge(barrel[0],barrel[1],'hot'),dots([l,r],'左右')),
      frame('上下各找一个极点','保持刚才的单位。整组高约 '+count(whole.h)+' 个柱宽。先量最低处留白，再向上量。四个接触点不必落在框角。',
        loop(outer,'blue'),horizontal(t),horizontal(b),dots([l,r,t,b],'左右上下')),
      frame('把整体分成几块',solid+'在外框内占宽 '+percent(main.w/whole.w)+'、高 '+percent(main.h/whole.h)+'。'+space,
        loop(outer,'muted'),loop(base,'wash'),loop(barrel,'blue'),
        groups.filter((_,i)=>i!==0 && i!==2).map(ps=>loop(rectangle(bounds(ps)),'hidden'))),
      frame('检查右界和底界','取'+solid+'最右点 R 的垂线与最低点 B 的水平线。交点确定占位框的右下角，实体转角通常在框内。',
        loop(outer,'muted'),loop(base,'wash'),plumb(limits(groups[0])[1]),horizontal(limits(groups[0])[3]),
        dots([limits(groups[0])[1],limits(groups[0])[3]],'RB'),dot(target,'P','hot'))
    ],ask(solid+'的占位框右下角 P 在哪里？用 R 定左右，用 B 定上下。',target,cross(target),
      loop(outer,'muted'),loop(barrel,'ink'),dots([limits(groups[0])[1],limits(groups[0])[3]],'RB')));
  }

  function corners(cam,box,chapters,title) {
    const p=box.p;
    // Each index is tied to a solid corner. Sorting by screen x fails
    // when the viewer crosses the front of the box or looks along an edge.
    const a=p[7].depth<=p[6].depth ? 7 : 6, b=a===7?6:7;
    const [A,B,C,D]=[a,b,11-a,11-b].map(i=>p[i]);
    const [E,F,G,H]=[a,b,11-a,11-b].map(i=>p[i-4]);
    const upper=[A,B,D,C], lower=[E,F,H,G];
    const level=box.verts[4].y, flat=Math.abs(cam.eyeY-level)<1e-7;
    const high=cam.eyeY>level, name=flat?'平视顶面':high?'俯看顶面':'仰看顶面';
    const position=bounds(p);
    const measure='A 距框左 '+percent((A.x-position.minX)/position.w)+'，距框顶 '+percent((A.y-position.minY)/position.h)+'。';
    const collinear=flat?'视点与顶面等高，四个顶角压成一行。单凭两条顶边无法推回深度，要借底角往上吊垂线。':
      (high?'视点高于顶面，近角 A 在远角 D 的下方。':'视点低于顶面，近角 A 在远角 D 的上方。')+
      (cam.vpR.parallel?'AB 与画面平行，过 C 画水平线，再从 B 顺 AC 的灭点方向交出 D。':
      '沿 AC 的灭点方向过 B 作线，沿 AB 的灭点方向过 C 作线。');
    const ruled=[guide(A,B,'depth'),guide(A,C),edge(A,B,'teal'),edge(A,C),dots([A,B,C],'ABC')];
    const side=[edge(E,A,'ink'),edge(F,B,'ink'),edge(G,C,'ink')];
    const marks=[loop(lower,'ink'),...side,edge(A,B),edge(A,C),dots([A,B,C,H],'ABCH'),stub(B,D),stub(C,D,'teal')];
    const topChecks=flat ? [cross(A)[0],cross(H)[1]] :
      [check('从 B 引出的退线',B,D),check('从 C 引出的退线',C,D),check('角 H 的垂线',H,D)];
    return topic('corners',title,chapters,p,[
      frame('落下前顶角 A','先在占位框内取一个靠前的顶角。'+measure+'用垂线与水平线交叉检查。',
        loop(rectangle(position),'hidden'),horizontal(A),plumb(A),dot(A,'A','hot')),
      frame('分清两组棱','从 A 各沿一组棱找 B、C。先比每条边的倾斜，再量终点。两组边各用自己的灭点，水平边也可能保持平行。',ruled),
      frame(name,collinear,loop(upper,'wash'),ruled,
        flat?[loop(lower,'ink'),plumb(H),dot(H,'H')]:[guide(B,D),guide(C,D,'depth')],
        dot(D,'D','hot')),
      frame('从对应角检查高度','沿四个顶角落竖线，先量一条可见竖棱。底面两组棱沿用顶面的两个退向。后底角 H 应在 D 正下方，背棱用虚线。',
        loop(upper,'wash'),boxEdges(box),guide(H,D),
        dots([A,B,C,H],'ABCH'),dot(D,'D','hot'))
    ],[
      ask('从 A 沿绿色短线延伸，在底角 F 正上方找顶角 B。',B,
        [check('角 F 的垂线',F,B),check('从 A 引出的退线',A,B)],
        loop(lower),edge(E,A,'ink'),edge(G,C,'ink'),edge(A,C),stub(A,B,'teal'),dots([A,C,F],'ACF')),
      ask('已知底角 H。补出它正上方的顶角 D，让顶面的两组棱都能接上。',D,topChecks,marks)
    ],level);
  }

  function table(scene,chapters) {
    const {cam,groups,solids:[,,column]}=scene;
    const p=groups[0].map(cam.project);
    const [a,b]=[p[3],p[2]];
    const rim=circle(cam,column), o=rim.center, low=limits(rim.circle)[3];
    // In this particular still life, z(center) + r equals the front edge z.
    const touch=rim.midpoints[2], back=rim.midpoints[0];
    const diff=length(touch,low)/(rim.rightTangent.x-rim.leftTangent.x);
    const plane=loop([p[0],p[1],b,a],'wash');
    const direction=[guide(a,b),guide(o,back,'depth')];
    const vertices=dots([a,b,o],'ABO');
    const info=diff<.005?'当前视角两点几乎重合。改水平偏转角再看。':
      'T 和最低点 L 的距离约占柱宽的 '+percent(diff)+'。换角度，T 仍在线上，L 会沿轮廓移动。';
    return topic('table','同在桌面，哪里对齐',chapters,[...p.slice(0,4),...rim.circle],[
      frame('先找落地的前沿','A、B 在底座前沿。把 AB 延长，先保留它在画面里的斜度。桌面上其他点不一定在这条线上。',
        plane,guide(a,b),edge(a,b,'hot'),dots([a,b],'AB')),
      frame('从圆心投影找深度','O 是柱底圆心的投影。在这个摆放里，圆心相对前沿向后退了一个半径。过 O 顺底座侧棱的灭点方向作线。',
        plane,edge(p[0],a,'teal'),edge(p[1],b,'teal'),direction,vertices),
      frame('两条线交在 T','AB 的延长线恰好与这个底圆相切。沿深度方向过 O 到 T，接上圆弧。若把圆柱向后移，切点就会离开 AB。',
        plane,direction,loop(rim.circle),vertices,dot(touch,'T','hot')),
      frame('再找轮廓最低点','沿纸面水平线从下往上移，先碰到 L。'+info,
        edge(a,b),guide(a,b),edge(o,touch,'teal'),loop(rim.circle),horizontal(low),
        dot(o,'O'),dot(low,diff<.005?'':'L','teal'),dot(touch,'T','hot'))
    ],[
      ask('补出柱底与前沿延长线的切点 T。过 O 的绿色短线给出进深方向。',touch,
        [check('底座前沿',a,b),check('过 O 的深度线',back,o)],plane,edge(p[0],a),edge(p[1],b),stub(o,touch,'teal'),vertices),
      ask('T 是刚才找到的前切点。再从下向上推一条水平线，点出底圆在纸上的最低处 L。',low,
        [check('水平切线',low,point(low.x+1,low.y))],edge(a,b),guide(a,b),loop(rim.circle),dot(touch,'T'))
    ]);
  }

  function conePosition(scene,chapters) {
    const {cam,solids:[box,cone]}=scene;
    const p=scene.groups[0].map(cam.project).slice(4), [a,b,c,d]=p;
    const tip=cam.project(end(cone)), center=cam.project(cone.base);
    const mid=cam.project({x:(box.x0+box.x1)/2,y:box.y1,z:(box.z0+box.z1)/2});
    // Use the side whose depth edge occupies more space on this sheet.
    const [f,r]=length(a,d)>length(b,c)?[d,a]:[c,b];
    const s=cam.project({...cone.base,x:f===d?box.x0:box.x1});
    const t=circle(cam,cone).midpoints[2];
    const flat=Math.abs(box.y1-cam.eyeY)<1e-7;
    const support=[loop(p,'wash'),dot(tip,'V'),dot(s,'S')];
    const along=ratio(s,f,r);
    return topic('cone','锥心偏离底座中心',chapters,[...p,tip,t],[
      frame('把两个中心分开',flat?'此时看不出顶面的中心 M。先从锥尖 V 垂直下落，确定锥心在这一行上的位置。':
        '底座顶面两条对角线交在 M。从锥尖 V 引垂线，先确定锥心的横向位置。观察垂线是否通过 M。',
        loop(p,'wash'),diagonals(p),plumb(tip),dot(mid,'M'),dot(tip,'V','hot')),
      frame('在侧棱量出深度',flat?'顶面刚好侧对视线。前后位置要从另一视角比量，单看这一行无法判定。':
        '在侧棱 FR 上，从前角 F 向后角 R 量纸上长度的 '+along+'，标出与锥心同样深的 S。改变视角要重新量。',
        support,edge(f,r,'hot'),dots([f,r],'FR')),
      frame('过 S 接入同组退线',flat?'O 在顶面这一行与锥尖垂线的交点上。向上移动视点，再判断 O 到底离前沿多远。':
        '沿顶面前沿的退向过 S 作线。它和锥尖垂线的交点 O 才是锥心投影。检查 O 与 M 之间的偏移。',
        support,edge(c,d,'teal'),guide(s,center,'depth'),plumb(tip),dot(mid,'M'),dot(center,'O','hot')),
      frame('用锥底前切点复核','从 O 沿进深方向量到前切点 T。这个底圆会探出底座的前沿。即使边界互相超出，圆与顶面仍在同一平面内。',
        loop(p,'wash'),edge(c,d,'teal'),loop(circle(cam,cone).circle),edge(tip,center),edge(center,t,'hot'),
        dots([tip,center],'VO'),dot(t,'T','hot'))
    ],[
      ...flat?[]:[findCenter(p,mid,'M'),ask('在侧棱 FR 上，从 F 朝 R 量 '+along+'，标出与锥心同深的 S。',s,
        [check('侧棱 FR',f,r)],loop(p,'wash'),dot(mid,'M'),edge(f,r,'teal'),dots([f,r],'FR'))],
      ask('锥尖是 V，侧棱上的 S 与锥心同深。标出锥底圆心的投影 O。',center,
        [check('锥尖垂线',tip,center),check('从 S 引出的退线',s,center)],support,edge(c,d,'teal'),stub(s,center,'teal'))
    ],box.y1);
  }

  function coneTangents(scene,S,chapters) {
    const cone=scene.solids[1], cam=scene.cam;
    const cc=circle(cam,cone), o=cc.center, apex=cam.project(end(cone));
    const [l,r]=S.sides(cone,cam.camPos).map(pair=>cam.project(pair[0])).sort((p,q)=>p.x-q.x);
    const base=[loop(cc.circle),edge(apex,o,'hidden'),dots([apex,o],'VO')];
    const flat=Math.abs(cone.base.y-cam.eyeY)<1e-7;
    const right=cc.rightTangent;
    return topic('tangent','锥尖与两条切线',chapters,[apex,...cc.circle],[
      frame('先竖锥轴','先找锥底圆心投影 O，由 O 向上量锥高到 V。锥尖在锥轴上，左右轮廓暂时留空。',base),
      frame('从 V 试探左轮廓',flat?'底面刚好平视，圆周投成一段线，两端就是轮廓转折点。':
        '笔杆一端固定在 V，另一端从左向内转，刚擦到圆弧时停下。检验这条直线没有穿过圆内。',base,guide(apex,l),edge(apex,l,'teal'),dot(l,'L','teal')),
      frame('右侧独立求切点','从另一侧重复。右轮廓在 R 处转入圆弧。灰点是纸上最右处，斜切线的接触点未必在那里。',
        base,edge(apex,l,'teal'),edge(apex,r,'hot'),guide(apex,r),dot(right,'','muted'),dot(r,'R','hot'))
    ],ask('从 V 向底圆作右切线。先标出接触点 R，再核对整条斜边。',r,[check('右轮廓方向',apex,r)],base,edge(apex,l,'teal')),cone.base.y);
  }

  function edgeMidpoints(cc,chapters,title,level) {
    const [a,b,c,d]=cc.sqCorners, o=cc.center, m=cc.midpoints[2], n=mix(c,d,.5);
    const flat=bounds(cc.circle).h<1e-7;
    const box=[loop(cc.sqCorners,'wash'),dots(cc.sqCorners,'ABCD')];
    const approach=[...box,...diagonals(cc.sqCorners),dot(o,'O')];
    const sides=cc.midpoints;
    const distance=ratio(m,c,d);
    if (flat) return {...midpointEdgeOn(cc),chapters,level};
    return topic('contact',title,chapters,cc.sqCorners,[
      frame('先画外切方框','从 A 到 B 与从 D 到 C 同向。另两条边属于第二组。按这两组退线框住圆，先看四边的斜度。',box,guide(a,b,'depth'),guide(d,c,'depth')),
      frame('连两条对角线','AC 和 BD 在原方形中相交于圆心。它们的投影交在 O，这一点随原来的平面一起转。',approach),
      frame('把四个边中点投过来','过 O 分别沿两组边的退向作线，交到四边。以 CD 为例，过 O 朝 BC 的灭点作线，切点 T 距 C 占纸上 CD 的 '+distance+'。',
        box,guide(o,sides[1],'depth'),guide(o,m),dot(o,'O'),dots(sides),dot(m,'T','hot')),
      frame('区分两种中点','灰点是把纸上 CD 等分得到的位置。橙色 T 来自原方形的中点，圆弧在这里和 CD 相切。缩短视距，比较两点的间隔。',
        loop(cc.sqCorners),loop(cc.circle,'teal'),edge(c,d),edge(o,m,'guide'),dot(o,'O'),dots([c,d],'CD'),dot(n,'','muted'),dot(m,'T','hot'))
    ],[findCenter(cc.sqCorners,o),
      ask('O 是圆心的投影。沿绿色短线在 CD 上标出前切点 T。',m,
        [check('前边 CD',c,d),check('过 O 的退线',o,m)],approach,stub(o,m,'teal'))],level);
  }

  // A top face seen edge-on has lost one degree of freedom. Its diagonals
  // are coincident, so an independent vertical reference must replace them.
  function midpointEdgeOn(cc) {
    const [a,b]=[cc.leftTangent,cc.rightTangent], o=cc.center;
    return topic('contact','平视锥底',[],[a,b],[
      frame('顶面压成一行','这个视点与锥底同高。所有角和切点都投到同一行，无法用对角线交出唯一的圆心。',loop(cc.sqCorners,'hidden'),edge(a,b)),
      frame('沿这行量最左最右','用两条垂直的笔杆分别贴住左右外缘，确定这段线的长度。稍微升高视点就能恢复方框。',edge(a,b),plumb(a),plumb(b),dot(o,'O'))
    ],ask('沿已知水平线和右侧垂线找右端点。',b,cross(b),horizontal(a),plumb(b),dot(a,'A')));
  }

  function columnRim(top,bottom,chapters,lower=false) {
    const rim=lower?bottom:top, name=lower?'底圆':'顶圆';
    const [l,r,hi,lo]=limits(rim.circle);
    const measured=StillLife.measuredEllipse(l,r,hi,lo);
    const [a,b,c,d]=measured.rect;
    const left=rail(top,bottom,'leftTangent'),right=rail(top,bottom,'rightTangent');
    const base=[loop((lower?top:bottom).circle),left,right];
    const levelView=!measured.cuts;
    const target=levelView?r:measured.cuts[1].contact;
    const title=levelView?'平视顶圆':name+'的开口与斜切点';
    const upper=levelView?[edge(l,r,'hot'),dots([l,r],'LR')]:[
      loop(measured.rect,'wash'),dots([l,r,hi,lo]),...diagonals(measured.rect)];
    const contact=measured.cuts?.[1];
    const frame3=levelView ? frame('只能量到宽度','视点和柱顶等高，顶圆收到一条线上。不能再靠框的对角线确定点位。沿两侧母线找到左右端点。',base,upper) :
      frame('从中心向右上角取点','框对角线交在椭圆中心 E。绿色 RC 占整条右边的 '+percent((c.y-r.y)/(c.y-b.y))+
        '，取平方根，在 EB 上从 E 量 '+percent(contact.fraction)+'，得到 T。',upper,edge(r,c,'teal'),edge(measured.center,target,'hot'),
        dots([b,measured.center,r,c],'BERC'),dot(target,'T','hot'));
    const final=levelView ? frame('轻抬或降低视点','高于柱顶可见顶面，低于柱顶则看不见顶面。改变视点高度，观察上圆重新张开。',base,upper) :
      frame('切线沿另一条对角线','过 T 画平行于 AC 的短切线。其余三个角同理。这里用的是纸上的外接矩形，和空间正方形用的比例不同。',
        loop(measured.rect,'muted'),edge(a,c,'guide'),edge(b,d,'guide'),loop(rim.circle,'ink'),
        measured.cuts.map(cut=>edge(...cut.ends,'teal')),dots([a,b,c],'ABC'),dot(target,'T','hot'));
    const focus=[...rim.circle,mix(l,lower?top.leftTangent:bottom.leftTangent,.18)];
    return topic(lower?'base-rim':'column',title,chapters,focus,[
      frame('先用母线限定宽度','竖直圆柱的上下圆共用两条竖向外轮廓线。在左右两端找相切处，两点在纸上的高度可以不同。',
        base,plumb(l),plumb(r),dots([l,r],'LR')),
      frame('单独比量'+name+'的开口',levelView?'上下极点已经合到一行，框高为零。':
        '横放笔杆找上界和下界，和两侧竖线合成外接矩形。四个极点按实测位置落下，左右切点的高差提示了倾斜。',
        base,upper,levelView?[]:[horizontal(hi),horizontal(lo)]),frame3,final
    ],levelView?ask('沿右母线向上，标出与顶面平视线相交的右端点。',r,cross(r),loop(bottom.circle),plumb(r),horizontal(l),dot(l,'L')):
      [findCenter(measured.rect,measured.center,'E'),
        ask('从 E 到 B 取 '+percent(contact.fraction)+'，标出右上斜切点 T。',target,
          [check('对角线 EB',b,d),check('斜切线',...contact.ends)],upper,dots([b,measured.center,r],'BER'))],
      lower?undefined:top.center3.y);
  }

  function transverse(scene,S,faces) {
    const {cam,solids:[,,,beam]}=scene;
    const [left,right]=faces;
    const a=left.center,b=right.center;
    const sides=S.sides(beam,cam.camPos).map(pair=>pair.map(cam.project));
    sides.sort((p,q)=>p[0].y-q[0].y);
    const [u,v]=sides[0], [w,x]=sides[1];
    const axis=guide(a,b,'depth');
    const rings=[loop(left.circle),loop(right.circle)];
    const direction=Math.abs(a.depth-b.depth)<1e-7 ? '此时横轴平行于画面，两条母线也平行。' :
      '沿横轴和两条母线延长，三线共用一个灭点。';
    const nearer=Math.abs(a.depth-b.depth)<1e-7?'两端的中心离画面一样远。':(a.depth<b.depth?'A':'B')+' 端更近。';
    const parallel=ring=>bounds(ring.circle).w<1e-7;
    const axial=parallel(left)||parallel(right);
    const shortEdge=length(a,b)<.2;
    const contact=[edge(u,v,'teal'),edge(w,x,'teal')];
    return topic('axis','横柱的透视方向',[5,13,14,15],faces.flatMap(f=>f.sqCorners),[
      frame('先找两个端面中心','各端面都有自己的外切方框。交叉连对角线，定出 A、B。'+
        (axial?'有一个端面接近侧视，需从另一视角补量深度。':nearer),
        faces.map(f=>loop(f.sqCorners,'wash')),faces.flatMap(f=>diagonals(f.sqCorners)),dots([a,b],'AB')),
      frame('单独找横柱的退向','这根横柱在水平面内相对底座横棱转了 6°。沿 AB 判断它自己的方向。试把水平偏转角调到 6°。',
        rings,axis,dots([a,b],'AB')),
      frame('找两条公切线',direction+' 将直尺从外向内靠，两端同时擦到圆弧才停下。',
        rings,axis,guide(u,v),guide(w,x),contact,dots([u,w],'PQ')),
      frame('对照两端的接触点','两条线都只与每个端圆接触一次。注意母线的接点会随视角移动，未必落在端圆的最高点和最低点。',
        rings,axis,contact,dots([u,w,x],'PQS'),dot(v,'R','hot'))
    ],ask(shortEdge?'沿已知母线找出 B 端接触点 R。':'已知 A 端接触点 P，在 B 端找出同一条母线的接触点 R。',v,
      [check('公切线方向',u,v)],rings,axis,edge(w,x,'teal'),dots([a,b,u],'ABP')));
  }

  function jointSection(scene,S,section) {
    const {cam,solids:[,cone,,beam]}=scene;
    const axis=beam.axis;
    const t=Math.acos(section), y=beam.base.y+beam.r*section;
    const radius=cone.r*(1-(y-cone.base.y)/cone.h);
    const center={...cone.base,y};
    const ring=PE.buildCuttingCircle(cam,center,cone.u,cone.v,radius);
    const plane=ring.sqCorners;
    const level=Math.abs(cam.eyeY-y)<1e-7;
    const lines=(Math.abs(section)===1?[t]:[t,-t]).map(angle=>{
      const v=beam.r*Math.sin(angle);
      const a={x:beam.base.x+v*beam.v.x,y,z:beam.base.z+v*beam.v.z};
      const b={x:a.x+beam.h*axis.x,y,z:a.z+beam.h*axis.z};
      return {ends:[a,b],joints:S.joints(angle)};
    });
    const points=lines.flatMap(line=>line.joints);
    const hits=points.map(cam.project);
    const projected=lines.map(l=>l.ends.map(cam.project));
    const label='ABCD'.slice(0,hits.length);
    const blocked=points.map(p=>scene.solids.some(s=>S.obscures(s,p,cam.camPos)));
    const visible=hits.map((p,i)=>dot(p,label[i],blocked[i]?'hidden':'hot'));
    const curves=[0,1].map(i=>Array.from({length:145},(_,k)=>S.joints(k*Math.PI/72)[i]));
    const loops=curves.flatMap(curve=>[path(curve.map(cam.project),'hidden'),
      ...S.visibleRuns(curve,scene.solids,cam.camPos).map(run=>path(run.map(cam.project),'teal'))]);
    const outline=loop(ring.circle);
    const cuts=projected.map(([a,b])=>edge(a,b,'teal'));
    const info=level?'当前正平视截面，整个截面压成一行。换个高度才能从图上区分深度。':
      hits.length===2?'刚好切到横柱外缘，原来的两条线合为一条，留下两个切点。':
        '两条直线各穿过锥截圆两次，一共四个交点。移动截面高度，注意同一侧的两点怎样靠近。';
    // Plan coordinates are independent of the camera. Rotate the plan with
    // the observer to keep the near half at the bottom.
    const plan=p=>point((p.x-center.x)*Math.cos(cam.yaw)+(p.z-center.z)*Math.sin(cam.yaw),
      (p.z-center.z)*Math.cos(cam.yaw)-(p.x-center.x)*Math.sin(cam.yaw));
    const ringPlan=ring.circle3.map(plan), rails=lines.map(l=>l.ends.map(plan));
    const diagram={
      focus:[...ringPlan,...rails.flat()],
      marks:[loop(ringPlan,'wash'),...rails.map(pair=>edge(...pair,'teal')),...dots(points.map(plan),label,'hot')]
    };
    const focus=[...plane,...curves.flat().map(cam.project)];
    const target=hits[1], [a,b]=projected[0];
    return {...topic('joint','水平切片找相贯线',[16,17,18],focus,[
      frame('用水平面切圆锥','截面和桌面平行。它切圆锥得到一个圆，圆心 O 在锥轴上。向上移，截圆半径会缩小。当前约为锥底半径的 '+percent(radius/cone.r)+'。',
        loop(plane,'wash'),diagonals(plane),outline,dot(cam.project(center),'O')),
      frame('用同一平面切横柱','保持这一个高度。水平面切横柱得到沿柱长的直线。它们和横轴同向，落在刚才的圆所在的平面上。',
        loop(plane,'wash'),outline,cuts),
      frame('只取同一高度的交点',info,outline,cuts,visible),
      frame('同侧的点连成一道弧',(hits.length===4?'A 和 C 属于一端，B 和 D 属于另一端。':'此时每端只剩一个交点。')+
        '跟踪各层交点，分开画两圈。实线可见，虚线被挡。不要把 A 和 B 连成接缝。',
        loops,loop(ring.circle,'guide'),visible)
    ],level?null:ask('沿标有 A 的这条母线，找到它与截圆相交的另一个点 B。',target,
      [check('横柱母线',a,b)],outline,edge(a,b,'teal'),dot(hits[0],'A')),y),
      diagram,section:{y,radius,points,lines,level}};
  }

  function still(id,params,section) {
    const pierce=id==='cone-cross', S=pierce?StillLife.classroom:StillLife;
    const scene=StillLife.scene(params,pierce);
    const {cam,solids:[box,cone,column,beam]}=scene;
    const pedestal=PE.buildBox(cam,box);
    const bottom=circle(cam,column), top=circle(cam,column,true);
    const foot=circle(cam,cone);
    const silhouette=s=>S.sides(s,cam.camPos).map(pair=>edge(...pair.map(cam.project),'ink'));
    const base=[...boxEdges(pedestal),loop(foot.circle),...silhouette(cone),...rings(top,bottom)];
    const groups=scene.groups.map(ps=>ps.map(cam.project));
    groups[1]=[...foot.circle,cam.project(end(cone))];
    groups[2]=[...bottom.circle,...top.circle];
    const topics=[envelope(groups,[1]),table(scene,[2]),
      corners(cam,pedestal,pierce?[3,6]:[3,4],'底座八角'),
      conePosition(scene,pierce?[4]:[5]),edgeMidpoints(foot,pierce?[7]:[6],'锥底的四个切点',box.y1),
      coneTangents(scene,S,pierce?[8]:[7,8]),
      columnRim(top,bottom,pierce?[9,10]:[9,10,11],true),
      columnRim(top,bottom,pierce?[11,12]:[12,13,14])];
    if (pierce) {
      const faces=[circle(cam,beam),circle(cam,beam,true)];
      base.push(...faces.map(f=>loop(f.circle)),...silhouette(beam));
      topics.push(transverse(scene,S,faces),jointSection(scene,S,section));
    }
    return {topics,base,all:groups.flat()};
  }

  function square(cam,cc,chapters) {
    const [a,b,c,d]=cc.sqCorners;
    const p=cc.center;
    const given=[edge(a,b),edge(b,c,'teal'),dots([a,b,c],'ABC')];
    const vp=[cam.vpL,cam.vpR];
    const diagram={focus:[...vp,...cc.sqCorners],
      caption:'缩小全图看灭点',
      marks:[edge(...vp,'muted'),edge(d,cam.vpL,'teal'),edge(c,cam.vpL,'teal'),edge(a,cam.vpR),
        edge(d,cam.vpR),loop(cc.sqCorners),dot(cam.vpL,'左','teal'),dot(cam.vpR,'右')]};
    return {...topic('square','从三个角推回第四角',chapters,cc.sqCorners,[
      frame('先量三只角','观察原物，量出连续三个角 A、B、C。给定边的长短要实际比量。只知道灭点，无法决定方框的位置和大小。',given),
      frame('沿 AB 找第一组方向','AB 指向右灭点。过 C 画一条向同一灭点收拢的线，再朝近处延长。对照小图，注意两条线在纸上并不平行。',
        given,guide(a,b),guide(c,d)),
      frame('沿 BC 补出第二组','BC 指向左灭点。过 A 引向同一灭点，反向延长到蓝线，交点就是 D。',
        given,guide(c,d),guide(b,c,'depth'),guide(a,d,'depth'),dot(d,'D','hot')),
      frame('核对四个角','把两组边按各自方向补齐。对角线交点 O 是空间方形中心的投影。再从 O 回看四角，近侧通常在纸上占得更长。',
        loop(cc.sqCorners,'wash'),diagonals(cc.sqCorners),dots(cc.sqCorners,'ABCD'),dot(p,'O','hot'))
    ],[ask('从 A、C 沿短线延伸到交点 D。同色的两条边在远处共用一个灭点。',d,
      [check('过 A 的退线',a,d),check('过 C 的退线',c,d)],given,stub(a,d,'teal'),stub(c,d)),
      findCenter(cc.sqCorners,p)]),diagram};
  }

  function octagon(cc) {
    const [a,b,c,d]=cc.sqCorners,o=cc.center;
    const t=cc.diagCirclePts[2], [u,v]=cc.octCorners.slice(3,5);
    const box=[loop(cc.sqCorners),dots([a,c,o],'ACO'),edge(a,c,'guide')];
    const cut=ratio(t,o,c);
    return topic('octagon','切角找另外四点',[3],cc.sqCorners,[
      frame('沿半条对角线量','在原方形里，从 O 沿 OC 量约 70.7% 到圆周。近边放大后，这个比例会改变。用当前视角量，T 在纸上 OC 的 '+cut+'。',box,edge(o,t,'hot'),dot(t,'T','hot')),
      frame('把角切平','按这个方形的实际切线方向，在 C 两侧标出 U 和 V。UV 经过 T。空间里的 UV 平行于另一条对角线 BD，画到纸上要服从同一灭点。',
        box,edge(b,d,'guide'),loop([u,c,v],'waste'),edge(u,v,'teal'),dots([u,v],'UV'),dot(t,'T','hot')),
      frame('八个接触点分两组','灰色的是外切八边形。蓝点来自原方框四边，橙点落在切边上。八边形的角还在圆外，不能把它们当圆上的点。',
        loop(cc.sqCorners,'muted'),loop(cc.octCorners),dots(cc.midpoints),dots(cc.diagCirclePts,'','hot')),
      frame('检查弧线怎样转弯','轻连八个点，每经过一个点都让弧线顺着那条边。最后回到 T，核对它同时压在 OC 和 UV 上。',
        loop(cc.octCorners,'muted'),loop(cc.circle,'ink'),edge(o,c,'guide'),edge(u,v,'teal'),dots([o,c],'OC'),dot(t,'T','hot'))
    ],ask('已给切边 UV。在半对角线 OC 上取切点 T。',t,[check('对角线 OC',o,c),check('切边 UV',u,v)],box,edge(u,v,'teal'),dots([u,v],'UV')));
  }

  function centers(bottom,top) {
    const o=bottom.center, u=top.center;
    const [l,r,h,b]=limits(bottom.circle), e=mix(h,b,.5);
    const a=bottom.rightTangent, c=top.rightTangent;
    const ratio=length(e,o)/length(h,b);
    const level=bounds(top.circle).h<1e-6;
    const shape=[loop(bottom.circle),loop(bottom.sqCorners,'muted')];
    return topic('centers','圆心、椭圆中心和母线',[4,5],[...bottom.sqCorners,...top.sqCorners],[
      frame('从空间方框找 O','外切方框的两条对角线相交在 O。它来自原圆心，画圆柱轴线要用它。',shape,diagonals(bottom.sqCorners),dot(o,'O','hot')),
      frame('从纸上外框找 E','用四条水平、竖直切线包住椭圆。矩形的中心 E 比 O 低，差值占椭圆高度的 '+percent(ratio)+'。圆柱居中时，可沿左右极点连线复核 E。',
        loop(bottom.circle),loop(rectangle(bounds(bottom.circle)),'wash'),edge(l,r,'teal'),edge(h,b,'guide'),dot(o,'O'),dot(e,'E','hot')),
      frame('从左右极点竖起母线','竖直圆柱的两侧都是垂直切线。分别沿下圆的左右极点向上引线，顶圆的极点也要贴住这两条线。',
        loop(bottom.circle),plumb(l),plumb(r),edge(o,u,'teal'),dots([o,u],'OU'),dots([l,r],'LR')),
      frame('复核上下两个圆',level?'顶圆刚好包含视点所在高度。它的投影只剩一段线，右端点 T 仍在下圆右切点 R 的正上方。':
        '两个圆在空间中等大，顶圆更接近视平线。改变高度只影响开口，两侧母线仍要相切。试试平视柱顶。',
        rings(top,bottom),edge(o,u,'guide'),dots([o,u,a],'OUR'),dot(c,'T','hot'))
    ],ask('上圆已给出左右端点所在的高度。沿 R 的垂线标出上圆右切点 T。',c,
      [cross(r)[1],cross(c)[0]],loop(bottom.circle),edge(o,u,'teal'),horizontal(c),dots([o,u,r],'OUR')),top.center3.y);
  }

  function mortise(g) {
    const {cam,vBox,beamParts,seams,hB}=g;
    const [a,b,c,d]=seams.leftSeam.q2;
    const [p,q,r,s]=seams.rightSeam.q2;
    const front=beamParts.leftPart.p[7], back=beamParts.leftPart.p[4];
    const face=[vBox.p[0],vBox.p[3],vBox.p[7],vBox.p[4]];
    const visible=cam.eyeY>hB.y1;
    const near=[loop(face,'wash'),loop(seams.leftSeam.q2,'ink'),dots([a,b,c,d],'ABCD')];
    const top=[c,r,s,d];
    return topic('seam','穿入口与穿出口',[3,5],vBox.p.concat(beamParts.leftPart.p,beamParts.rightPart.p),[
      frame('先限定开口所在的面','入口在立柱的左侧面。先沿同一侧棱量开口的上、下界，再顺侧面的进深方向引线，限定 ABCD。竖边沿用立柱的竖向。',near,plumb(b),guide(c,d,'depth'),guide(a,b,'depth')),
      frame('沿梁顶的两条长棱走','从横梁左端看，前、后两条长棱分别穿过 C 和 D。进入立柱后用虚线推下去，两个出口顶角仍在同一梁顶面内。',
        near,edge(front,c),edge(back,d),guide(front,c),guide(back,d),loop(top,'wash')),
      frame('在对侧封口','在立柱另一面找到出口底角 Q，从 Q 竖直向上。它与过 C 的梁棱交于 R。出口另一顶角 S 同理。用 RS 和 CD 的共同退向检查。',
        near,loop(seams.rightSeam.q2,'hidden'),guide(front,c),guide(back,d),plumb(q),dots([q,s],'QS'),dot(r,'R','hot')),
      frame('辨认被遮挡的交线','穿透立柱的梁棱和背面出口只作推算。入口前沿可见。'+(visible?'此时能看到梁顶，入口顶边也能看见。':'当前看不到梁顶，入口顶边也应退到背后。'),
        loop(seams.rightSeam.q2,'hidden'),loop(seams.leftSeam.q2,'hidden'),edge(b,c,'hot'),
        visible?edge(c,d,'hot'):[],[edge(c,r,'hidden'),edge(d,s,'hidden')],dot(c,'C'),dot(r,'R','hidden'))
    ],[
      ask('入口的上边沿绿色短线延伸，交到 B 的垂线。先找入口顶角 C。',c,
        [check('入口竖边',b,c),check('入口顶边',d,c)],loop(face,'wash'),edge(a,b),edge(a,d),stub(d,c,'teal'),dots([a,b,d],'ABD')),
      ask('从 C 沿梁顶前棱穿过去，交到 Q 的垂线。补出被挡住的出口顶角 R。',r,
        [check('横梁长棱',front,c),check('出口竖边',q,r)],near,edge(front,c),edge(back,d),edge(q,p,'hidden'),dot(q,'Q')),
      ask('从 D 沿梁顶后棱穿过去，交到 P 的垂线。补出出口的另一个顶角 S。',s,
        [check('横梁后棱',back,d),check('出口竖边',p,s)],near,edge(c,r,'hidden'),edge(back,d),edge(q,p,'hidden'),dots([p,q,r],'PQR'))
    ],hB.y1);
  }

  function geometric(id,params) {
    const g=GeoLessons[id].geometry(params);
    if (id==='cut-circle') {
      const {cam,ccBot:b,ccTop:t}=g;
      const all=[...t.sqCorners,...b.sqCorners];
      return {all,base:rings(t,b),topics:[square(cam,b,[1]),
        edgeMidpoints(b,[2],'圆心和四个边切点'),octagon(b),centers(b,t)]};
    }
    const {cam,vBox,beamParts,cylTop:t,cylBot:b}=g;
    const beam=PE.buildBox(cam,g.hB);
    const groups=[vBox.p,beam.p,t.circle.concat(b.circle)];
    const base=[...boxEdges(vBox),...boxEdges(beamParts.leftPart),...boxEdges(beamParts.rightPart),...rings(t,b)];
    return {all:groups.flat(),base,topics:[envelope(groups,[1],'立柱'),corners(cam,vBox,[2],'立柱八角'),
      mortise(g),edgeMidpoints(b,[],'柱底的四个切点'),columnRim(t,b,[4])]};
  }

  function portrait() {
    const ops=OrganicLessons.face.build();
    const byId=new Map(ops.map(op=>[op.id,op]));
    const get=id=>byId.get('fc-'+id);
    const anchor=(id,i=0)=>get(id).points.at(i);
    const contour=(id,style='ink')=>{
      const o=get(id);
      if (o.type==='ellipse') return loop(SketchEngine.sampleEllipse(o.cx,o.cy,o.rx,o.ry,o.rot||0,96),style);
      if (o.type==='line') return edge(point(o.x1,o.y1),point(o.x2,o.y2),style);
      return path(o.type==='curve'?SketchEngine.sampleSmoothCurve(o.points,o.closed,o.tension,12):o.points,style,o.closed);
    };
    const base=ops.filter(op=>op.layer==='final' && ['curve','line','polyline','ellipse'].includes(op.type))
      .map(op=>contour(op.id.slice(3)));
    const skull=contour('sphere'),side=contour('side-plane','wash');
    const middle=contour('mid-curve','teal'),brow=contour('brow-line','blue');
    const skullCenter=point(get('sphere').cx,get('sphere').cy), earCenter=point(get('side-plane').cx,get('side-plane').cy);
    const [hair,bridge,nasal]=[1,2,3].map(i=>anchor('mid-curve',i));
    const chin=anchor('final-head-l',-1), jaw=anchor('jaw-r',1);
    const levels=['hair','brow','nose','chin'].map(k=>contour('third-'+k,'guide'));
    const face=[...skull.points,chin,anchor('ear-final',2)];
    const skullWidth=2*get('sphere').rx;
    const noseTip=anchor('nose-final',2), lip=anchor('lip-line',-1);
    const leftEye=anchor('eye-l'),leftInner=anchor('eye-l',-1),rightEye=anchor('eye-r'),rightOuter=anchor('eye-r',-1);
    const jaws=[contour('jaw-l'),contour('jaw-r')], ears=[contour('ear-round-0','blue'),contour('ear-round-1','blue')];
    const eyeBoxes=['l','r'].flatMap(s=>[0,1,2,3].map(i=>contour('socket-'+s+'-'+i,'blue')));
    const mouths=[contour('mouth-round-0','blue'),contour('mouth-round-1','blue'),contour('mouth-line','teal')];
    const nose=[contour('nose-wedge-l','blue'),contour('nose-wedge-r','blue')];
    const earTop=anchor('ear-final',1),earLow=anchor('ear-final',4);
    const earFrame=[skull,side,middle,brow,levels[1],levels[2]];
    const thirds=get('third-chin').y1-get('third-hair').y1;
    const tips=[bridge,nasal,chin];
    const names=['眉','鼻','颏'];
    const topics=[
      topic('turn','颅球与侧面',[1],face,[
        frame('先定颅球','用颅球直径做量尺。在这一张范画里，先用正圆定头顶、后脑和整颗头的宽度。头发要在球外另留厚度。',skull,horizontal(skullCenter),plumb(skullCenter),dot(skullCenter,'O')),
        frame('从球心向侧面偏移','从 O 向右量出直径的 '+percent((earCenter.x-skullCenter.x)/skullWidth)+'，再稍往下，得到侧面中心 S。这里的侧面靠右，脸转向画面左边。',skull,edge(skullCenter,earCenter,'hot'),dot(skullCenter,'O'),dot(earCenter,'S','hot')),
        frame('看侧面压窄的方向','沿略斜的长轴画出侧面。范画里椭圆的横径约为纵径的 '+percent(get('side-plane').rx/get('side-plane').ry)+'。头转动时先重新观察这个宽窄。',skull,side,contour('side-v','teal'),dot(earCenter,'S')),
        frame('用眉弓复核转向','沿球的表面转出面中线。它在眉部经过 B，眉弓再从 B 附近绕向 S。O 只管颅球，不能把五官排在 O 的垂线上。',skull,side,middle,brow,dots([skullCenter,earCenter,bridge],'OSB'))
      ],ask('在右侧面长轴上标出中心 S。它略低于 O，向右约占一个颅球直径的两成。',earCenter,cross(earCenter),skull,contour('side-v','guide'),dot(skullCenter,'O'))),
      topic('thirds','顺中线量三庭',[2],face,[
        frame('先定发际和下巴','发际 H 与下巴 C 圈定的是脸长，不包括发际以上的头发。沿画面竖向比较两者的高度差。',skull,middle,levels[0],levels[3],dots([hair,chin],'HC')),
        frame('以三段作起点','这张范画的发际到眉弓约占 '+percent((bridge.y-hair.y)/thirds)+'，眉弓到鼻底约占 '+percent((nasal.y-bridge.y)/thirds)+'。这是起稿参照，真人要逐段重测。',middle,levels,dots(tips,names),dot(hair,'发')),
        frame('让面中线转弯','鼻底 N 到下巴 C 的一段向画面右侧回收。俯仰时还要检查近远压缩。横向量线只标纸面高度，不能当作脸上的三条直线。',levels,middle,brow,edge(bridge,chin,'guide'),dots([bridge,chin],'BC'),dot(nasal,'N','hot'))
      ],[
        ask('发际 H 到下巴 C 的竖直距离约三庭。顺面中线在第一庭的下端标出眉弓 B。',bridge,cross(bridge),middle,levels[0],levels[3],dots([hair,chin],'HC')),
        ask('沿面中线，从眉弓 B 再向下量约一庭，标出鼻底中点 N。',nasal,cross(nasal),middle,brow,levels[0],levels[3],dots([hair,bridge,chin],'HBC'))
      ]),
      topic('jaw','耳位与下颌角',[3],face,[
        frame('先给耳朵定上下界','从眉弓和鼻底横向比量。耳顶和耳垂在这两条高度线附近，仔细看各自偏出多少。头有俯仰时需重新比较。',earFrame,dots([earTop,earLow],'上下')),
        frame('耳根接上侧面','把耳朵放到侧面的后下部。上球较大、下球略靠前，再沿外侧轻连耳廓。',earFrame,ears,contour('ear-final'),dot(earCenter,'S')),
        frame('下颌从转折收向下巴','本稿下颌角 J 在侧面中心 S 正下方附近，比鼻底线低约三分之一庭。从 J 斜收至 C，再和远侧脸颊一起核对下巴的位置。',side,jaws,contour('ear-final'),levels[2],plumb(earCenter),dots([earCenter,chin],'SC'),dot(jaw,'J','hot'))
      ],ask('从 S 下方找近侧下颌角 J。它比鼻底低约三分之一庭，再从这里收向 C。',jaw,cross(jaw),side,levels[1],levels[2],levels[3],contour('ear-final'),dot(earCenter,'S'),dot(chin,'C'))),
      topic('eyes','把两眼放回眼窝',[4],[...eyeBoxes.flatMap(m=>m.points),bridge,anchor('brow-r',1)],[
        frame('用鼻根分开眼窝','B 是鼻根附近的中线参照。先轻画眼窝四边。左侧的远眼窝在转面上，不能把右侧宽度原样搬过去。',eyeBoxes,dot(bridge,'B'),brow),
        frame('比量眼裂宽度','在这张范画上，远侧眼裂的纸面宽度约为近侧的 '+percent((leftInner.x-leftEye.x)/(rightOuter.x-rightEye.x))+'。先标四个眼角，比较内外眼角的高低。',eyeBoxes,dots([leftEye,leftInner,rightEye,rightOuter],'ABCD')),
        frame('用眼角检查上眼睑','先连内外眼角确定眼裂走向，再让上眼睑拱起，压住一部分虹膜。眼皮包着眼球，两侧不必画成一样的弧线。',eyeBoxes,contour('eye-l'),contour('eye-r'),contour('eye-l-lower'),contour('eye-r-lid'),edge(rightEye,rightOuter,'guide'),dot(rightOuter,'D','hot'))
      ],ask('C 是近眼内眼角。外眼角 D 与它大致等高，略收在右侧眼窝边缘以内。',rightOuter,cross(rightOuter),eyeBoxes,contour('eye-l'),dots([leftEye,leftInner,rightEye],'ABC'))),
      topic('features','鼻尖、嘴角与下巴',[5,6],[leftEye,rightOuter,chin,jaw],[
        frame('分清鼻尖和鼻底','沿鼻根到鼻底搭楔形。鼻尖 T 朝脸的朝向突出，它在鼻底 N 左上方。比较 T 的垂线和中线，别把鼻尖直接点在 N 上。',middle,nose,contour('nose-final'),levels[2],plumb(noseTip),dot(nasal,'N'),dot(noseTip,'T','hot')),
        frame('把口缝放到下庭','从鼻底到下巴的距离往下量，近侧嘴角约落在 '+percent((lip.y-nasal.y)/(chin.y-nasal.y))+' 处。用双圆表示口部的转面，口缝往画面右侧略微抬起。',middle,mouths,dots([nasal,chin],'NC'),dot(lip,'M','hot')),
        frame('用垂线查横向偏移','从近眼内角 A 往下吊垂线。嘴角 M 比 A 向右偏，偏移量约占近眼宽的 '+percent((lip.x-rightEye.x)/(rightOuter.x-rightEye.x))+'。再看 M 与下巴 C 的左右关系。',jaws,contour('eye-r'),contour('lip-line'),contour('nose-final'),plumb(rightEye),dots([rightEye,chin],'AC'),dot(lip,'M','hot'))
      ],ask('从 N 向 C 量约四成的高度，横向从 A 向右移约四成近眼宽，标出嘴角 M。',lip,cross(lip),jaws,middle,contour('eye-r'),dots([rightEye,nasal,chin],'ANC')))
    ];
    return {topics,base,all:base.flatMap(m=>m.points)};
  }
  function build(id,params,section=0) {
    if (id==='face') return portrait();
    if (id==='still-life' || id==='cone-cross') return still(id,params,Math.min(1,Math.max(-1,section)));
    return geometric(id,params);
  }
  function chapter(lesson,step) {
    if (lesson.id!=='face' || !lesson.spheres) return step;
    return [1,3,3,5,4,5,1,2,3,5,4,5][step-1] || 1;
  }
  return {build,chapter};
})();
