// Drawing from observation. Keep the projected landmarks exact, but separate
// the tentative search marks from the later, firmer contour passes.
window.Sighting = (() => {
  'use strict';
  const S = StillLife.classroom, PE = PerspectiveEngine, P = SketchEngine.PALETTE;
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const mix = (a, b, t) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  const end = s => ({
    x: s.base.x + s.h * s.axis.x, y: s.base.y + s.h * s.axis.y, z: s.base.z + s.h * s.axis.z
  });

  // Coordinates are in the projected model plane. The pencil points up at
  // zero degrees. Only the first reading changes the tip-to-thumbnail span.
  function measure(extents, time, t) {
    if (t <= 0 || t >= 1) return null;
    const [box, cone, column, tube] = extents;
    const all = PE.screenBounds(extents.flatMap(b =>
      [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }]));
    const unit = column.w;
    const step = Math.floor(time);
    const target = [all, box, box, cone, time < 4.4 ? column : tube][step];
    const smooth = x => {
      x = Math.max(0, Math.min(1, x));
      return x * x * (3 - 2 * x);
    };
    const span = step === 0 ? unit * (.54 + .46 * smooth((t - .09) / .1)) : unit;
    const lift = smooth(Math.min(t, 1 - t) / (step === 0 ? .09 : .17));
    const positions = [];
    function read(x, y, angle) { positions.push({ x, y, angle }); }
    if (step === 0) read(column.minX, column.maxY + 10, -90);
    // Step off whole units. The last placement shows the fractional remainder.
    const along = (length, place) => {
      for (let i = 0; i < Math.ceil(length / unit - 1e-6); i++) place(i * unit);
    };
    if (step === 4 && target === column) {
      // Sight each vertical tangent, then the horizontal limits.
      read(column.minX, column.minY, 0);
      read(column.maxX, column.minY, 0);
      read(column.minX, column.maxY, -90);
      read(column.minX, column.minY, -90);
    } else {
      if (step !== 3) {
        const y = step === 2 && time < 2.4 ? box.minY - 9 : target.maxY + 10;
        along(target.w, offset => read(target.minX + offset, y, -90));
      }
      if (step !== 2) {
        const x = step === 3 ? cone.minX - 10 : target.maxX + 12;
        along(target.h, offset => read(x, target.minY + offset, 0));
      }
    }
    // Give a change of axis more time than one parallel transfer.
    const turn = positions.findIndex((p, i) => i && p.angle !== positions[i - 1].angle);
    const start = .23;
    const extra = turn > 0 ? 1 : 0;
    const progress = Math.max(0, Math.min(1, (t - start) / (.82 - start)));
    let k = progress * (positions.length - 1 + extra);
    if (extra && k > turn - 1) k -= Math.min(1, (k - turn + 1) / 2);
    const a = positions[Math.floor(k)], b = positions[Math.ceil(k)];
    const u = smooth((k % 1) / .68);
    // Rotate about the locked thumb first, then transfer the reading.
    const turning = a.angle !== b.angle;
    const angle = a.angle + (b.angle - a.angle) * smooth(u / .55);
    const offset = deg => ({ x: -span * Math.sin(deg * Math.PI / 180),
      y: span * Math.cos(deg * Math.PI / 180) });
    function grip(p) {
      const d = offset(p.angle);
      return { x: p.x + d.x, y: p.y + d.y };
    }
    const thumb = mix(grip(a), grip(b), turning ? smooth((u - .42) / .58) : u);
    const d = offset(angle);
    // Wrist flexes within the grip. The forearm always reaches from the right.
    const wrist = (angle + 45) * .49;
    const sleeve = Math.atan2(1470 - thumb.y, 1730 - thumb.x) * 180 / Math.PI;
    return { x: thumb.x - d.x, y: thumb.y - d.y + (1 - lift) * 1150,
      span, angle, wrist, sleeve };
  }

  function locate(params, paper) {
    const { cam, groups, support, touch, low } = S.scene(params, true);
    const project = cam.project;
    const projected = groups.map(g => g.map(project));
    const [corners] = projected;
    const bounds = PE.screenBounds(projected.flat());
    const result = [];
    let step = 0, note;
    function orient(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const flip = Math.abs(dy) >= Math.abs(dx) * 0.35 ? dy < 0 : dx < 0;
      return flip ? [b, a] : [a, b];
    }
    function line(a, b, alpha, width = 1.25, color = P.blue, keepDir = false) {
      const length = distance(a, b);
      if (length < .3) return;
      const pts = keepDir ? [a, b] : orient(a, b);
      result.push({
        id: 'sight-' + result.length, type: 'polyline', step, note,
        layer: 'marks', color, points: pts, alpha, width,
        roughness: .88, weight: .46 + Math.min(1.15, length / 140)
      });
    }
    // Short, slightly inclined ticks, never a stamped circular symbol.
    function tick(p, horizontal, radius = 7, alpha = .5) {
      const tilt = Math.sin(result.length * 13.2) * .1;
      const x = radius * (horizontal ? 1 : tilt), y = radius * (horizontal ? tilt : 1);
      line({ x: p.x - x, y: p.y - y }, { x: p.x + x, y: p.y + y }, alpha, 1.55, P.graphiteMid);
    }
    function sight(a, b, strength = .19) {
      // The middle run is measured in the air. Leave short traces at both ends.
      const len = distance(a, b);
      if (len < 54) return line(a, b, strength);
      line(a, mix(a, b, Math.min(.36, 32 / len)), strength);
      line(mix(b, a, Math.min(.42, 44 / len)), b, strength + .04);
    }
    function axes(p, xRef, yRef) {
      const vertical = { x: p.x, y: xRef.y };
      const level = { x: yRef.x, y: p.y };
      tick(vertical, false, 5, .27);
      line(vertical, p, .17);
      tick(level, true, 5, .27);
      line(level, p, .16);
      line({ x: p.x - 3, y: p.y + 3 }, { x: p.x + 3, y: p.y - 3 }, .44, 1.6, P.graphiteMid);
    }
    function extremes(ps) {
      return [['x', 1], ['x', -1], ['y', -1], ['y', 1]].map(([key, dir]) =>
        ps.reduce((a, b) => dir * (a[key] - b[key]) < 0 ? a : b));
    }
    const [left, right, bottom, top] = extremes(projected.flat());
    const unit = PE.screenBounds(projected[2]).w;
    const units = length => (length / unit).toFixed(2);
    note = '固定坐姿，伸直手臂，闭一只眼。笔杆平行画面，笔尖对齐立柱左边，拇指边缘卡住右边。保持这段距离从左往右比，整组约宽 ' +
      units(bounds.w) + ' 个柱宽。左右各留约一拇指。';
    const tl = { x: left.x, y: top.y }, tr = { x: right.x, y: top.y };
    const bl = { x: left.x, y: bottom.y }, br = { x: right.x, y: bottom.y };
    for (const [p, x] of [[left, 2], [right, paper.width - 2]]) {
      line({ x, y: p.y }, p, .15, 1.25, P.blue, true);
      tick(p, false, 15, .54);
    }
    note = '拇指别松，转腕把笔竖过来。整组约高 ' + units(bounds.h) +
      ' 个柱宽。先落最低点，再定最高点，下面多留一点。';
    for (const p of [bottom, top]) tick(p, true, 16, .54);
    note = '先悬笔走一遍，看准终点。用肩带动手臂，横线从左往右、竖线从上往下轻轻拉出大外框。';
    for (const [a, b] of [[tl, tr], [bl, br], [tl, bl], [tr, br]]) {
      line(a, b, .32, 1.52, P.graphiteMid);
      result.at(-1).overshoot = 4;
      result.at(-1).weight = 2.5;
    }

    step = 1;
    const boxes = projected.map(ps => PE.screenBounds(ps));
    const [pedestal, coneBox, cylinder] = boxes;
    function horizontal(b, y) { line({ x: b.minX, y }, { x: b.maxX, y }, .24, 1.36); }
    function vertical(b, x) { line({ x, y: b.minY }, { x, y: b.maxY }, .24, 1.36); }
    note = '沿用刚才卡住的柱宽。底座约宽 ' + units(pedestal.w) + '、高 ' +
      units(pedestal.h) + ' 个柱宽。先找左右边，再从上往下定顶面和底脚。';
    for (const x of [pedestal.minX, pedestal.maxX]) vertical(pedestal, x);
    for (const y of [pedestal.minY, pedestal.maxY]) horizontal(pedestal, y);

    const peak = project(end(S.upright));
    note = '把锥尖与外框上沿对照，轻带两条斜线，先看尖顶偏向底座哪边。底部只定宽度，稍后再找真实切线。';
    horizontal(coneBox, coneBox.maxY);
    for (const x of [coneBox.minX, coneBox.maxX])
      line(peak, { x, y: (coneBox.maxY + project(S.upright.base).y) / 2 }, .19, 1.38);

    note = '立柱的左右边是两条竖切线。沿两侧向下比高，再用横线定上下界。检查它与底座之间的空隙或重叠。';
    for (const x of [cylinder.minX, cylinder.maxX]) vertical(cylinder, x);
    for (const y of [cylinder.minY, cylinder.maxY]) horizontal(cylinder, y);

    const gap=distance(touch,low)/unit;
    note = '从底座前沿顺势延长，这次正好擦到柱底。'+(gap<.005?'前切点与最低点重合，转动视角再比较。':
      '前切点与纸上最低点相距约柱宽的 '+Math.round(100*gap)+'%。两物同在桌上，底边在纸上仍有高低。');
    sight(corners[3],touch,.21);
    sight(corners[2],touch,.22);
    line(project(S.column.base),touch,.21);
    tick(touch,false,6);
    tick(low,true,7);
    const endA=project(S.cross.base),endB=project(end(S.cross));
    const parallel=Math.abs(endA.depth-endB.depth)<1e-7;
    note = (parallel?'横轴平行画面，两端中心等高。':Math.abs(endA.y-endB.y)<1e-7?
      '视点与横轴等高，轴线落在视平线上。':'横柱在空间中水平，纸上两端中心仍有高低。')+
      '横轴比底座横棱偏转 6°，要单独找退向。';
    line(endA,endB,.26,1.3,P.red);
    for (const upper of [false, true]) {
      const face = PE.screenBounds(S.ring(S.cross, upper).map(project));
      vertical(face, (face.minX + face.maxX) / 2);
    }

    step = 2;
    const box = PE.screenBounds(corners);
    // Use adjacency, not a depth sort. A straight-on view has ties.
    const order = cam.yaw<0 ? [6,7,5,4] : [7,6,4,5];
    const level=Math.abs(cam.eyeY-S.box.y1)<1e-7;
    const base = PE.buildBox(cam, S.box);
    const frontTopIdx = order[0];
    const farTopIdx = order[3];
    const sideTopIdxs = [order[1], order[2]];
    for (const i of [...order, ...order.map(k => k - 4)]) {
      const p = corners[i], above = corners[i + 4];
      const hidden = !base.faces.some(f => f.visible && f.idx.includes(i)) ||
        [S.upright, S.column, S.cross].some(s => S.obscures(s, groups[0][i], cam.camPos));
      const portion = Math.round(100 * (p.x - box.minX) / box.w);
      const height = Math.round(100 * (box.maxY - p.y) / box.h);
      note = (above ? '底面' : '顶面') + ['左后', '右后', '右前', '左前'][i % 4] + '角：' +
        (above
          ? (cam.vpR.parallel?'沿对应顶角向下吊垂线。前后横棱平行画面，进深棱朝同一灭点收。':
              '由对应顶角垂直下落。底棱和对应顶棱共用灭点，再比较它们各自离视平线的距离。')
          : i === frontTopIdx
            ? '先定最近前顶角（横向约占底座宽度的 ' + portion + '%），再向两侧比出顶棱斜度。'
            : i === farTopIdx
              ? (level?'视点与顶面等高，顶棱重合。横向量到框宽的 '+portion+'%，再从对应底角向上复核。':
                  '从相邻两角沿各自的退向延长，交出远角。')
              : '顺前顶角向侧边拉出透视斜度，横向约在 ' + portion + '% 处落点。') +
        (hidden ? '被挡住的背角按透视推算，轻点标记。' :
          '从框底向上量约 '+height+'%。');
      if (above) {
        // Drop vertical plumb line straight DOWN from top corner to bottom corner!
        line(above, p, .19, 1.15, P.blue);
        const neighbor = corners[i ^ 1];
        line(p, mix(p, neighbor, .22), .22, 1.2, P.teal);
        tick(p, true, 5, .44);
      } else if (i === frontTopIdx) {
        // Anchor the nearest top corner with a short plumb & height tick.
        line({ x: p.x, y: Math.max(2, box.minY - 18) }, p, .18, 1.15, P.blue);
        tick(p, true, 6, .48);
      } else if (i===farTopIdx && level) {
        line(corners[i-4],p,.2,1.15,P.blue);
        tick(p,false,5,.44);
      } else if (i === farTopIdx) {
        // Intersect two receding perspective rays from the adjacent top corners.
        for (const sIdx of sideTopIdxs) sight(corners[sIdx], p, .20);
        tick(p, true, 5, .44);
      } else {
        // Measure the top-edge perspective slope directly from the nearest top corner.
        sight(corners[frontTopIdx], p, .22);
        tick(p, false, 5, .44);
      }
      line({ x: p.x - 3, y: p.y - 3 }, { x: p.x + 3, y: p.y + 3 }, .44, 1.55, P.graphiteMid);
    }

    step = 3;
    const cone = S.upright, apex = project(end(cone));
    const foot = PE.buildCuttingCircle(cam, cone.base, cone.u, cone.v, cone.r);
    note = level?'锥底平视成线，锥尖垂线与这一行相交处是锥心投影。要比较前后深度，先抬高视点。':
      '从锥尖吊垂线。在纸上较长的侧棱上，从前向后量 '+(100*support.fraction).toFixed(1)+
      '%。过这个点沿顶面横棱的退向作线，交出锥心。';
    const {depth,front}=support;
    line(apex, foot.center, .26, 1.35, P.red);
    line(front,depth,.3);
    tick(depth, true);
    line(depth, foot.center, .25);
    tick(foot.center, true);
    if (level) {
      note='锥底的切点压在同一行，先比量左右极限。此时不能从重合的对角线推断深度。';
      for (const p of [foot.leftTangent,foot.rightTangent]) tick(p,false,7);
    } else {
      note = '沿顶面两组退线，从锥心向四边比半径。检查前切点探出底座多少，再按底座的两个退向找方框角。';
      for (const [index, p] of foot.midpoints.entries()) {
        sight(foot.center, p, .22);
        const q = foot.sqCorners[index];
        const tangent = mix(p, q, .18);
        line(tangent, mix(p, tangent, -1), .42, 1.46, P.graphiteMid);
      }
      for (const [i, q] of foot.sqCorners.entries()) {
        for (const k of [i, (i + 3) % 4]) line(mix(q, foot.midpoints[k], .19), q, .26);
      }
    }

    step = 4;
    const column = S.column;
    note = '用竖直的笔杆分别贴住柱身两侧，找出上、下切点。再与底座前沿比高低。中轴只作参照，左右宽度分别量。';
    line(project(end(column)), project(column.base), .24, 1.32, P.red);
    const rails = S.sides(column, cam.camPos).map(pair => pair.map(project));
    for (const [low, high] of rails) {
      sight(high, low, .25);
      for (const p of [high, low]) tick(p, true);
    }
    for (const upper of [false, true]) {
      note = (upper ? '单独量顶圆的开口。' : '先量底圆的开口。') +
        '横放笔杆，上下平移到刚好擦着圆弧。标出最高和最低点，观察它们相对中轴的偏移。';
      if (upper && Math.abs(cam.eyeY - column.h) < 1e-7) continue;
      for (const dir of [1, -1]) {
        const p = project({ x: column.base.x - dir * column.r * Math.sin(cam.yaw),
          y: upper ? column.h : 0, z: column.base.z + dir * column.r * Math.cos(cam.yaw) });
        const [a, b] = rails.map(pair => pair[+upper]);
        line({ x: a.x, y: p.y }, { x: b.x, y: p.y }, .22);
        tick(p, true, 10, .42);
      }
    }
    for (const [i, center] of [S.cross.base, end(S.cross)].entries()) {
      note = '横柱第' + (i + 1) + '个端面。对着锥尖垂线比出中心的横向偏移和高度。沿端面方框找切点，两端的开口分别量。';
      const face = PE.buildCuttingCircle(cam, center, S.cross.u, S.cross.v, S.cross.r);
      axes(face.center, apex, apex);
      for (const j of [0, 1]) {
        line(face.midpoints[j], face.midpoints[j + 2], .26);
      }
      for (const [j, p] of face.midpoints.entries()) {
        const q = mix(p, face.sqCorners[j], .34);
        line(q, mix(p, q, -1), .34);
      }
    }
    return result;
  }

  function graphite(op, allBounds, depthRange) {
    if (op.layer === 'shade' || op.type === 'fill') return op;
    // Keep temporary contours with the construction marks, even when
    // the source lesson assigned them to the outline layer.
    const o = { ...op, fadeAfter: null, dash: null };
    if (op.layer === 'final' && op.fadeAfter != null) o.layer = 'draft';
    if (o.type === 'dot') {
      const dx = 2.7, dy = .9;
      return { ...o, type: 'polyline', width: 1.6, alpha: .41, roughness: .76,
        points: [{ x: o.x - dx, y: o.y + dy }, { x: o.x + dx, y: o.y - dy }] };
    }
    if (o.type !== 'polyline') return o;
    const permanent = o.layer === 'final' && op.fadeAfter == null;
    const structural = o.color === P.graphiteMid && !op.dash;
    if (permanent && allBounds && o.points.length >= 2) {
      // Structural drawing line-weight principle:
      // 1) True 3D depth ("近实远虚"): closer edges, front arcs, and front vertical corner read firmer;
      //    far back edges & upper receding arcs stay lighter and breathable.
      // 2) Structural accents: piercing saddle curves & table-contact base arcs stay grounded & crisp.
      let sx = 0, sy = 0, sd = 0, dCount = 0;
      for (const p of o.points) {
        sx += p.x; sy += p.y;
        if (Number.isFinite(p.depth)) { sd += p.depth; dCount++; }
      }
      const mx = sx / o.points.length;
      const my = sy / o.points.length;
      const nx = Math.max(0, Math.min(1, (mx - allBounds.minX) / Math.max(1, allBounds.w)));
      const ny = Math.max(0, Math.min(1, (my - allBounds.minY) / Math.max(1, allBounds.h)));
      const nearness =
        dCount && depthRange && depthRange.span > 1e-4
          ? 1 - Math.max(0, Math.min(1, (sd / dCount - depthRange.min) / depthRange.span))
          : 0.5;
      const isPiercingOrBase = (op.width || 1.8) >= 2.2;
      const isGround = ny > 0.77;
      // Blend true 3D closeness (55%) + light/shadow side (25%) + grounding height (20%)
      const weight = isPiercingOrBase
        ? 0.94
        : isGround
          ? Math.max(0.84, 0.72 + 0.24 * nearness)
          : Math.max(0.18, Math.min(0.92, 0.55 * nearness + 0.25 * nx + 0.20 * ny));
      const pressure = 0.62 + 0.34 * weight;
      o.alpha = Math.min(0.94, (op.alpha ?? 0.88) * pressure);
      o.width = (op.width || 1.85) * (0.72 + 0.28 * weight);
      o.roughness = 0.54 + 0.14 * (1 - weight);
      return o;
    }
    const pressure = permanent ? .82 : structural ? .46 : op.dash ? .21 : .27;
    o.alpha = (op.alpha ?? .85) * pressure;
    o.width = permanent ? o.width : Math.min(o.width || 1.3, 1.48);
    o.roughness = permanent ? .61 : .93;
    if (!permanent && o.points.length === 2) o.overshoot = 2.8;
    return o;
  }

    // Split by travelled length, so a sampled box edge behaves just like a
    // two-point line. Keep the original curve samples inside each short run.
    function gestures(op, depthRange) {
      if (op.type !== 'polyline') return [op];
      const p = op.points, lengths = [0];
      for (let i = 1; i < p.length; i++) lengths.push(lengths[i - 1] + distance(p[i - 1], p[i]));
      const length = lengths.at(-1);
      if (length < 114) return [op];
      const straight = length - distance(p[0], p.at(-1)) < .18;
      const final = op.layer === 'final';
      const frame = op.step === 0 && op.color === P.graphiteMid;
      const guide = op.layer === 'marks' && !frame;
      let seed = 7;
      for (const c of op.id) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
      const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      function point(d) {
        if (d <= 0) return p[0];
        if (d >= length) return p.at(-1);
        const i = lengths.findIndex(x => x >= d);
        const a = p[i - 1], b = p[i];
        const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
        const q = mix(a, b, t);
        if (Number.isFinite(a.depth) && Number.isFinite(b.depth)) q.depth = a.depth + (b.depth - a.depth) * t;
        return q;
      }
      const pieces = [];
      function run(start, stop, bend, pressure, kind) {
        const a = point(start), b = point(stop);
        const points = [a];
        if (straight) {
          const dir = Math.atan2(b.y - a.y, b.x - a.x);
          for (const u of [.28, .57, .81]) {
            const q = mix(a, b, u);
            const drift = bend * Math.sin(Math.PI * u) * (.8 + .4 * rand());
            points.push({ x: q.x - drift * Math.sin(dir), y: q.y + drift * Math.cos(dir) });
          }
        } else {
          for (let i = 1; i < p.length - 1; i++)
            if (lengths[i] > start && lengths[i] < stop) points.push(p[i]);
        }
        points.push(b);
        let depthScale = 1;
        if (final && !straight && depthRange && depthRange.span > 1e-4) {
          let sd = 0, dc = 0;
          for (const pt of points) if (Number.isFinite(pt.depth)) { sd += pt.depth; dc++; }
          if (dc) {
            const near = 1 - Math.max(0, Math.min(1, (sd / dc - depthRange.min) / depthRange.span));
            depthScale = 0.84 + 0.24 * near; // front arc firmer, far receding arc lighter
          }
        }
        pieces.push({ ...op, id: op.id + '-' + pieces.length, points, kind,
          weight: .45 + (stop - start) / (155 + rand() * 75),
          alpha: Math.min(0.96, op.alpha * pressure * depthScale),
          width: op.width ? op.width * (final && !straight ? 0.90 + 0.16 * (depthScale - 0.84) / 0.24 : 1) : op.width,
          roughness: final ? .54 : .83 + .28 * rand(),
          overshoot: final || !straight ? 0 : 1.5 + rand() * 3 });
      }
    // Broad arm-led searches precede selected edges. Most verification lines
    // stay light and continuous. Do not build every edge from identical dashes.
    const search = straight && !final && (frame || (!guide && length > 155 && rand() < .65));
    if (search) {
      const drift = (rand() < .5 ? -1 : 1) * Math.min(4.6, length * .014);
      run(0, length * (.58 + .34 * rand()), drift, .58, 'search');
      if (frame || length > 270) pieces[0].rehearsal = [p[0], p.at(-1)];
    }
    const reach = guide ? 330 : straight ? 160 + 85 * rand() : 115 + 80 * rand();
    const count = Math.max(1, Math.ceil(length / reach));
    let start = 0;
    for (let i = 0; i < count; i++) {
      const stop = i === count - 1 ? length : (i + .81 + .38 * rand()) * length / count;
      const bend = (rand() - .5) * (final ? 1.2 : 3.4);
      run(start, stop, bend, .76 + .24 * rand(), 'lay');
      start = stop - Math.min(22, (stop - start) * (.07 + .11 * rand()));
    }
    if (!guide && count > 1 && (frame || rand() < .44)) {
      // Lift back to the uncertain section and reinforce in the same natural pull direction.
      const stop = length * (.68 + .3 * rand());
      run(Math.max(0, stop - 66 - 65 * rand()), stop, .75, final ? .35 : .55, 'correct');
    }
    return pieces;
  }

  // Measure the path on paper, including the turn of an ellipse or seam.
  function arcLengths(points) {
    const lengths = [0];
    for (let i = 1; i < points.length; i++)
      lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
    return lengths;
  }

  function schedule(ops, steps) {
    ops.notes = [];
    ops.motionSeconds = [];
    let last;
    for (let i = 0; i < steps.length; i++) {
      const group = ops.filter(o => o.step === i);
      const notes = ops.notes[i] = [];
      const shading = group.some(o => o.kind === 'hatching');
      let elapsed = 0, current;
      for (const op of group) {
        const pts = op.points;
        const travel = last ? distance(last, pts[0]) : 160;
        const newTask = op.note && op.note !== current;
        if (newTask) {
          current = op.note;
          notes.push({ at: elapsed, text: current });
        }
        if (shading) {
          // Retain the complete tonal study's cadence and individual pressures.
          elapsed += .038 + travel / 1050;
          op.t0 = elapsed;
          elapsed += op.weight;
        } else {
          const lengths = arcLengths(pts);
          const length = lengths.at(-1);
          const curved = length - distance(pts[0], pts.at(-1)) > 1.5;
          const precise = curved || op.layer === 'final' || op.kind === 'correct';
          // Look for the next landmark, move the hand and settle at the start.
          elapsed += .18 + travel / 490 + (newTask ? .48 : 0);
          const check = op.step > 0 && op.kind !== 'correct' &&
            (curved && length > 42 || length > 125 || (newTask && length > 55));
          if (check && !op.rehearsal) op.rehearsal = pts;
          if (op.rehearsal) {
            op.hoverStart = elapsed;
            op.pathLengths = op.rehearsal === pts ? lengths : arcLengths(op.rehearsal);
            elapsed += .44 + 2 * op.pathLengths.at(-1) / (curved ? 245 : 410);
          }
          op.t0 = elapsed;
          // Short ticks remain brisk. Allow extra control around tangencies
          // and where a visible intersection turns behind a surface.
          elapsed += .2 + length / (precise ? 154 : 254) + .18 * (op.weight || 1);
        }
        op.t1 = elapsed;
        last = pts.at(-1);
      }
      const seconds = elapsed + (shading ? .85 : .5);
      if (shading) ops.shadeSeconds = seconds;
      else ops.motionSeconds[i] = seconds;
      for (const op of group) {
        if (op.rehearsal) op.hoverStart /= seconds;
        op.t0 /= seconds;
        op.t1 /= seconds;
      }
      for (const note of notes) note.at = i + note.at / seconds;
    }
    return ops;
  }

  function lesson(source) {
    const steps = source.steps.map(s => ({ ...s }));
    // In the all-points-first sequence, the first connected box is step 6.
    const staged = steps[5].title.includes('底座');
    const start = staged ? 5 : 3;
    const descriptions = [
      ['比量宽高，轻画外框', '拇指卡住柱宽，先下后上'],
      ['比较四件物体的占位', '先估间距，再核对高低'],
      ['逐个找底座八角', '顶角比宽高，底角沿竖线找'],
      ['量锥心偏移和探出量', '从锥尖吊垂线，用侧边定深度'],
      ['找立柱切点与横柱端面', '分开比量侧边、开口与轴向']
    ];
    for (let i = 0; i < start; i++) [steps[i].title, steps[i].short] = descriptions[i];
    if (staged) {
      steps[6].tip = '圆的透视藏在透视正方形里：过四个切点顺底座两组透视方向轻带方框，检验对角线交点压在锥心上，再切去四角找齐八个切点。';
      steps[7].tip = '分四段走弧，轻轻擦过八个切点（左右两端圆转不画尖）。由锥尖向底圆引光滑切线，背弧保留淡稿。';
      steps[9].short = '用四个极点定外框，再找斜切点';
      steps[9].tip = '先用外框对角线找框心。看右切点偏离框高的一半有多少，再沿半对角线取点。用短切线引导弧度，左右两端与柱身相切。';
      steps[10].short = '单独找长轴，量顶圆开口';
      steps[10].tip = '顶圆和底圆分别定位。离视平线越近，开口越窄。平视时看到一条线，视点低于柱顶时看不到顶面。';
      steps[11].short = '检查相切，分清可见近弧与背弧';
      steps[16].title = '辨清遮挡，复勾结构线';
      steps[16].tip = '轻提辅助底稿完成结构定型：立柱底圆只压实朝前的近弧，背弧藏在柱身后；用线遵循“近实远虚、转折卡点、穿插压实”，沿横柱马鞍交线转到背面就提笔。';
    }
    Object.assign(steps.at(-1), {
      title: '分三大面，叠出五大调子',
      short: '铺暗面、推灰调，再刻画互投影',
      tip: '先比较亮面和暗面，再顺形体叠出灰面与明暗交界线。保留暗部反光，沿锥面与柱面画出互投影，最后压实底脚。'
    });
    return { ...source, steps, build(params, { preview = false, tones } = {}) {
      const original = source.build(params, { structureOnly: true });
      const sceneObj = S.scene(params, true);
      const projectedAll = sceneObj.groups.flat().map(sceneObj.cam.project);
      const allBounds = PE.screenBounds(projectedAll);
      let dMin = Infinity, dMax = -Infinity;
      for (const p of projectedAll) {
        if (p.depth < dMin) dMin = p.depth;
        if (p.depth > dMax) dMax = p.depth;
      }
      const depthRange = { min: dMin, max: dMax, span: dMax - dMin };
      const ops = locate(params, source.paper).filter(o => o.step < start);
      for (const op of original) {
        if (op.step < start || op.layer === 'shade') continue;
        if (op.type === 'label') continue;
        ops.push(graphite(op, allBounds, depthRange));
      }
      const strokes = ops.flatMap(op => gestures(op, depthRange));
      // Keep the full ellipses for construction. Lift the underdrawing
      // during the contour pass, before the full tonal study.
      strokes.cleanup = { fadeAfter: steps.length - 2, fadeDur: .96, fadeTo: .09 };
      for (const stroke of strokes) {
        if (stroke.layer === 'draft' || stroke.layer === 'marks') stroke.cleanup = strokes.cleanup;
      }
      if (!preview) strokes.push(...(tones ?? Hatching.build(sceneObj, source.paper, steps.length - 1)));
      strokes.paper = source.paper;
      strokes.ellipses = original.ellipses;
      return schedule(strokes, steps);
    }};
  }
  return { lesson, measure };
})();
