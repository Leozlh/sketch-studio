// Teaching scene. World Y is up. All construction marks and finished edges
// use the same projection, including the two loops where the cylinder meets the cone.
(function createStudy(global, tall) {
  'use strict';
  const PE = global.PerspectiveEngine,
    P = global.SketchEngine.PALETTE;
  const point = (x, y, z) => ({ x, y, z });
  const shift = (a, b, t = 1) => point(a.x + t * b.x, a.y + t * b.y, a.z + t * b.z);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const mix = (a, b, t) => shift(a, shift(b, a, -1), t);
  const X = point(1, 0, 0),
    Y = point(0, 1, 0),
    Z = point(0, 0, 1);
  const a = (6 * Math.PI) / 180;
  const along = point(Math.cos(a), 0, Math.sin(a)),
    across = point(-along.z, 0, along.x);
  const paper = Object.freeze({ width: 800, height: 1060 });
  const thumb = paper.width * 0.08;
  const box = { x0: -1.38, x1: 1.38, y0: 0, y1: tall ? 3.08 : 2.4, z0: -1.24, z1: 1.24 };
  const upright = { base: point(-0.18, box.y1, 0.58), axis: Y, u: X, v: Z, r: 1.08, h: tall ? 4.67 : 3.24, tip: 0 };
  const column = {
    base: point(3.4, 0, box.z1 - upright.r),
    axis: Y,
    u: X,
    v: Z,
    r: upright.r,
    h: tall ? 4.65 : 3.36,
    tip: upright.r,
  };
  const cross = {
    base: shift(shift(upright.base, Y, upright.h * 0.45), along, -2.24),
    axis: along,
    u: Y,
    v: across,
    r: tall ? 0.53 : 0.49,
    h: 4.04,
    tip: tall ? 0.53 : 0.49,
  };
  const end = (s) => shift(s.base, s.axis, s.h);
  const normal = (s, t) => shift(shift(point(0, 0, 0), s.u, Math.cos(t)), s.v, Math.sin(t));
  const rim = (s, t, top = false) => shift(top ? end(s) : s.base, normal(s, t), top ? s.tip : s.r);
  const samples = (fn, n = 144) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const ring = (s, top = false) => samples((t) => rim(s, t * 2 * Math.PI, top));

  // Each generator of the horizontal cylinder meets the upright cone twice.
  // Substitution into x²+z² = (k*(apexY-y))² gives a quadratic on [0,1].
  function joints(t) {
    const p = rim(cross, t),
      d = shift(rim(cross, t, true), p, -1);
    const k = upright.r / upright.h,
      R = k * (end(upright).y - p.y);
    const A = d.x * d.x + d.z * d.z - (k * d.y) ** 2;
    const q = shift(p, upright.base, -1);
    const B = 2 * (q.x * d.x + q.z * d.z + R * k * d.y);
    const C = q.x * q.x + q.z * q.z - R * R;
    const delta = Math.sqrt(B * B - 4 * A * C);
    return [(-B - delta) / (2 * A), (-B + delta) / (2 * A)].map((f) => shift(p, d, f));
  }
  const loops = [0, 1].map((i) => samples((t) => joints(t * 2 * Math.PI)[i]));
  // The support generators are tangent planes through the eye.
  function sides(s, eye) {
    const d = shift(eye, s.base, -1),
      x = dot(d, s.u),
      z = dot(d, s.v);
    const angle = Math.atan2(z, x),
      radius = s.r + ((s.tip - s.r) * dot(d, s.axis)) / s.h;
    const ratio = radius / Math.hypot(x, z);
    if (Math.abs(ratio) >= 1) return [];
    return [-1, 1].map((sign) => {
      const t = angle + sign * Math.acos(ratio);
      return [rim(s, t), rim(s, t, true)];
    });
  }

  // Test the open segment from a candidate point to the eye. Restrict to
  // the finite axial slab before minimizing squared radial clearance.
  function obscures(s, p, eye) {
    const d = shift(eye, p, -1);
    let lo = 1e-7,
      hi = 1;
    if (s === box) {
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(d[k]) < 1e-10) {
          if (p[k] <= box[k + '0'] || p[k] >= box[k + '1']) return false;
          continue;
        }
        const l = (box[k + '0'] - p[k]) / d[k],
          h = (box[k + '1'] - p[k]) / d[k];
        lo = Math.max(lo, Math.min(l, h));
        hi = Math.min(hi, Math.max(l, h));
      }
      return hi > lo + 1e-9;
    }
    const q = shift(p, s.base, -1),
      h = dot(q, s.axis),
      dh = dot(d, s.axis);
    if (Math.abs(dh) < 1e-10) {
      if (h <= 0 || h >= s.h) return false;
    } else {
      const u = -h / dh,
        v = (s.h - h) / dh;
      lo = Math.max(lo, Math.min(u, v));
      hi = Math.min(hi, Math.max(u, v));
    }
    if (hi <= lo) return false;
    const k = (s.tip - s.r) / s.h,
      r = s.r + k * h;
    const A = dot(d, d) - dh * dh - (k * dh) ** 2;
    const B = 2 * (dot(q, d) - h * dh - r * k * dh);
    const C = dot(q, q) - h * h - r * r;
    const f = (t) => (A * t + B) * t + C;
    return Math.min(f(lo), f(hi), A > 0 ? f(Math.max(lo, Math.min(hi, -B / (2 * A)))) : Infinity) < -1e-9;
  }

  function scene(params, pierce) {
    const solids = [box, upright, column];
    if (pierce) solids.push(cross);
    const camera = { ...params, target: { x: 1.05, z: 0 }, cx: 0, horizonY: 0, subjectScale: 1 };
    const unit = PE.createCamera(camera);
    const groups = [
      PE.buildBox(unit, box).verts,
      [...ring(upright), end(upright)],
      [...ring(column), ...ring(column, true)],
    ];
    if (pierce) groups.push([...ring(cross), ...ring(cross, true)]);
    const bounds = PE.screenBounds(groups.flat().map(unit.project));
    // Fit the actual silhouettes, leaving a little more space below the group.
    const scale = Math.min((paper.width - 2 * thumb) / bounds.w, (paper.height - 180) / bounds.h);
    const top = (paper.height - scale * bounds.h) * 0.39;
    // Slightly high composition leaves more paper below the objects.
    const cam = PE.createCamera({
      ...camera,
      subjectScale: scale,
      cx: paper.width / 2 - (scale * (bounds.minX + bounds.maxX)) / 2,
      horizonY: top - scale * bounds.minY,
    });
    // Compare the two depth edges on paper. The nearer edge can shrink
    // almost to a point when it is directed at the observer.
    const [leftBack,rightBack,rightFront,leftFront]=groups[0].slice(4).map(cam.project);
    const span=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
    const useLeft=span(leftFront,leftBack)>span(rightFront,rightBack);
    const front=useLeft?leftFront:rightFront, back=useLeft?leftBack:rightBack;
    const depth=cam.project({...upright.base,x:useLeft?box.x0:box.x1});
    const support={front,back,depth,fraction:span(front,depth)/span(front,back)};
    // Only this arrangement has the foot tangent to the extension of the
    // front edge. The low point on paper is the point closest in depth.
    const touch=cam.project(point(column.base.x,0,box.z1));
    const low=cam.project(rim(column,Math.PI/2+cam.yaw));
    return { cam, groups, solids, support, touch, low };
  }

  const common = [
    [
      '四点定构图',
      '左、右、下、上，宁上勿下',
      '竖着用纸，从左右纸边各量进约一拇指宽。先落最低点，留出桌面和投影的位置，再向上量出最高点。检查上窄下宽，整体略偏上。',
    ],
    [
      '分出各个体块',
      '比宽窄，标出高低与间距',
      '用短线分别标出底座、立锥和圆柱的边界。比较锥尖与底座两端的位置，看看圆柱顶落在立锥的哪一段。沿底座前沿延长到圆柱脚下，核对两者在同一桌面上的落点。',
    ],
    [
      '逐个找出八个角点',
      '先看左右，再对高低',
      '从靠近你的顶角开始。在上方标出横向位置，向下引线；再从左侧对应的高度向右引线。两线交点就是一个角。依次找完顶面四点和下方四点，先别连线。',
    ],
    [
      '对照八点连棱',
      '连顶面、落竖棱、封底面',
      '先连顶面四点，再把上下对应的点竖直连接，最后连底边。顺着同向棱检查透视收缩，挡住的棱只轻轻带过。',
    ],
    [
      '先定锥心，再套方框',
      '量前后偏移，再与锥轴相交',
      '对照 3D 俯视图，锥心偏左、靠前。先在侧棱量出前后位置，沿顶面横向退线与锥尖垂线相交。再按灰色底圆的范围画外切方框，框边和底座同向，不共用中心。',
    ],
    [
      '切去四个角',
      '找四个边中点，再补四点',
      '只连锥底外框的对角线，检查交点是否与锥心重合。沿两组退线找四个边切点，切掉四角再补四个切点。底座顶面的中心与锥心不同。',
    ],
    [
      '分弧画锥底',
      '依次擦过八个切点',
      '先轻画一圈，转弯处放松手腕。检查圆弧在切点处与方框或切边同向，左右两端不要画尖。',
    ],
    [
      '立中轴，连锥尖',
      '从锥尖向底圆作两条切线',
      '从空间圆心的投影竖直往上找到锥尖。左右两笔刚好擦住底圆，接触处不能折。背弧擦淡，留下近处的底弧。',
    ],
    [
      '沿柱身找左右切点',
      '先量两侧，再点出转弯处',
      '对照浅灰的模型投影，把竖线从外侧移到刚碰到柱身的位置。竖线与上下圆弧相接的四处就是侧切点。左右切点允许一高一低。',
    ],
    [
      '量开口，框住四个极点',
      '上下作水平切线，左右沿用竖线',
      '从最高和最低处各引一条水平线，和两条竖线合成外接长方形。红点是实测极点，通常不在边中点。仅有框的宽高还不能确定椭圆倾斜多少。',
    ],
    [
      '底圆就地切角',
      '保留四个红点，再定四个青点',
      '连原框对角线，交点为椭圆中心。从中心向各角按图示比例取青点，过青点平行另一条对角线切角。右上比例取右侧红点距底边的高度除以框高，再开平方；右下从顶边量。',
    ],
    [
      '按顶圆自己的开口再切',
      '上、下两框分别量取',
      '顶圆沿用两条竖线，开口单独量。手绘时可先在半对角线约七成处轻点，再按倾斜修正，顺着四红四青八个切点走弧。平视时只画一条线。',
    ],
    [
      '顺着两侧收线',
      '核对开口，擦淡背弧',
      '检查椭圆与竖线是否相切，底面只留近弧。俯视能看见整个顶面，仰视时顶面后缘被挡住。最后退淡两个长方形。',
    ],
  ];
  const extra = [
    [
      '定横圆柱的轴线',
      '先定两端圆心，再穿过立锥',
      '在立锥两侧各点一个圆心，连成横轴。横轴在空间里水平，画在纸上要服从透视。',
    ],
    [
      '两端分别割圆',
      '在两个竖直方框内画等大的圆',
      '两个端面都垂直于横轴。逐个找对角线、切点和圆弧。实际半径相同，画面上开口大小随视角变化。',
    ],
    [
      '轻接两条母线',
      '先画通，再找穿插处',
      '沿两个端圆的公切线画通柱身。两条母线在空间里平行，投影后与横轴收向同一方向。',
    ],
    [
      '找穿入和穿出的交点',
      '沿母线依次找两组点',
      '在两端圆周上取对应的点，顺着横轴方向连接。每条母线与锥面相交两次，把同侧交点分别连成曲线。',
    ],
    [
      '擦去被挡住的线',
      '分清近面、远面和内部',
      '比较柱面和锥面谁更靠近眼睛。只留下能看见的交线，擦掉内部母线和被横柱挡住的立锥轮廓。',
    ],
  ];
  // Strict atelier "先完成全部点的定位，再分块起稿" steps for the final seated classroom scene.
  const classroomSteps = [
    ['四点定构图', '以立柱宽为尺，宁上勿下', '竖着用纸，先以立柱宽度为标准尺比出整组宽高，从左右纸边各留约一拇指。先落最低点留出桌面空间，再定最高点，悬笔试画后轻拉大外框。'],
    ['分出各体块占位', '比宽窄、高低与负形间距', '在大外框内用淡长线切出底座、立锥、立柱、横柱各自的大占位与空隙（负形），核对锥尖偏左、圆锥底前缘探出底座、横柱轴线微斜的整体关系。'],
    ['找齐底座八个角点', '先定近角斜度，再推透视', '按两点透视规律先找最近的前顶角，举笔比出左右顶棱斜度（越靠视平线越平缓、越远离视平线越陡）；底面四角由顶角垂直下落核对，先定准八角再连线。'],
    ['找齐锥心与底圆切点', '锥尖吊垂线，侧棱定前后深度', '圆锥不落在底座正中，而是偏左靠前。先从锥尖垂直吊中轴，再沿底座侧棱量前后位置并顺顶面横棱退线交出锥心，定出外切方框四切点并看清前缘探出量。'],
    ['找齐立柱与横柱定位点', '中轴作参照，分别量左右宽度', '先找立柱竖直中轴，再标左右竖切线与顶底开口极点。对照锥尖垂线，分别量出横柱两端圆心。'],
    ['底座：对照八点连棱', '画透明体，检验透视收敛', '对照八个角点先连可见的顶面、前竖棱与底边，再极轻带出被挡住的背面透视棱（画透明体），检查上下角点是否垂直对齐、同组平行棱是否一致向灭点微收。'],
    ['圆锥：套方框切八边形', '圆藏于透视方框，切角找八点', '过四个切点按底座两组透视方向轻画外切方框，连对角线检验交点是否压在锥心上，再沿透视方向切去四个角，补齐共八个圆周切点。'],
    ['圆锥：分弧画底，连锥尖', '圆转过八点，两侧光滑相切', '放松手腕分四段轻擦过八个切点画出底圆（左右两端圆润转弯，切忌画尖成枣核），再从锥尖向底圆两侧作光滑切线，接触处自然过渡不折角。'],
    ['立柱：拉中轴、竖切线与外框', '分别量两侧，再比上下开口', '以立柱中轴为参照，分别量左右两条竖切线。过最高和最低点画水平线，围成两个外接框。比较各框的宽高，留意侧边切点是否偏离框高中点。'],
    ['立柱：底圆就地切角', '看长轴倾角，分两组切角', '外框对角线的交点是椭圆中心。长轴的方向随视角改变。分别量两组切点到中心的距离，再顺着短切线走弧。'],
    ['立柱：顶圆单独切角', '重新量开口，检查与竖边相切', '单独找顶圆的四个极点，重新判断长轴方向。视点与柱顶等高时，顶圆在画面上收成一条线。'],
    ['立柱：收两侧母线与近弧', '检查相切，分清可见与背弧', '检查两侧竖边与圆弧接合处有无硬拐角。底圆只强化朝前的近弧，背弧留淡。俯视能看见顶面，平视时只见一条线，仰视只画可见的前缘。'],
    ['横柱：连横轴与两端方框', '找准两轴交点，方框垂直横轴', '先连两端圆心的投影，找出横轴穿过圆锥中轴的位置。端面在空间里垂直于横轴，落到纸上要分别量出两端方框的倾角和宽度。'],
    ['横柱：两端分别割圆', '等大圆因视角夹角开口不同', '在两个端面方框内连对角线与十字中线、切角画弧。两端实际半径相同，因与视线夹角不同，画面上开口宽窄与倾斜感不同，且两端转折保持圆润。'],
    ['横柱：轻接两条公切母线', '先画穿通，核对平行透视', '沿两端椭圆的上下公切线轻轻画通横柱柱身（先画穿再找交线），确认两条公切母线与横中轴一致收向同一透视灭点。'],
    ['找穿入与穿出交点', '沿对应母线推出马鞍相贯线', '在横柱两端圆周取 8 对对应点连出辅助母线，每条母线在圆锥斜面穿入、穿出各得一交点；顺点连出两圈马鞍形相贯曲线，注意圆锥上窄下宽带来的曲率变化。'],
    ['辨清遮挡，复勾结构线', '近实远虚，转折与穿插压实', '轻提辅助底稿完成结构定型：淡去内部母线、立柱底圆背弧与被挡住的锥身；用线遵循“近实远虚、转折卡点、穿插压实”，前棱与底边稳重，远边与高处受光边透气。'],
    ['分三大面，叠出五大调子', '先二分暗部与投影，再推灰面', '遵循“先二分、后灰面、再深入”：先找明暗交界线与大投影并统一铺暗部（反光绝不亮过灰面），再由暗向亮柔和过渡出灰面，最后刻画互投影与着地接触缝。'],
  ];
  const finish = [
    '收线，轻带投影',
    '压实近边，略示落地',
    '退淡起稿线，沿近处的边再走一笔。只在底座和圆柱脚下轻扫几根线，让物体落稳。',
  ];

  // Split strokes where another surface starts hiding them. Straight edges
  // are sampled too: an occluder can cover just the middle of an edge.
  function visibleRuns(path, solids, eye) {
    const pts = path.length === 2 ? samples((t) => mix(path[0], path[1], t), 96) : path;
    const seen = (p) => !solids.some((s) => obscures(s, p, eye));
    const runs = [];
    let on = seen(pts[0]),
      run = on ? [pts[0]] : [];
    for (let i = 1; i < pts.length; i++) {
      const next = seen(pts[i]);
      if (next !== on) {
        let l = pts[i - 1],
          r = pts[i];
        // Avoid interpolating inside a curved solid. Use
        // the nearest sampled endpoint for curved paths.
        if (path.length === 2) {
          for (let j = 0; j < 12; j++) {
            const mid = mix(l, r, 0.5);
            if (seen(mid) === on) l = mid;
            else r = mid;
          }
        }
        if (on) {
          run.push(l);
          runs.push(run);
          run = [];
        } else run.push(r);
      }
      if (next) run.push(pts[i]);
      on = next;
    }
    if (run.length > 1) runs.push(run);
    return runs;
  }

  // Reconstruct a projected ellipse from its screen-space bounds and right
  // contact. In normalized coordinates x² - 2ρxy + y² = 1 - ρ², where
  // ρ is the normalized ordinate of the right contact. On y = ±x the
  // tangent point is sqrt((1 ± ρ)/2) of the way from center to corner.
  function measuredEllipse(left, right, high, low) {
    const cx = (left.x + right.x) / 2,
      cy = (high.y + low.y) / 2;
    const w = (right.x - left.x) / 2,
      h = (low.y - high.y) / 2;
    const center = { x: cx, y: cy };
    const rect = [
      { x: left.x, y: high.y },
      { x: right.x, y: high.y },
      { x: right.x, y: low.y },
      { x: left.x, y: low.y },
    ];
    if (h < 0.015) return { rect, center };
    const rho = Math.max(-1, Math.min(1, (right.y - cy) / h));
    const cuts = rect.map((corner, i) => {
      const fraction = Math.sqrt((1 + (i % 2 ? -rho : rho)) / 2);
      const x = corner.x - cx,
        y = corner.y - cy;
      const contact = { x: cx + fraction * x, y: cy + fraction * y };
      // Truncate the tangent at the two neighboring sides.
      const span = 1 - fraction;
      const ends = [-1, 1].map((s) => ({ x: contact.x + s * span * x, y: contact.y - s * span * y }));
      return { contact, ends, fraction };
    });
    const circle = samples((t) => {
      const angle = 2 * Math.PI * t,
        x = Math.cos(angle);
      return { x: cx + w * x, y: cy + h * (rho * x + Math.sqrt(1 - rho * rho) * Math.sin(angle)) };
    }, 144).slice(0, -1);
    // Eigenvectors of the ellipse shape matrix give its actual axes on
    // the sheet. Positive screen angles slope down toward the right.
    const a = w * w, b = rho * w * h, c = h * h;
    const delta = Math.hypot(a - c, 2 * b);
    const angle = .5 * Math.atan2(2 * b, a - c);
    const axes = [1, -1].map((sign, i) => {
      const radius = Math.sqrt(Math.max(0, (a + c + sign * delta) / 2));
      const theta = angle + i * Math.PI / 2;
      return [-radius, radius].map(r => ({ x: cx + r * Math.cos(theta), y: cy + r * Math.sin(theta) }));
    });
    return { rect, center, cuts, circle, axes, angle: delta > (a + c) * 1e-8 ? angle : null };
  }

  function ellipseGuide(shape, top, eyeY) {
    if (!shape.axes) return '视点与柱顶等高，顶圆收成一条线。用左右两侧的切点确定线段两端。';
    const degrees = shape.angle * 180 / Math.PI;
    const tilt = shape.angle === null ? '轮廓接近正圆' :
      Math.abs(degrees) < .05 ? '长轴接近水平' :
      '长轴向右' + (degrees > 0 ? '下' : '上') + '倾 ' + Math.abs(degrees).toFixed(1) + '°';
    const pct = i => (shape.cuts[i].fraction * 100).toFixed(1) + '%';
    const rim = top && eyeY < column.h ? '顶面被挡住，背弧只留淡稿。' : '左右两端要与竖边光滑相切。';
    return (top ? '顶圆' : '底圆') + tilt + '。从框心沿半对角线量，右上与左下取 ' +
      pct(1) + '，右下与左上取 ' + pct(2) + '。' + rim;
  }

  // Dedicated seated classroom build: finishes ALL key point locating (steps 0..4)
  // before drawing ANY closed solid or block-in silhouette (steps 5..14), then
  // resolves intersections (15..16) and realistic window-lit graphite shading (17).
  function buildClassroomCross(params, { structureOnly = false } = {}) {
    const { cam, groups, solids } = scene(params, true);
    const proj = cam.project,
      eye = cam.camPos,
      base = PE.buildBox(cam, box);
    const ops = [];
    ops.paper = paper;
    let step = 0;

    function add(type, data, weight = 1) {
      ops.push({ id: 'cc-' + ops.length, step, type, weight, ...data });
    }
    function orientPath(points, keepDir = false) {
      if (keepDir || points.length < 2) return points;
      const a = points[0], b = points[points.length - 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.hypot(dx, dy) < 1e-4) return points;
      const flip = Math.abs(dy) >= Math.abs(dx) * 0.35 ? dy < 0 : dx < 0;
      return flip ? points.slice().reverse() : points;
    }
    function pencil(points, style = {}, weight = 1) {
      if (points.length < 2) return;
      const { keepDir, ...rest } = style;
      add(
        'polyline',
        {
          points: orientPath(points, keepDir),
          layer: 'draft',
          color: P.graphiteMid,
          width: 1.2,
          alpha: 0.7,
          roughness: 0.68,
          fadeAfter: step + 1.15,
          fadeTo: 0.08,
          ...rest,
        },
        weight,
      );
    }
    const draw = (ps, style, w) => pencil(ps.map(proj), style, w);
    const dotAt = (p, layer = 'marks', color = P.red, fadeAfter = step + 1.4, r = 2.9) =>
      add('dot', { x: p.x, y: p.y, r, layer, color, fadeAfter, fadeTo: 0 }, 0.34);
    const axis = { layer: 'marks', color: P.red, dash: [8, 4], width: 1.05, fadeTo: 0.07 };
    const guide = { layer: 'draft', color: P.blue, width: 1.22, alpha: 0.72 };
    const label = (x, y, text, fadeAfter = step + 1.1) =>
      add(
        'label',
        {
          x,
          y,
          text,
          font: '600 21px "PingFang SC", system-ui, sans-serif',
          layer: 'marks',
          align: 'center',
          color: P.teal,
          fadeAfter,
          fadeTo: 0,
        },
        0.4,
      );
    const tick = (p, h, len = 11, color = P.blue, fadeAfter = step + 2.4) => {
      const dx = h ? len : 0,
        dy = h ? 0 : len;
      pencil(
        [
          { x: p.x - dx, y: p.y - dy },
          { x: p.x + dx, y: p.y + dy },
        ],
        { layer: 'marks', color, alpha: 0.9, width: 1.6, overshoot: 2, fadeAfter, fadeTo: 0 },
        0.48,
      );
    };
    function ink(path, objects = solids, style = {}) {
      for (const run of visibleRuns(path, objects, eye)) {
        const pts = run.map(proj);
        const bounds = PE.screenBounds(pts);
        if (bounds.w + bounds.h < 0.35) continue;
        const depth = pts[Math.floor(pts.length / 2)].depth;
        pencil(
          pts,
          {
            color: P.graphite,
            width: (2.25 * cam.dist) / depth,
            layer: 'final',
            roughness: 0.42,
            alpha: 0.95,
            fadeAfter: null,
            ...style,
          },
          Math.max(0.4, Math.min(2, (bounds.w + bounds.h) / 118)),
        );
      }
    }
    function limits(points) {
      return ['x', 'x', 'y', 'y'].map((k, i) =>
        points.reduce((a, b) => ((i === 0 || i === 3 ? b[k] < a[k] : b[k] > a[k]) ? b : a)),
      );
    }
    function square(s, top = false) {
      return PE.buildCuttingCircle(cam, top ? end(s) : s.base, s.u, s.v, s.r);
    }
    function frameCircle(cc, fadeAfter) {
      const q = cc.sqCorners;
      for (const i of [3, 0, 1, 2])
        pencil([q[i], q[(i + 1) % 4]], { ...guide, fadeAfter, overshoot: 3.2 }, 0.8);
    }
    function cut(cc, fadeAfter = step + 1.2) {
      for (const pair of [cc.sqCorners, cc.midpoints]) {
        for (const i of [0, 1]) pencil([pair[i], pair[i + 2]], { ...guide, alpha: 0.52, fadeAfter }, 0.78);
        if (pair === cc.sqCorners) dotAt(cc.center, 'marks', P.red, fadeAfter);
      }
      cc.midpoints.forEach((p) => dotAt(p, 'marks', P.red, fadeAfter));
      for (let i = 0; i < 4; i++) {
        pencil(
          [cc.octCorners[(2 * i + 7) % 8], cc.octCorners[2 * i]],
          { ...guide, color: P.red, width: 1.48, fadeAfter },
          0.72,
        );
        dotAt(cc.diagCirclePts[i], 'marks', P.teal, fadeAfter);
      }
    }
    function sketchCircle(cc, fadeAfter) {
      // Split the projected ellipse from its topmost point into 4 natural downward quarters.
      const pts = cc.circle;
      const n = pts.length;
      let topIdx = 0;
      for (let i = 1; i < n; i++) if (pts[i].y < pts[topIdx].y) topIdx = i;
      const q = Math.floor(n / 4);
      for (let i = 0; i < 4; i++) {
        const seg = [];
        const end = i === 3 ? n : (i + 1) * q;
        for (let k = i * q; k <= end; k++) seg.push(pts[(topIdx + k) % n]);
        pencil(seg, { width: 1.5, roughness: 0.44, fadeAfter, fadeTo: 0 }, 1.25);
      }
    }

    // Precompute exact 3D points so Steps 0..4 locate EVERYTHING before Steps 5..14 construct!
    const fromRight = cam.yawDeg < 0;
    const order = fromRight ? [6, 7, 4, 5] : [7, 6, 5, 4];
    const foot = square(upright);
    const apex = proj(end(upright));
    const sideX = fromRight ? box.x1 : box.x0;
    const depthMark = proj(point(sideX, box.y1, upright.base.z));
    const corner = proj(point(sideX, box.y1, box.z1));
    const front = proj(point(upright.base.x, box.y1, box.z1));
    const columnSides = sides(column, eye).sort((x, y) => proj(x[0]).x - proj(y[0]).x);
    const rails = columnSides.map((pair) => pair.map(proj));
    const measured = [];
    for (const top of [true, false]) {
      const contacts = columnSides.map(([p]) => Math.atan2(p.z - column.base.z, p.x - column.base.x));
      contacts.push(Math.PI / 2 + cam.yaw, cam.yaw - Math.PI / 2);
      const angles = contacts.map((t) => (t + 2 * Math.PI) % (2 * Math.PI)).sort((u, v) => u - v);
      const points = angles.map((t) => proj(rim(column, t, top)));
      const [left, right, low, high] = limits(points);
      measured.push({ ...measuredEllipse(left, right, high, low), points, high, low, top });
    }
    const crossSide = square(cross);
    const crossOther = square(cross, true);
    const foundation = solids.filter((s) => s !== cross);
    const coneSides = sides(upright, eye);
    const uprightPaths = [...coneSides, ring(upright)];

    // =========================================================================
    // PHASE 1: 全部关键点定位（第 0–4 步：纯刻线与落点，无任何闭合体块轮廓！）
    // =========================================================================

    // Step 0: 四点定构图（左、右、下、上）
    step = 0;
    const [left, right, bottom, topPoint] = limits(groups.flat().map(proj));
    const edgeStyle = { ...guide, layer: 'marks', roughness: 0.16, fadeTo: 0 };
    for (const [p, edge, text] of [
      [left, 0, '左'],
      [right, paper.width, '右'],
    ]) {
      pencil([{ x: edge, y: p.y }, p], { ...edgeStyle, keepDir: true }, 1.05);
      tick(p, false, 18, P.graphite, 1.15);
      label((edge + p.x) / 2, p.y - 22, text);
    }
    for (const [p, dy, text] of [
      [bottom, 28, '下'],
      [topPoint, -26, '上'],
    ]) {
      tick(p, true, 18, P.graphite, 1.15);
      label(p.x, p.y + dy, text);
      pencil(
        [
          { x: left.x, y: p.y },
          { x: right.x, y: p.y },
        ],
        { ...edgeStyle, dash: [7, 6], alpha: 0.42 },
        1.4,
      );
    }

    // Step 1: 标出全部四个体块的边界刻线与基准落点（ZERO closed outlines!）
    step = 1;
    const contact = proj(point(column.base.x, 0, box.z1));
    pencil([base.p[3], contact], { ...guide, dash: [6, 6], color: P.teal, fadeAfter: 5.5, fadeTo: 0.08 });
    dotAt(contact, 'marks', P.red, 5.5);
    groups.forEach((group, i) => {
      const pts = group.map(proj);
      const until = [5.2, 6.2, 8.2, 12.2][i];
      const marks = limits(pts);
      for (const [j, p] of marks.entries()) {
        tick(p, j >= 2, 10, i === 1 || i === 3 ? P.teal : P.blue, until);
      }
    });
    // Mark only the cone apex & horizontal cylinder center points (no outlines!)
    dotAt(apex, 'marks', P.red, 7.6, 3.3);
    dotAt(crossSide.center, 'marks', P.red, 12.4, 3.1);
    dotAt(proj(end(cross)), 'marks', P.red, 12.4, 3.1);

    // Step 2: 逐个找出底座长方体的全部 8 个角点
    step = 2;
    const corners = base.p;
    const limitsBox = PE.screenBounds(corners);
    const topGuide = limitsBox.minY - 23;
    const leftGuide = limitsBox.minX - 28;
    const alignment = {
      ...guide,
      layer: 'marks',
      dash: [4, 4],
      roughness: 0.14,
      alpha: 0.52,
      fadeAfter: 5.1,
      fadeTo: 0,
    };
    for (const index of [...order, ...order.map((i) => i - 4)]) {
      const p = corners[index];
      const xMark = { x: p.x, y: topGuide };
      const yMark = { x: leftGuide, y: p.y };
      tick(xMark, false, 6, P.blue, 5.1);
      pencil([xMark, p], alignment, 0.72);
      tick(yMark, true, 6, P.teal, 5.1);
      pencil([yMark, p], { ...alignment, color: P.teal }, 0.72);
      dotAt(p, 'marks', P.red, 5.6, 3.1);
    }

    // Step 3: 找齐圆锥底心、前后偏移点与底圆外切方框 4 切点 + 4 角点
    step = 3;
    const c = foot.center;
    pencil([apex, { x: c.x, y: c.y + 18 }], { ...axis, fadeAfter: 7.4 });
    pencil([corner, depthMark], { ...guide, width: 2.3, color: P.teal, fadeAfter: 6.2 });
    dotAt(depthMark, 'marks', P.teal, 6.2);
    pencil([depthMark, c], { ...guide, dash: [6, 4], color: P.teal, fadeAfter: 6.2 });
    dotAt(c, 'marks', P.red, 7.6, 3.3);
    tick(front, true, 7, P.teal, 6.2);
    pencil([front, foot.midpoints[2]], { ...axis, dash: null, width: 2.2, fadeAfter: 6.2 });
    for (const m of foot.midpoints) dotAt(m, 'marks', P.red, 7.0, 2.9);
    for (const q of foot.sqCorners) dotAt(q, 'marks', P.blue, 6.4, 2.5);

    // Step 4: 找齐立柱 4 个侧切点、上下 4 个极点，以及横柱端面极点（至此所有点定位完成！）
    step = 4;
    for (const [fPt, hPt] of rails) {
      tick(hPt, false, 8, P.blue, 8.6);
      dotAt(hPt, 'marks', P.red, 9.2, 3.0);
      dotAt(fPt, 'marks', P.red, 9.2, 3.0);
    }
    for (const shape of measured) {
      if (shape.circle) {
        for (const p of [shape.high, shape.low]) tick(p, true, 7, P.blue, 10.6);
        for (const p of shape.points) dotAt(p, 'marks', P.red, 11.2, 2.8);
      }
    }
    for (const cc of [crossSide, crossOther]) {
      for (const m of cc.midpoints) dotAt(m, 'marks', P.teal, 13.4, 2.6);
      dotAt(cc.center, 'marks', P.red, 13.8, 3.0);
    }
    label(paper.width / 2, 996, '全部关键点定位完成 → 下一步开始分块画', 5.25);

    // =========================================================================
    // PHASE 2: 分块起稿与割圆成体（第 5–14 步：底座 → 圆锥 → 立柱 → 横柱）
    // =========================================================================

    // Step 5: 底座长方体：对照八点轻稿连棱（全部先起轻稿，不提前压死成最终黑线！）
    step = 5;
    const topEdges = fromRight ? [6, 7, 4, 5] : [6, 5, 4, 7];
    const boxEdges = [...topEdges, ...order.map((i) => i + 4), ...topEdges.map((i) => i - 4)].map(
      (i) => base.edges[i],
    );
    for (const e of boxEdges) {
      const path = [e.a3, e.b3];
      if (!e.visible) draw(path, { ...guide, dash: [6, 5], alpha: 0.48, fadeAfter: 15.8, fadeTo: 0 }, 0.55);
      else {
        // Light 2H block-in construction; final crisp darkening happens together in Step 16!
        draw(path, { color: P.graphiteMid, width: 1.38, alpha: 0.72, fadeAfter: 15.8, fadeTo: 0.16 }, 0.72);
      }
    }

    // Step 6: 圆锥：连外切方框，切去四角
    step = 6;
    for (const j of [2, 0, 3, 1]) {
      pencil([c, foot.midpoints[j]], { ...guide, dash: [4, 4], fadeAfter: 7.4 }, 0.62);
      pencil(
        [foot.sqCorners[j], foot.sqCorners[(j + 1) % 4]],
        { ...guide, fadeAfter: 7.6, overshoot: 3.2 },
        0.88,
      );
    }
    cut(foot, 7.6);

    // Step 7: 圆锥：轻擦底圆，立中轴连锥尖（轻稿起形，留待第 16 步统一压实）
    step = 7;
    sketchCircle(foot, 15.8);
    draw([end(upright), upright.base], { ...axis, fadeAfter: 15.8 });
    for (const path of uprightPaths)
      ink(path, foundation, { layer: 'draft', color: P.graphiteMid, width: 1.45, alpha: 0.78, fadeAfter: 15.8, fadeTo: 0.12 });

    // Step 8: 立柱：立竖中轴、连竖切线与上下外接矩形
    step = 8;
    // The projected cylinder axis is a reference for measuring each side.
    draw([end(column), column.base], { ...axis, fadeAfter: 11.4, fadeTo: 0 }, 1.15);
    for (const [fPt, hPt] of rails) {
      pencil(
        [
          { x: hPt.x, y: hPt.y - 16 },
          { x: fPt.x, y: fPt.y + 16 },
        ],
        { ...guide, width: 1.55, fadeAfter: 11.4, fadeTo: 0 },
        1.35,
      );
    }
    for (const shape of measured) {
      const style = { ...guide, fadeAfter: 11.4, fadeTo: 0, roughness: 0.22, alpha: 0.55 };
      if (!shape.circle) {
        pencil(shape.rect.slice(0, 2), style);
        continue;
      }
      for (let i = 0; i < 4; i++) pencil([shape.rect[i], shape.rect[(i + 1) % 4]], style, 0.68);
    }

    ops.ellipses = { 9: measured[1], 10: measured[0] };
    // The frame is axis-aligned. The principal axes of the projection may tilt.
    for (const [i, shape] of measured.slice().reverse().entries()) {
      step = 9 + i;
      const { rect, center, cuts, points } = shape;
      const note = ellipseGuide(shape, i === 1, cam.eyeY);
      if (!cuts) {
        pencil(rect.slice(0, 2), { ...guide, note });
        continue;
      }
      for (const axis of shape.axes)
        pencil(axis, { ...guide, note, dash: [5, 4], alpha: .58, fadeAfter: step + .95, fadeTo: 0 }, .72);
      for (let j = 0; j < 2; j++)
        pencil([rect[j], rect[j + 2]], { ...guide, dash: [6, 4], fadeAfter: step + 0.95, fadeTo: 0 });
      dotAt(center, 'marks', P.graphiteMid, step + 0.95);
      const rightPt = points.reduce((x, y) => (x.x > y.x ? x : y));
      for (const j of [1, 3, 2, 0]) {
        const { contact: ct, ends, fraction } = cuts[j];
        if (j === 1 || j === 2) {
          const cn = j === 1 ? rect[2] : rect[1];
          pencil(
            [rightPt, cn],
            { ...guide, color: P.red, width: 2.1, fadeAfter: step + 0.85, fadeDur: 0.16, fadeTo: 0 },
            0.55,
          );
          const pair = j === 1 ? '右上、左下' : '右下、左上';
          label(paper.width / 2, j === 1 ? 973 : 1004,
            pair + ' · 从框心取半对角线的 ' + (fraction * 100).toFixed(1) + '%');
        }
        pencil([center, ct], { ...guide, color: P.teal, width: 1.55, fadeAfter: step + 0.95, fadeTo: 0 }, 0.62);
        dotAt(ct, 'marks', P.teal, step + 0.95);
        pencil(ends, { ...guide, color: P.red, width: 1.55, fadeAfter: step + 0.95, fadeTo: 0 }, 0.72);
      }
      sketchCircle(shape, step + 1.05);
    }

    // Step 11: 立柱：轻收两侧母线与近弧（仍保持轻稿，留待第 16 步统一压实）
    step = 11;
    const draftSolid = { layer: 'draft', color: P.graphiteMid, width: 1.45, alpha: 0.78, fadeAfter: 15.8, fadeTo: 0.14 };
    for (const path of sides(column, eye)) ink(path, solids, draftSolid);
    ink(ring(column), solids, draftSolid);
    if (Math.abs(cam.eyeY - column.h) < 1e-7)
      pencil([rails[0][1], rails[1][1]], draftSolid);
    else ink(ring(column, true), solids, draftSolid);

    // Step 12: 横柱：连横轴与两端竖直方框
    step = 12;
    draw([cross.base, end(cross)], { ...axis, fadeAfter: 16.4 });
    frameCircle(crossSide, 14.4);
    frameCircle(crossOther, 14.4);

    // Step 13: 横柱：两端分别割圆
    step = 13;
    cut(crossSide, 16.4);
    sketchCircle(crossSide, 16.6);
    cut(crossOther, 16.4);
    sketchCircle(crossOther, 16.6);

    // Step 14: 横柱：轻接两条公切母线
    step = 14;
    const generators = sides(cross, eye);
    for (const path of generators) draw(path, { fadeAfter: 16.4, fadeTo: 0, width: 1.58 });

    // =========================================================================
    // PHASE 3: 穿插交线 + 擦淡遮挡 + 真实高窗素描明暗调子与投影
    // =========================================================================

    // Step 15: 找穿入与穿出交点
    step = 15;
    for (let i = 0; i < 8; i++) {
      const t = (2 * Math.PI * i) / 8;
      draw([rim(cross, t), rim(cross, t, true)], { ...guide, alpha: 0.36, fadeAfter: 16.6, fadeTo: 0 }, 0.65);
      joints(t).forEach((p) => dotAt(proj(p), 'marks', P.red, 16.6));
    }
    for (const loop of loops) draw(loop, { ...axis, dash: [4, 3], fadeAfter: 16.6, fadeTo: 0 }, 1.9);

    // Step 16: 擦淡遮挡，统一压实全部可见轮廓与交线（近实远虚）
    step = 16;
    for (const e of boxEdges) {
      if (!e.visible) continue;
      ink([e.a3, e.b3], solids, { width: e.isSilhouette ? 2.25 : 1.78, alpha: e.isSilhouette ? 0.92 : 0.8 });
    }
    for (const path of [...uprightPaths, ...generators, ring(cross), ring(cross, true)])
      ink(path, solids, { width: 1.9, alpha: 0.88 });
    for (const loop of loops) ink(loop, solids, { width: 2.35, alpha: 0.96 });
    for (const path of sides(column, eye)) ink(path, solids, { width: 1.95, alpha: 0.9 });
    ink(ring(column), solids, { width: 2.25, alpha: 0.94 });
    if (Math.abs(cam.eyeY - column.h) < 1e-7)
      pencil([rails[0][1], rails[1][1]], { layer: 'final', color: P.graphite, width: 1.85, fadeAfter: null });
    else ink(ring(column, true), solids, { width: 1.85, alpha: 0.86 });

    if (structureOnly) return ops;

    // Step 17: 真人素描三大面五大调子（衬底背景 + 蹭灰过渡底调 + 密集随形/交叉排线 + 实虚落地投影）
    step = 17;
    const sunDir = { x: -0.58, y: 0.76, z: 0.29 };
    const masks = groups.map((g) => PE.hull(g.map(proj)));
    const clampPaper = (p) => ({
      x: Math.max(0, Math.min(paper.width, p.x)),
      y: Math.max(0, Math.min(paper.height, p.y)),
    });

    const crossLeftMask = PE.hull([...ring(cross), ...loops[0]].map(proj));
    const crossRightMask = PE.hull([...ring(cross, true), ...loops[1]].map(proj));
    const coneMasks = [crossLeftMask, crossRightMask];

    // 1) Two-layer tabletop cast shadows (deep 4B root occlusion + soft feathered penumbra)
    for (const group of [groups[0], groups[2]]) {
      const broad = PE.hull(group.map((p) => clampPaper(proj(point(p.x + p.y * 0.24, 0, p.z + p.y * 0.05)))));
      const bnd = PE.screenBounds(broad);
      add(
        'fill',
        {
          points: broad,
          masks,
          layer: 'shade',
          grad: {
            x0: bnd.minX, y0: bnd.minY, x1: bnd.maxX, y1: bnd.maxY,
            stops: [
              [0, 'rgba(30, 29, 27, 0.34)'],
              [0.5, 'rgba(38, 36, 33, 0.20)'],
              [1, 'rgba(48, 46, 42, 0.04)'],
            ],
          },
        },
        0.55,
      );
      add(
        'hatch',
        { points: broad, masks, layer: 'shade', organic: true, color: P.graphite, alpha: 0.26, angle: -8, spacing: 4.4, width: 1.0 },
        0.65,
      );
      const tight = PE.hull(group.map((p) => clampPaper(proj(point(p.x + p.y * 0.075, 0, p.z + p.y * 0.018)))));
      add(
        'hatch',
        { points: tight, masks, layer: 'shade', organic: true, color: P.graphite, alpha: 0.42, angle: -18, spacing: 3.6, width: 1.15 },
        0.55,
      );
    }

    // 2) Pedestal box faces (soft halftone on mid front face, velvety dark cross-hatch on right shadow plane)
    for (const f of base.faces) {
      if (!f.visible || f.key === 'top' || f.key === 'bottom') continue;
      const lit = dot(f.n, sunDir);
      const poly = f.idx.map((k) => base.p[k]);
      const fBnd = PE.screenBounds(poly);
      if (lit < 0.05) {
        add(
          'fill',
          {
            points: poly,
            masks: [masks[1], masks[2], masks[3]].filter(Boolean),
            layer: 'shade',
            grad: {
              x0: fBnd.minX, y0: fBnd.minY, x1: fBnd.maxX, y1: fBnd.maxY,
              stops: [
                [0, lit < -0.25 ? 'rgba(34, 33, 30, 0.28)' : 'rgba(38, 36, 33, 0.14)'],
                [1, lit < -0.25 ? 'rgba(34, 33, 30, 0.18)' : 'rgba(38, 36, 33, 0.08)'],
              ],
            },
          },
          0.45,
        );
        add(
          'hatch',
          { points: poly, masks: [masks[1], masks[2], masks[3]].filter(Boolean), layer: 'shade', organic: true, color: P.graphite, alpha: lit < -0.25 ? 0.34 : 0.16, angle: -56, spacing: 4.5, width: 1.05 },
          0.7,
        );
        if (lit < -0.2) {
          add(
            'hatch',
            { points: poly, masks: [masks[1], masks[2], masks[3]].filter(Boolean), layer: 'shade', organic: true, color: P.graphite, alpha: 0.22, angle: -32, spacing: 5.8, width: 0.96 },
            0.55,
          );
        }
      } else {
        // Gentle cool-grey halftone on front plane so it reads separate from bright top face
        add(
          'fill',
          {
            points: poly,
            masks: [masks[1], masks[2], masks[3]].filter(Boolean),
            layer: 'shade',
            grad: {
              x0: fBnd.minX, y0: fBnd.minY, x1: fBnd.maxX, y1: fBnd.maxY,
              stops: [
                [0, 'rgba(46, 44, 40, 0.03)'],
                [1, 'rgba(46, 44, 40, 0.09)'],
              ],
            },
          },
          0.35,
        );
      }
    }

    // Helper: pick ONLY the closer front rim of a horizontal projected circle (never the lit back rim!)
    const frontHalf = (pts) => {
      const n = pts.length;
      let minI = 0, maxI = 0;
      for (let i = 1; i < n; i++) {
        if (pts[i].x < pts[minI].x) minI = i;
        if (pts[i].x > pts[maxI].x) maxI = i;
      }
      const walk = (a, b) => {
        const out = [];
        for (let i = a; ; i = (i + 1) % n) {
          out.push(pts[i]);
          if (i === b) break;
        }
        return out;
      };
      const A = walk(minI, maxI);
      const B = walk(maxI, minI);
      const avg = (arr) => arr.reduce((s, p) => s + p.y, 0) / arr.length;
      const chosen = avg(A) >= avg(B) ? A : B;
      if (chosen.length > 1 && chosen[0].x > chosen[chosen.length - 1].x) chosen.reverse();
      return chosen;
    };

    // 3) Upright cone: halftone -> core shadow -> reflected light (FRONT rim only!)
    const coneFront = frontHalf(ring(upright).slice(0, -1).map(proj));
    const coneBaseCx = proj(upright.base).x;
    const coneShadow = coneFront.filter((p) => p.x >= coneBaseCx + 2);
    if (coneShadow.length >= 2) {
      const cPoly = [apex, ...coneShadow];
      const cBnd = PE.screenBounds(cPoly);
      add(
        'fill',
        {
          points: cPoly,
          masks: coneMasks,
          layer: 'shade',
          grad: {
            x0: cBnd.minX, y0: cBnd.minY, x1: cBnd.maxX, y1: cBnd.minY + 12,
            stops: [
              [0, 'rgba(34, 33, 30, 0.08)'],
              [0.24, 'rgba(30, 29, 27, 0.34)'], // core shadow!
              [0.72, 'rgba(34, 33, 30, 0.24)'],
              [1, 'rgba(42, 40, 36, 0.14)'], // gentle bounce reflection!
            ],
          },
        },
        0.5,
      );
      add(
        'hatch',
        { points: cPoly, masks: coneMasks, layer: 'shade', organic: true, color: P.graphite, alpha: 0.3, angle: -66, spacing: 4.2, width: 1.02 },
        0.72,
      );
      const midCut = Math.max(2, Math.floor(coneShadow.length * 0.42));
      add(
        'hatch',
        { points: [apex, ...coneShadow.slice(0, midCut)], masks: coneMasks, layer: 'shade', organic: true, color: P.graphite, alpha: 0.24, angle: -52, spacing: 5.2, width: 0.96 },
        0.55,
      );
    }

    // 4) Right column: smooth cylindrical value roll (core shadow -> dark side -> right bounce rim!)
    const colTopF = frontHalf(ring(column, true).slice(0, -1).map(proj));
    const colBotF = frontHalf(ring(column).slice(0, -1).map(proj));
    const colCx = proj(column.base).x;
    const bandTop = colTopF.filter((p) => p.x >= colCx - 10);
    const bandBot = colBotF.filter((p) => p.x >= colCx - 10);
    if (bandTop.length >= 2 && bandBot.length >= 2) {
      const colPoly = [...bandTop, ...bandBot.slice().reverse()];
      const cb = PE.screenBounds(colPoly);
      add(
        'fill',
        {
          points: colPoly,
          layer: 'shade',
          grad: {
            x0: cb.minX, y0: cb.minY, x1: cb.maxX, y1: cb.minY,
            stops: [
              [0, 'rgba(40, 38, 35, 0.02)'],
              [0.24, 'rgba(30, 29, 27, 0.36)'], // dark core shadow band
              [0.62, 'rgba(34, 33, 30, 0.26)'],
              [0.9, 'rgba(40, 38, 35, 0.14)'], // subtle bounce reflection on far right!
              [1, 'rgba(42, 40, 36, 0.19)'],
            ],
          },
        },
        0.55,
      );
      add(
        'hatch',
        { points: colPoly, layer: 'shade', organic: true, color: P.graphite, alpha: 0.28, angle: -86, spacing: 4.1, width: 1.04 },
        0.78,
      );
      const cA = Math.min(bandTop.length - 1, Math.floor(bandTop.length * 0.48));
      const cB = Math.min(bandBot.length - 1, Math.floor(bandBot.length * 0.48));
      const startA = Math.max(0, Math.floor(bandTop.length * 0.12));
      const startB = Math.max(0, Math.floor(bandBot.length * 0.12));
      if (cA > startA && cB > startB) {
        add(
          'hatch',
          { points: [...bandTop.slice(startA, cA + 1), ...bandBot.slice(startB, cB + 1).reverse()], layer: 'shade', organic: true, color: P.graphite, alpha: 0.28, angle: -64, spacing: 4.8, width: 1.0 },
          0.55,
        );
      }
    }

    // 5) Horizontal piercing cylinder underside (smooth gradient + dense hatch split at loops[0]/loops[1])
    const lowExtreme = (arr) => arr.reduce((a, b) => (b.y > a.y ? b : a));
    const crossLowerPts = (ring3, seam3) => {
      const r2 = ring3.slice(0, -1).map(proj);
      const s2 = seam3.slice(0, -1).map(proj);
      const rLow = lowExtreme(r2);
      const sLow = lowExtreme(s2);
      const rMid = { x: r2.reduce((u, p) => u + p.x, 0) / r2.length, y: r2.reduce((u, p) => u + p.y, 0) / r2.length };
      const sMid = { x: s2.reduce((u, p) => u + p.x, 0) / s2.length, y: s2.reduce((u, p) => u + p.y, 0) / s2.length };
      return [
        { x: rMid.x, y: rMid.y + (rLow.y - rMid.y) * 0.15 },
        { x: sMid.x, y: sMid.y + (sLow.y - sMid.y) * 0.15 },
        sLow,
        rLow,
      ];
    };
    for (const [r3, s3] of [[ring(cross), loops[0]], [ring(cross, true), loops[1]]]) {
      const poly = crossLowerPts(r3, s3);
      const pb = PE.screenBounds(poly);
      add(
        'fill',
        {
          points: poly,
          masks: [masks[1]],
          layer: 'shade',
          grad: {
            x0: pb.minX, y0: pb.minY, x1: pb.minX, y1: pb.maxY,
            stops: [
              [0, 'rgba(34, 33, 30, 0.04)'],
              [0.52, 'rgba(30, 29, 27, 0.28)'],
              [1, 'rgba(38, 36, 33, 0.18)'],
            ],
          },
        },
        0.4,
      );
      add(
        'hatch',
        { points: poly, masks: [masks[1]], layer: 'shade', organic: true, color: P.graphite, alpha: 0.28, angle: -9, spacing: 4.1, width: 0.96 },
        0.55,
      );
    }
    const rightCapVis = dot(cross.axis, { x: eye.x - end(cross).x, y: eye.y - end(cross).y, z: eye.z - end(cross).z }) > 0;
    if (rightCapVis) {
      const capPoly = ring(cross, true).slice(0, -1).map(proj);
      add(
        'fill',
        { points: capPoly, layer: 'shade', color: 'rgba(34, 33, 30, 0.22)' },
        0.35,
      );
      add(
        'hatch',
        { points: capPoly, layer: 'shade', organic: true, color: P.graphite, alpha: 0.28, angle: -70, spacing: 3.8, width: 0.94 },
        0.4,
      );
    }

    // Allocate realistic wrist-travel pauses between every gesture
    for (let i = 0; i <= step; i++) {
      const batch = ops.filter((o) => o.step === i);
      let last;
      const travel = batch.map((o) => {
        const pts = o.type === 'dot' ? [o] : o.points;
        if (!pts?.length) return 0;
        const d = last ? Math.hypot(pts[0].x - last.x, pts[0].y - last.y) : 180;
        last = pts.at(-1);
        return 0.14 + Math.min(0.95, d / 560);
      });
      const total = batch.reduce((n, o, j) => n + o.weight + travel[j], 0);
      let t = 0;
      for (const [j, o] of batch.entries()) {
        t += travel[j];
        o.t0 = (t / total) * 0.96;
        o.t1 = ((t + 0.94 * o.weight) / total) * 0.96;
        t += o.weight;
      }
    }
    return ops;
  }

  function build(params, pierce, options) {
    if (pierce) return buildClassroomCross(params, options);
    const { cam, groups, solids, support, touch, low } = scene(params, pierce);
    const proj = cam.project,
      eye = cam.camPos,
      base = PE.buildBox(cam, box);
    const finishStep = common.length + (pierce ? extra.length : 0);
    const ops = [];
    ops.paper = paper;
    let step = 0;
    // Allocate time per gesture, leaving a short pause before the next stroke.
    function add(type, data, weight = 1) {
      ops.push({ id: 'life-' + ops.length, step, type, weight, ...data });
    }
    function orientPath(points, keepDir = false) {
      if (keepDir || points.length < 2) return points;
      const a = points[0], b = points[points.length - 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.hypot(dx, dy) < 1e-4) return points;
      const flip = Math.abs(dy) >= Math.abs(dx) * 0.35 ? dy < 0 : dx < 0;
      return flip ? points.slice().reverse() : points;
    }
    function pencil(points, style = {}, weight = 1) {
      if (points.length < 2) return;
      const { keepDir, ...rest } = style;
      add(
        'polyline',
        {
          points: orientPath(points, keepDir),
          layer: 'draft',
          color: P.graphiteMid,
          width: 1.24,
          alpha: 0.71,
          roughness: 0.62,
          fadeAfter: step + 1.08,
          fadeTo: 0.08,
          ...rest,
        },
        weight,
      );
    }
    const draw = (ps, style, w) => pencil(ps.map(proj), style, w);
    const dotAt = (p, layer = 'marks', color = P.red) =>
      add('dot', { x: p.x, y: p.y, r: 3, layer, color, fadeAfter: step + 1.02, fadeTo: 0 }, 0.34);
    const axis = { layer: 'marks', color: P.red, dash: [8, 4], width: 1.05 };
    const guide = { layer: 'draft', color: P.blue, width: 1.28, alpha: 0.74 };
    const label = (x, y, text) =>
      add(
        'label',
        {
          x,
          y,
          text,
          font: '600 22px "PingFang SC", system-ui, sans-serif',
          layer: 'marks',
          align: 'center',
          color: P.teal,
          fadeAfter: step + 1,
          fadeTo: 0,
        },
        0.4,
      );
    const tick = (p, h, len = 12, color = P.blue) => {
      const dx = h ? len : 0,
        dy = h ? 0 : len;
      pencil(
        [
          { x: p.x - dx, y: p.y - dy },
          { x: p.x + dx, y: p.y + dy },
        ],
        { layer: 'marks', color, alpha: 0.92, width: 1.65, overshoot: 2, fadeAfter: step + 1.2, fadeTo: 0 },
        0.55,
      );
    };
    function ink(path, objects = solids, style = {}) {
      for (const run of visibleRuns(path, objects, eye)) {
        const pts = run.map(proj);
        const bounds = PE.screenBounds(pts);
        if (bounds.w + bounds.h < 0.35) continue;
        const depth = pts[Math.floor(pts.length / 2)].depth;
        pencil(
          pts,
          {
            color: P.graphite,
            width: (2.2 * cam.dist) / depth,
            layer: 'final',
            roughness: 0.34,
            alpha: 0.94,
            fadeAfter: null,
            ...style,
          },
          Math.max(0.4, Math.min(2, (bounds.w + bounds.h) / 120)),
        );
      }
    }
    function limits(points) {
      return ['x', 'x', 'y', 'y'].map((k, i) =>
        points.reduce((a, b) => ((i === 0 || i === 3 ? b[k] < a[k] : b[k] > a[k]) ? b : a)),
      );
    }
    const extremes = limits(groups.flat().map(proj));
    const [left, right, bottom, topPoint] = extremes;
    const edgeStyle = { ...guide, layer: 'marks', roughness: 0.12, fadeTo: 0 };
    for (const [p, edge, text] of [
      [left, 0, '左'],
      [right, paper.width, '右'],
    ]) {
      // Measure from the paper edge before placing the vertical pencil mark.
      pencil([{ x: edge, y: p.y }, p], { ...edgeStyle, keepDir: true }, 1.1);
      tick(p, false, 19, P.graphite);
      label((edge + p.x) / 2, p.y - 22, text);
    }
    for (const [p, dy, text] of [
      [bottom, 28, '下'],
      [topPoint, -26, '上'],
    ]) {
      tick(p, true, 19, P.graphite);
      label(p.x, p.y + dy, text);
      pencil(
        [
          { x: left.x, y: p.y },
          { x: right.x, y: p.y },
        ],
        { ...edgeStyle, dash: [7, 6], alpha: 0.44 },
        1.5,
      );
    }
    step = 1;
    pencil([base.p[3], touch], { ...guide, dash: [6, 6], color: P.teal, fadeAfter: 4, fadeTo: 0.1 });
    pencil([proj(column.base),touch],{...guide,dash:[4,4],fadeTo:0});
    dotAt(touch);
    const columnSides = sides(column, eye).sort((a, b) => proj(a[0]).x - proj(b[0]).x);
    const rails = columnSides.map((pair) => pair.map(proj));
    // Keep each block-in until the corresponding form is developed.
    groups.forEach((group, i) => {
      const pts = group.map(proj),
        until = [3, 7, 8, 11][i];
      const marks = limits(pts);
      for (const [j, p] of marks.entries()) {
        tick(p, j >= 2, 11, i === 1 || i === 3 ? P.teal : P.blue);
        ops[ops.length - 1].fadeAfter = until;
      }
      if (i === 0) return;
      if (i === 2) {
        for (const [foot, head] of rails)
          pencil([head, foot], { ...guide, alpha: 0.48, fadeAfter: 8, fadeTo: 0 });
        return;
      }
      const s = i === 1 ? upright : cross;
      const blockStyle = { ...guide, alpha: 0.38, roughness: 1, fadeAfter: until, fadeTo: 0 };

      const foot = proj(s.base),
        head = proj(end(s));
      for (const p of s === upright ? [head] : [foot, head]) {
        dotAt(p);
        ops[ops.length - 1].fadeAfter = until;
      }
      if (s !== upright) pencil([foot, head], { ...blockStyle, dash: [6, 5] }, 0.75);

      const edges = sides(s, eye);
      if (edges.length === 2) {
        const [p, q] = edges.map((e) => proj(e[0]));
        pencil(
          s === cross ? [p, proj(edges[0][1]), proj(edges[1][1]), q, p] : [p, head, q, p],
          blockStyle,
          1.6,
        );
      }
    });

    step = 2;
    const corners = base.p;
    const fromRight = cam.yawDeg < 0;
    // First the near angle, then its two neighbors, then their opposite.
    const order = fromRight ? [6, 7, 5, 4] : [7, 6, 4, 5];
    const limitsBox = PE.screenBounds(corners);
    const topGuide = limitsBox.minY - 23,
      leftGuide = limitsBox.minX - 28;
    const alignment = {
      ...guide,
      layer: 'marks',
      dash: [4, 4],
      roughness: 0.12,
      alpha: 0.54,
      fadeAfter: 3,
      fadeTo: 0,
    };
    for (const index of [...order, ...order.map((i) => i - 4)]) {
      const p = corners[index],
        xMark = { x: p.x, y: topGuide },
        yMark = { x: leftGuide, y: p.y };
      tick(xMark, false, 6);
      pencil([xMark, p], alignment, 0.8);
      tick(yMark, true, 6, P.teal);
      pencil([yMark, p], { ...alignment, color: P.teal }, 0.8);
      dotAt(p);
      ops[ops.length - 1].fadeAfter = 3.7;
    }
    step = 3;
    const foundation = solids.filter((s) => s !== cross);
    const topEdges = fromRight ? [6, 7, 4, 5] : [6, 5, 4, 7];
    const boxEdges = [...topEdges, ...order.map((i) => i + 4), ...topEdges.map((i) => i - 4)].map(
      (i) => base.edges[i],
    );
    for (const e of boxEdges) {
      const path = [e.a3, e.b3];
      if (!e.visible) draw(path, { ...guide, dash: [6, 5], fadeTo: 0 }, 0.55);
      else {
        // Draw through while constructing the box, then lift only the hidden stretches.
        draw(path, { width: 1.36, fadeAfter: 7, fadeTo: 0 }, 0.75);
        ink(path, solids, { width: 1.9 });
      }
    }

    function square(s, top = false) {
      return PE.buildCuttingCircle(cam, top ? end(s) : s.base, s.u, s.v, s.r);
    }
    function frameCircle(cc, fadeAfter) {
      const q = cc.sqCorners;
      for (const i of [3, 0, 1, 2])
        pencil([q[i], q[(i + 1) % 4]], { ...guide, fadeAfter, overshoot: 3 }, 0.8);
    }
    function cut(cc) {
      for (const pair of [cc.sqCorners, cc.midpoints]) {
        for (const i of [0, 1]) pencil([pair[i], pair[i + 2]], { ...guide, alpha: 0.55 }, 0.8);
        if (pair === cc.sqCorners) dotAt(cc.center);
      }
      cc.midpoints.forEach((p) => dotAt(p));
      for (let i = 0; i < 4; i++) {
        pencil(
          [cc.octCorners[(2 * i + 7) % 8], cc.octCorners[2 * i]],
          { ...guide, color: P.red, width: 1.52 },
          0.73,
        );
        dotAt(cc.diagCirclePts[i], 'marks', P.teal);
      }
    }
    function sketchCircle(cc, fadeAfter) {
      const pts = cc.circle;
      const n = pts.length;
      let topIdx = 0;
      for (let i = 1; i < n; i++) if (pts[i].y < pts[topIdx].y) topIdx = i;
      const q = Math.floor(n / 4);
      for (let i = 0; i < 4; i++) {
        const seg = [];
        const end = i === 3 ? n : (i + 1) * q;
        for (let k = i * q; k <= end; k++) seg.push(pts[(topIdx + k) % n]);
        pencil(seg, { width: 1.5, roughness: 0.38, fadeAfter, fadeTo: 0 }, 1.3);
      }
    }
    step = 4;
    const foot = square(upright);
    // Optional reference silhouette kept off by default so students construct
    // from proportions rather than tracing over a pre-printed shadow.
    function reference(points) {
      add(
        'fill',
        { layer: 'ref', points, color: P.graphiteMid, alpha: 0.12, fadeAfter: step + 1.1, fadeTo: 0 },
        0.65,
      );
    }
    reference(foot.circle);
    const apex = proj(end(upright)),
      c = foot.center;
    pencil([apex, { x: c.x, y: c.y + 18 }], axis);
    const {depth:depthMark,front:corner}=support;
    pencil([corner, depthMark], { ...guide, width: 2.6, color: P.teal });
    dotAt(depthMark, 'marks', P.teal);
    pencil([depthMark, c], { ...guide, dash: [6, 4], color: P.teal });
    dotAt(c);
    const front = proj(point(upright.base.x, box.y1, box.z1));
    tick(front, true, 7, P.teal);
    pencil([front, foot.midpoints[2]], { ...axis, dash: null, width: 2.5 });
    for (const j of [2, 0, 3, 1]) {
      const m = foot.midpoints[j];
      pencil([c, m], { ...guide, dash: [4, 4] }, 0.65);
      dotAt(m);
      pencil(
        [foot.sqCorners[j], foot.sqCorners[(j + 1) % 4]],
        { ...guide, fadeAfter: 6.45, overshoot: 3 },
        0.95,
      );
    }
    step = 5;
    cut(foot);
    step = 6;
    sketchCircle(foot, 7.25);
    step = 7;
    draw([end(upright), upright.base], axis);
    dotAt(proj(end(upright)));
    const coneSides = sides(upright, eye);
    // A high view can put the horizontal cylinder in front of the base arc too.
    const uprightPaths = [...coneSides, ring(upright)];
    for (const path of uprightPaths) ink(path, foundation, pierce ? { fadeAfter: 17.35, fadeTo: 0 } : {});
    step = 8;
    for (const top of [false, true]) reference(ring(column, top).map(proj));
    // A horizontal circle projects to a conic. Its paper-space bounding
    // rectangle is distinct from the perspective square used for the cone.
    for (const [foot, head] of rails) {
      tick(head, false, 9);
      pencil(
        [
          { x: head.x, y: head.y - 16 },
          { x: foot.x, y: foot.y + 16 },
        ],
        { ...guide, width: 1.6, fadeAfter: 12, fadeTo: 0 },
        1.6,
      );
      dotAt(head);
      dotAt(foot);
    }
    step = 9;
    const measured = [];
    for (const top of [true, false]) {
      // Side contacts come from tangent generators. Vertical extremes have
      // minimum/maximum camera depth, with the order reversed below eye level.
      const contacts = columnSides.map(([p]) => Math.atan2(p.z - column.base.z, p.x - column.base.x));
      contacts.push(Math.PI / 2 + cam.yaw, cam.yaw - Math.PI / 2);
      const angles = contacts.map((t) => (t + 2 * Math.PI) % (2 * Math.PI)).sort((a, b) => a - b);
      const at = (t) => proj(rim(column, t, top));
      const points = angles.map(at);
      const [left, right, low, high] = limits(points);
      const shape = measuredEllipse(left, right, high, low);
      measured.push({ ...shape, points });
      const style = { ...guide, fadeAfter: 12, fadeTo: 0, roughness: 0.12, alpha: 0.55 };
      if (!shape.circle) {
        pencil(shape.rect.slice(0, 2), style);
        continue;
      }
      reference(ring(column, top).map(proj));
      for (const p of [high, low]) tick(p, true, 8);
      for (let i = 0; i < 4; i++) pencil([shape.rect[i], shape.rect[(i + 1) % 4]], style, 0.7);
      for (const p of points) dotAt(p);
    }
    ops.ellipses = { 10: measured[1], 11: measured[0] };
    ops.notes = [];
    const width=rails[1][0].x-rails[0][0].x;
    const percent=n=>(n*100).toFixed(1)+'%';
    const distance=Math.hypot(touch.x-low.x,touch.y-low.y);
    ops.notes[1]=[{at:1,text:'这组摆放里，底座前沿的延长线与柱底相切。红点是前切点，它和纸面最低点相距柱宽的 '+
      percent(distance/width)+'。共用桌面不等于底边在纸上等高。'}];
    const nearCorner=base.p[order[0]];
    ops.notes[2]=[{at:2,text:'最近的顶角距底座框左边 '+percent((nearCorner.x-limitsBox.minX)/limitsBox.w)+
      '，距框顶 '+percent((nearCorner.y-limitsBox.minY)/limitsBox.h)+'。先把这两段距离量出来，再用相邻两角检查远角的退向。'}];
    ops.notes[4]=[{at:4,text:'从锥尖吊垂线。选纸上较长的侧棱，从前向后量 '+percent(support.fraction)+
      ' 处点出同深点。沿顶面前沿的退向作线，交在锥心。检查底圆往前探出多少。'}];
    for (const [i, shape] of measured.reverse().entries()) {
      step = 10 + i;
      ops.notes[step] = [{ at: step, text: ellipseGuide(shape, i === 1, cam.eyeY) }];
      const { rect, center, cuts, points } = shape;
      if (!cuts) {
        pencil(rect.slice(0, 2), guide);
        continue;
      }
      for (const axis of shape.axes) pencil(axis, { ...guide, dash: [5, 4], fadeTo: 0 }, .72);
      for (const p of points) dotAt(p);
      for (let j = 0; j < 2; j++) pencil([rect[j], rect[j + 2]], { ...guide, dash: [6, 4], fadeTo: 0 });
      dotAt(center, 'marks', P.graphiteMid);
      const right = points.reduce((a, b) => (a.x > b.x ? a : b));
      for (const j of [1, 3, 2, 0]) {
        const { contact, ends, fraction } = cuts[j];
        if (j === 1 || j === 2) {
          const corner = j === 1 ? rect[2] : rect[1];
          pencil(
            [right, corner],
            { ...guide, color: P.red, width: 2.4, fadeAfter: step + 0.84, fadeDur: 0.16, fadeTo: 0 },
            0.6,
          );
          const ratio = Math.abs(corner.y - right.y) / (rect[2].y - rect[1].y);
          const names = j === 1 ? '右上、左下' : '右下、左上';
          const edge = j === 1 ? '底边' : '顶边';
          label(
            paper.width / 2,
            j === 1 ? 973 : 1004,
            names +
              ' · 右切点距' +
              edge +
              '占框高 ' +
              (ratio * 100).toFixed(1) +
              '% → 取半对角线的 ' +
              (fraction * 100).toFixed(1) +
              '%',
          );
        }
        pencil([center, contact], { ...guide, color: P.teal, width: 1.7, fadeTo: 0 }, 0.65);
        dotAt(contact, 'marks', P.teal);
        pencil(ends, { ...guide, color: P.red, width: 1.65, fadeTo: 0 }, 0.8);
      }
      sketchCircle(shape, 12.2);
    }
    step = 12;
    for (const path of sides(column, eye)) ink(path);
    ink(ring(column));
    if (Math.abs(cam.eyeY - column.h) < 1e-7)
      pencil([rails[0][1], rails[1][1]], {
        layer: 'final',
        color: P.graphite,
        width: 1.8,
        fadeAfter: null,
      });
    else ink(ring(column, true));

    if (pierce) {
      step = 13;
      const side = square(cross),
        other = square(cross, true);
      dotAt(side.center);
      dotAt(proj(end(cross)));
      draw([cross.base, end(cross)], { ...axis, fadeAfter: 17 });
      frameCircle(side, 15);
      frameCircle(other, 15);
      step = 14;
      cut(side);
      sketchCircle(side, 17.35);
      cut(other);
      sketchCircle(other, 17.35);
      step = 15;
      const generators = sides(cross, eye);
      for (const path of generators) draw(path, { fadeAfter: 17.35, fadeTo: 0, width: 1.6 });
      step = 16;
      for (let i = 0; i < 8; i++) {
        const t = (2 * Math.PI * i) / 8;
        draw([rim(cross, t), rim(cross, t, true)], { ...guide, alpha: 0.4, fadeTo: 0 }, 0.68);
        joints(t).forEach((p) => dotAt(proj(p)));
      }
      for (const loop of loops) draw(loop, { ...axis, dash: [4, 3], fadeTo: 0 }, 2);
      step = 17;
      for (const path of [...uprightPaths, ...generators, ring(cross), ring(cross, true)]) ink(path);
      for (const loop of loops) ink(loop, solids, { width: 2.08 });
    }

    step = finishStep;
    for (const e of boxEdges.filter((e) => e.visible && e.isSilhouette))
      ink([e.a3, e.b3], solids, { width: 2.6 });
    for (const path of [ring(column), ring(upright)]) ink(path, solids, { width: 2.4 });
    // One light cast-shadow pass on the table, masked by the silhouettes.
    const masks = groups.map((g) => PE.hull(g.map(proj)));
    for (const group of [groups[0], groups[2]]) {
      const points = PE.hull(group.map((p) => proj(point(p.x + p.y * 0.1, 0, p.z + p.y * 0.025))));
      add(
        'hatch',
        { points, masks, layer: 'shade', color: P.graphite, alpha: 0.24, angle: -9, spacing: 5, width: 1 },
        0.8,
      );
    }
    for (let i = 0; i <= step; i++) {
      const batch = ops.filter((o) => o.step === i);
      // Allow the wrist to travel between marks, especially across the sheet.
      let last;
      const travel = batch.map(o => {
        if (!pierce) return 0;
        const points = o.type === 'dot' ? [o] : o.points;
        if (!points?.length) return 0;
        const distance = last ? Math.hypot(points[0].x - last.x, points[0].y - last.y) : 200;
        last = points.at(-1);
        return .12 + Math.min(.95, distance / 570);
      });
      const total = batch.reduce((n, o, j) => n + o.weight + travel[j], 0);
      let t = 0;
      for (const [j, o] of batch.entries()) {
        t += travel[j];
        o.t0 = (t / total) * 0.96;
        o.t1 = ((t + 0.94 * o.weight) / total) * 0.96;
        t += o.weight;
      }
    }
    return ops;
  }

  function lesson(pierce) {
    const finishIndex = common.length;
    const stepDefs = pierce ? classroomSteps : [...common, finish];
    return {
      id: pierce ? 'cone-cross' : 'still-life',
      columnHeight: column.base.y + column.h,
      title: pierce ? '柱锥穿插 · 实景素描' : '几何静物 · 从整体到局部',
      desc: pierce
        ? '先量比例、找切点，再画出穿插处的交线。最后分六步铺明暗，观察窗光下的投影。'
        : '左边是托住圆锥的长方体，右边是圆柱。先比较整体比例，再逐件找形。',
      isPerspective: true,
      paper,
      defaultCam: pierce ? { yawDeg: -6, eyeY: 11, dist: 23 } : { yawDeg: 23, eyeY: 8.2, dist: 20 },
      cameraLimits: pierce
        ? { minYaw: -15, yaw: 84, eye: 11, minEye: 2.5, minDist: 12, dist: 30 }
        : { eye: 11, minEye: 2.5, minDist: 12, dist: 30 },
      steps: stepDefs.map(([title, short, tip], i) => ({
        title,
        short,
        tip,
        seconds: pierce
          ? i === 2 || i === 4 || i === 13 || i === 15 || i === 17
            ? 8.5
            : i === 1 || i === 3 || i === 5 || i === 9 || i === 10
              ? 6.8
              : 5.0
          : i === 2 || i === 4 || i === 10 || i === 11
            ? 10
            : i === 1 || i === 3
              ? 6.2
              : i === finishIndex
                ? 2.6
                : undefined,
      })),
      layers: [
        ...(pierce ? [] : [['ref', '淡灰参考投影', '#9aa3aa', false]]),
        ['marks', '定位点与中轴', P.red],
        ['draft', '起稿线与割圆辅助线', P.blue],
        ['final', '可见轮廓与交线', P.graphite],
        ['shade', '明暗排线与投影', P.graphiteSoft],
      ].map(([id, label, color, defaultOn]) => ({ id, label, color, ...(defaultOn === false ? { defaultOn: false } : {}) })),
      seconds: 4.6,
      build: (params, options) => build(params, pierce, options),
    };
  }
  const study = {
    measuredEllipse,
    scene,
    joints,
    obscures,
    visibleRuns,
    box,
    upright,
    column,
    cross,
    ring,
    sides,
  };
  // Separate closures keep the section curves and visibility tests tied to
  // each model's own dimensions. The preceding lesson retains its old solids.
  if (tall) return { ...study, lesson: lesson(true) };
  const classroom = createStudy(global, true);
  global.StillLife = { ...study, classroom,
    scene: (params, pierce) => pierce ? classroom.scene(params, true) : scene(params, false) };
  global.StudioLessons = { 'still-life': lesson(false), 'cone-cross': classroom.lesson };
})(window);
