// Teaching scene. World Y is up. All construction marks and finished edges
// use the same projection, including the two loops where the cones meet.
(function (global) {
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
  const box = { x0: -1.38, x1: 1.38, y0: 0, y1: 0.88, z0: -1.24, z1: 1.24 };
  const upright = { base: point(0, box.y1, 0), axis: Y, u: X, v: Z, r: 1.08, h: 2.86, tip: 0 };
  const column = { base: point(3.12, 0, 1.65), axis: Y, u: X, v: Z, r: upright.r, h: 1.94, tip: upright.r };
  const cross = {
    base: shift(point(0, 2.22, 0), along, -2.24),
    axis: along,
    u: Y,
    v: across,
    r: 0.49,
    h: 4.04,
    tip: 0.49,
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
    const B = 2 * (p.x * d.x + p.z * d.z + R * k * d.y);
    const C = p.x * p.x + p.z * p.z - R * R;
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
    const camera = { ...params, target: { x: 0.7, z: 0.5 }, cx: 0, horizonY: 0, subjectScale: 1 };
    const unit = PE.createCamera(camera);
    const groups = [
      PE.buildBox(unit, box).verts,
      [...ring(upright), end(upright)],
      [...ring(column), ...ring(column, true)],
    ];
    if (pierce) groups.push([...ring(cross), ...ring(cross, true)]);
    const bounds = PE.screenBounds(groups.flat().map(unit.project));
    const scale = Math.min(820 / bounds.w, 470 / bounds.h);
    // Slightly high composition leaves more paper below the objects.
    const cam = PE.createCamera({
      ...camera,
      subjectScale: scale,
      cx: 560 - (scale * (bounds.minX + bounds.maxX)) / 2,
      horizonY: 311 - (scale * (bounds.minY + bounds.maxY)) / 2,
    });
    return { cam, groups, solids };
  }

  const common = [
    [
      '四点定构图',
      '左、右、下、上，宁上勿下',
      '先把所有物体看成一组。用四道短线卡住最左、最右、最低、最高处。对比上下留白，下面多留一点，给投影留地方。',
    ],
    [
      '分出各个体块',
      '比宽窄，标出高低与间距',
      '用短线分别标出底座、立锥和圆柱的边界。比较锥尖与底座两端的位置，看看圆柱顶落在立锥的哪一段。用几笔轻线连出大形，后面随时修正。',
    ],
    [
      '先找长方体顶面',
      '定近角，再找两组退线',
      '从最靠近你的顶角起笔，向左右两边轻送。两组边分别朝同侧灭点收拢。再从两端反向找交点，封住顶面。',
    ],
    [
      '落竖棱，封底座',
      '竖边平行，底边也要收',
      '先画近角的高度，再向两侧找底边。对照同方向的顶边和底边，延长后应相交在同一个灭点。背面的棱先轻轻带出。',
    ],
    [
      '给锥底套方框',
      '在顶面内留出四边',
      '先连顶面对角线找中心。底座是长方形，圆锥底要另取一个与顶面同向的透视正方形，四周留出窄边。',
    ],
    [
      '切去四个角',
      '找四个边中点，再补四点',
      '画方框对角线，再过中心向两个灭点送线，得到四个边中点。切掉四角，圆还要与四段新边相切。切点在边上，别连八边形的顶点。',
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
      '另定圆柱的位置',
      '上下两面用同一条轴',
      '从圆柱脚下的方框开始，找中心，立竖轴。沿四条竖边向上量出高度，画出同样大小的顶面方框。',
    ],
    [
      '上下两面分别割圆',
      '比较两圈的开口',
      '沿用刚才的切角法，先画底圆，再画顶圆。圆面越接近视平线，开口越扁。平视时它缩成一条线。',
    ],
    [
      '顺切点落两条竖线',
      '留近弧，检查远弧',
      '从左右轮廓的切点向下落笔。底面只留近弧。俯视能看见整个顶面，仰视时顶面后缘被挡住。',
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

  function build(params, pierce) {
    const { cam, groups, solids } = scene(params, pierce);
    const proj = cam.project,
      eye = cam.camPos,
      base = PE.buildBox(cam, box);
    const finishStep = common.length + (pierce ? extra.length : 0);
    const ops = [];
    let step = 0;
    // Allocate time per gesture, leaving a short pause before the next stroke.
    function add(type, data, weight = 1) {
      ops.push({ id: 'life-' + ops.length, step, type, weight, ...data });
    }
    function pencil(points, style = {}, weight = 1) {
      if (points.length < 2) return;
      add(
        'polyline',
        {
          points,
          layer: 'draft',
          color: P.graphiteMid,
          width: 1.24,
          alpha: 0.71,
          roughness: 0.62,
          fadeAfter: step + 1.08,
          fadeTo: 0.08,
          ...style,
        },
        weight,
      );
    }
    const draw = (ps, style, w) => pencil(ps.map(proj), style, w);
    const dotAt = (p, layer = 'marks', color = P.red) =>
      add('dot', { x: p.x, y: p.y, r: 3, layer, color, fadeAfter: step + 1.02, fadeTo: 0 }, 0.34);
    const axis = { layer: 'marks', color: P.red, dash: [8, 4], width: 1.05 };
    const guide = { layer: 'draft', color: P.blue, width: 1.04, alpha: 0.68 };
    const label = (x, y, text) =>
      add(
        'label',
        { x, y, text, layer: 'marks', align: 'center', color: P.teal, fadeAfter: step + 1, fadeTo: 0 },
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
            width: (1.88 * cam.dist) / depth,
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
    extremes.forEach((p, i) => {
      tick(p, i > 1, 19, P.graphite);
      label(p.x + [-32, 32, 0, 0][i], p.y + [0, 0, 26, -24][i], ['左', '右', '下', '上'][i]);
    });
    const bounds = PE.screenBounds(groups.flat().map(proj));
    const frame = [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.maxY },
      { x: bounds.minX, y: bounds.maxY },
    ];
    frame.forEach((p, i) => pencil([p, frame[(i + 1) % 4]], { ...guide, alpha: 0.36, fadeTo: 0 }, 1.15));
    step = 1;
    // Keep each block-in until the corresponding form is developed.
    groups.forEach((group, i) => {
      const pts = group.map(proj),
        until = [3, 7, 8, 11][i];
      const marks = limits(pts);
      for (const [j, p] of marks.entries()) {
        tick(p, j >= 2, 11, i === 1 || i === 3 ? P.teal : P.blue);
        ops[ops.length - 1].fadeAfter = until;
      }
      const s = [null, upright, column, cross][i];
      const blockStyle = { ...guide, alpha: 0.38, roughness: 1, fadeAfter: until, fadeTo: 0 };
      if (s) {
        const foot = proj(s.base),
          head = proj(end(s));
        for (const p of [foot, head]) {
          dotAt(p);
          ops[ops.length - 1].fadeAfter = until;
        }
        pencil([foot, head], { ...blockStyle, dash: [6, 5] }, 0.75);
        if (s !== column) {
          const edges = sides(s, eye);
          if (edges.length === 2) {
            const [p, q] = edges.map((e) => proj(e[0]));
            pencil(
              s === cross ? [p, proj(edges[0][1]), proj(edges[1][1]), q, p] : [p, head, q, p],
              blockStyle,
              1.6,
            );
          }
          return;
        }
      }
      const b = PE.screenBounds(pts);
      pencil(
        [
          { x: b.minX, y: b.minY },
          { x: b.maxX, y: b.minY },
          { x: b.maxX, y: b.maxY },
          { x: b.minX, y: b.maxY },
          { x: b.minX, y: b.minY },
        ],
        blockStyle,
        1.7,
      );
    });

    step = 2;
    const corners = base.p,
      fromRight = cam.yawDeg < 0,
      near = corners[fromRight ? 6 : 7],
      adjacent = fromRight ? [5, 7] : [4, 6],
      opposite = fromRight ? 4 : 5;
    if (cam.horizonY > 40 && cam.horizonY < 610) {
      pencil(
        [
          { x: 64, y: cam.horizonY },
          { x: 1056, y: cam.horizonY },
        ],
        { layer: 'draft', color: P.teal, dash: [9, 6], alpha: 0.45, fadeTo: 0 },
      );
      label(94, cam.horizonY - 15, '视平线');
    }
    // Extend the projected edges themselves, including the parallel case at zero yaw.
    for (const i of adjacent) {
      dotAt(near);
      const dx = corners[i].x - near.x,
        dy = corners[i].y - near.y;
      const t = Math.min(
        dx ? ((dx < 0 ? 52 : 1068) - near.x) / dx : Infinity,
        dy ? ((dy < 0 ? 38 : 638) - near.y) / dy : Infinity,
        2.3,
      );
      pencil([near, { x: near.x + t * dx, y: near.y + t * dy }], {
        ...guide,
        color: P.teal,
        dash: [8, 5],
        fadeTo: 0,
      });
      pencil([near, corners[i]], { overshoot: 6, fadeAfter: finishStep, fadeTo: 0.04 }, 1.6);
    }
    for (const i of adjacent)
      pencil([corners[i], corners[opposite]], { overshoot: 4, fadeAfter: finishStep, fadeTo: 0.04 });
    step = 3;
    const foundation = solids.filter((s) => s !== cross);
    const boxEdges = (
      fromRight ? [10, 9, 11, 1, 2, 8, 0, 3, 5, 6, 4, 7] : [11, 8, 10, 3, 2, 9, 0, 1, 7, 6, 4, 5]
    ).map((i) => base.edges[i]);
    for (const e of boxEdges) {
      const path = [e.a3, e.b3];
      if (!e.visible) draw(path, { ...guide, dash: [6, 5], fadeTo: 0 }, 0.55);
      else {
        // Draw through while constructing the box, then lift only the hidden stretches.
        draw(path, { width: 1.36, fadeAfter: 7, fadeTo: 0 }, 0.75);
        ink(path, solids, { width: 1.58 });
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
      const ring = cc.circle.concat(cc.circle[0]);
      for (let i = 0; i < 4; i++) {
        const n = cc.circle.length / 4;
        pencil(
          ring.slice(i * n, (i + 1) * n + 1),
          { width: 1.5, roughness: 0.38, fadeAfter, fadeTo: 0 },
          1.3,
        );
      }
    }
    step = 4;
    const foot = square(upright);
    for (const i of [4, 5]) pencil([corners[i], corners[i + 2]], guide);
    dotAt(foot.center);
    frameCircle(foot, 6.45);
    step = 5;
    cut(foot);
    step = 6;
    sketchCircle(foot, 7.25);
    step = 7;
    draw([upright.base, end(upright)], axis);
    dotAt(proj(end(upright)));
    const coneSides = sides(upright, eye);
    // A high view can put the horizontal cylinder in front of the base arc too.
    const uprightPaths = [...coneSides, ring(upright)];
    for (const path of uprightPaths) ink(path, foundation, pierce ? { fadeAfter: 15.35, fadeTo: 0 } : {});
    step = 8;
    const bottom = square(column),
      top = square(column, true);
    frameCircle(bottom, 10);
    draw([column.base, end(column)], axis);
    for (let i = 0; i < 4; i++) pencil([bottom.sqCorners[i], top.sqCorners[i]], guide, 0.5);
    frameCircle(top, 10);
    step = 9;
    for (const cc of [bottom, top]) {
      cut(cc);
      sketchCircle(cc, 10.24);
    }
    step = 10;
    for (const path of sides(column, eye)) ink(path);
    ink(ring(column));
    if (Math.abs(cam.eyeY - column.h) < 1e-7)
      pencil([top.leftTangent, top.rightTangent], {
        layer: 'final',
        color: P.graphite,
        width: 1.8,
        fadeAfter: null,
      });
    else ink(ring(column, true));

    if (pierce) {
      step = 11;
      const side = square(cross),
        other = square(cross, true);
      dotAt(side.center);
      dotAt(proj(end(cross)));
      draw([cross.base, end(cross)], { ...axis, fadeAfter: 15 });
      frameCircle(side, 13);
      frameCircle(other, 13);
      step = 12;
      cut(side);
      sketchCircle(side, 15.35);
      cut(other);
      sketchCircle(other, 15.35);
      step = 13;
      const generators = sides(cross, eye);
      for (const path of generators) draw(path, { fadeAfter: 15.35, fadeTo: 0, width: 1.6 });
      step = 14;
      for (let i = 0; i < 8; i++) {
        const t = (2 * Math.PI * i) / 8;
        draw([rim(cross, t), rim(cross, t, true)], { ...guide, alpha: 0.4, fadeTo: 0 }, 0.68);
        joints(t).forEach((p) => dotAt(proj(p)));
      }
      for (const loop of loops) draw(loop, { ...axis, dash: [4, 3], fadeTo: 0 }, 2);
      step = 15;
      for (const path of [...uprightPaths, ...generators, ring(cross), ring(cross, true)]) ink(path);
      for (const loop of loops) ink(loop, solids, { width: 2.08 });
    }

    step = finishStep;
    for (const e of boxEdges.filter((e) => e.visible && e.isSilhouette))
      ink([e.a3, e.b3], solids, { width: 2.3 });
    for (const path of [ring(column), ring(upright)]) ink(path, solids, { width: 2.05 });
    // One light cast-shadow pass on the table, masked by the silhouettes.
    const masks = groups.map((g) => PE.hull(g.map(proj)));
    for (const group of [groups[0], groups[2]]) {
      const points = PE.hull(group.map((p) => proj(point(p.x + p.y * 0.48, 0, p.z + p.y * 0.09))));
      add(
        'hatch',
        { points, masks, layer: 'shade', color: P.graphite, alpha: 0.24, angle: -9, spacing: 5, width: 1 },
        0.8,
      );
    }
    for (let i = 0; i <= step; i++) {
      const batch = ops.filter((o) => o.step === i);
      const total = batch.reduce((n, o) => n + o.weight, 0);
      let t = 0;
      for (const o of batch) {
        o.t0 = (t / total) * 0.96;
        o.t1 = ((t + 0.94 * o.weight) / total) * 0.96;
        t += o.weight;
      }
    }
    return ops;
  }

  function lesson(pierce) {
    const finishIndex = common.length + (pierce ? extra.length : 0);
    return {
      id: pierce ? 'cone-cross' : 'still-life',
      title: pierce ? '柱锥穿插 · 结构素描' : '几何静物 · 从整体到局部',
      desc: pierce
        ? '默认从高处俯视，视平线在画纸上方。第 12 步起画横穿立锥的圆柱，分别找出两侧交线。'
        : '左边是托住圆锥的长方体，右边是圆柱。先比较整体比例，再逐件找形。',
      isPerspective: true,
      defaultCam: pierce ? { yawDeg: -6, eyeY: 5.35, dist: 11.4 } : { yawDeg: 39, eyeY: 3.15, dist: 11.4 },
      cameraLimits: pierce ? { minYaw: -15, yaw: 84, eye: 6 } : null,
      steps: [...common, ...(pierce ? extra : []), finish].map(([title, short, tip], i) => ({
        title,
        short,
        tip,
        seconds:
          i === 9 || i === 12
            ? 10
            : i === 14
              ? 7
              : i === 1 || i === 3
                ? 6.2
                : i === finishIndex
                  ? 2.6
                  : undefined,
      })),
      layers: [
        ['marks', '定位点与中轴', P.red],
        ['draft', '起稿线与割圆辅助线', P.blue],
        ['final', '可见轮廓与交线', P.graphite],
        ['shade', '最后的投影', P.graphiteSoft],
      ].map(([id, label, color]) => ({ id, label, color })),
      seconds: 4.6,
      build: (params) => build(params, pierce),
    };
  }
  global.StillLife = { scene, joints, obscures, visibleRuns, box, upright, column, cross, ring, sides };
  global.StudioLessons = { 'still-life': lesson(false), 'cone-cross': lesson(true) };
})(window);
