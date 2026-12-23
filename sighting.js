// Drawing from observation. Keep the projected landmarks exact, but separate
// the tentative search marks from the later, firmer contour passes.
window.Sighting = (() => {
  'use strict';
  const S = StillLife, PE = PerspectiveEngine, P = SketchEngine.PALETTE;
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const mix = (a, b, t) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  const end = s => ({
    x: s.base.x + s.h * s.axis.x, y: s.base.y + s.h * s.axis.y, z: s.base.z + s.h * s.axis.z
  });

  function locate(params, paper) {
    const { cam, groups } = S.scene(params, true);
    const project = cam.project;
    const projected = groups.map(g => g.map(project));
    const [corners] = projected;
    const bounds = PE.screenBounds(projected.flat());
    const result = [];
    let step = 0, note;
    function line(a, b, alpha, width = 1.25, color = P.blue) {
      const length = distance(a, b);
      if (length < .3) return;
      result.push({
        id: 'sight-' + result.length, type: 'polyline', step, note,
        layer: 'marks', color, points: [a, b], alpha, width,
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
      sight(vertical, p);
      tick(level, true, 5, .27);
      sight(level, p);
      tick(p, true, 4);
    }
    function extremes(ps) {
      return [['x', 1], ['x', -1], ['y', -1], ['y', 1]].map(([key, dir]) =>
        ps.reduce((a, b) => dir * (a[key] - b[key]) < 0 ? a : b));
    }
    const [left, right, bottom, top] = extremes(projected.flat());
    note = '手臂伸直，闭一只眼，用笔杆量整组最宽处。先在纸的左右各留约一拇指，再把这段宽当作量高的单位。';
    for (const [p, x] of [[left, 2], [right, paper.width - 2]]) {
      line({ x, y: p.y }, p, .16);
      tick(p, false, 15, .58);
    }
    note = '先落最低点，再向上量。此视角下，整组高度约为宽度的 ' +
      (bounds.h / bounds.w).toFixed(2) + ' 倍。检查下方留白是否比上方略多。';
    for (const p of [bottom, top]) tick(p, true, 16, .58);

    step = 1;
    for (const [i, name] of ['底座', '立锥', '右侧立柱', '横柱'].entries()) {
      const box = PE.screenBounds(projected[i]);
      note = '量' + name + '。从整组左界看过去，左右界约在总宽的 ' +
        [box.minX, box.maxX].map(x => Math.round(100 * (x - left.x) / bounds.w) + '%').join(' 和 ') +
        '。先估间距，再平移笔杆核对下沿与上沿。';
      for (const [j, p] of extremes(projected[i]).entries()) {
        if ([left, right, bottom, top].includes(p)) continue;
        tick(p, j >= 2, 9);
      }
    }

    step = 2;
    const box = PE.screenBounds(corners);
    const order = [4, 5, 6, 7].sort((a, b) => corners[a].depth - corners[b].depth);
    const base = PE.buildBox(cam, S.box);
    for (const i of [...order, ...order.map(k => k - 4)]) {
      const p = corners[i], above = corners[i + 4];
      const hidden = !base.faces.some(f => f.visible && f.idx.includes(i)) ||
        [S.upright, S.column, S.cross].some(s => S.obscures(s, groups[0][i], cam.camPos));
      const portion = Math.round(100 * (p.x - box.minX) / box.w);
      const height = Math.round(100 * (box.maxY - p.y) / box.h);
      note = (above ? '底面' : '顶面') + ['左后', '右后', '右前', '左前'][i % 4] + '角。' +
        (above ? '从对应顶角垂直往下找。' : '横向约在底座宽度的 ' + portion + '% 处。') +
        (hidden ? '这个角被挡住了，沿两组同向棱的收缩方向推算，再核对竖直对齐。' :
          '从底座最低处向上约占总高的 ' + height + '%。用笔杆比一下相邻两点间的斜度。');
      const ref = above || { y: box.minY - 18 };
      axes(p, ref, { x: box.minX - 19 });
      const neighbor = corners[i ^ 1];
      if (above || order.indexOf(i ^ 1) < order.indexOf(i))
        line(p, mix(p, neighbor, .12), .24);
    }

    step = 3;
    const cone = S.upright, apex = project(end(cone));
    const foot = PE.buildCuttingCircle(cam, cone.base, cone.u, cone.v, cone.r);
    note = '先从锥尖吊一条垂线。沿底座侧边量出锥心的前后位置，再按顶面横棱方向退过去。两线相交处才是锥心。';
    const side = { ...cone.base, x: cam.yaw < 0 ? S.box.x1 : S.box.x0 };
    const depth = project(side);
    line(apex, foot.center, .26, 1.35, P.red);
    line(project({ ...side, z: S.box.z1 }), depth, .3);
    tick(depth, true);
    line(depth, foot.center, .25);
    tick(foot.center, true);
    note = '沿顶面两组退线，从锥心向四边比半径。近半径和远半径在纸上不等长。检查前切点探出底座多少，再顺着平行于底座的方向找方框角。';
    for (const p of foot.midpoints) {
      sight(foot.center, p, .22);
      tick(p, true, 5);
    }
    for (const [i, q] of foot.sqCorners.entries()) {
      for (const k of [i, (i + 3) % 4]) line(mix(q, foot.midpoints[k], .19), q, .26);
    }

    step = 4;
    const column = S.column;
    note = '把笔杆竖直移到刚碰到立柱轮廓的位置。分别比左右两侧的上、下切点，底部再与底座前沿比高低。';
    const rails = S.sides(column, cam.camPos).map(pair => pair.map(project));
    for (const [low, high] of rails) {
      sight(high, low, .25);
      for (const p of [high, low]) tick(p, true);
    }
    for (const upper of [false, true]) {
      note = (upper ? '顶圆要重新量开口。' : '先量底圆开口。') +
        '横放笔杆，上下平移到刚好擦到圆弧。再看这两个极点各自偏向哪一边，不强行放在正中。';
      if (upper && Math.abs(cam.eyeY - column.h) < 1e-7) continue;
      for (const dir of [1, -1]) {
        const p = project({ x: column.base.x - dir * column.r * Math.sin(cam.yaw),
          y: upper ? column.h : 0, z: column.base.z + dir * column.r * Math.cos(cam.yaw) });
        const ref = rails[dir === 1 ? 0 : 1][+upper];
        sight({ x: ref.x, y: p.y }, p);
        tick(p, true);
      }
    }
    for (const [i, center] of [S.cross.base, end(S.cross)].entries()) {
      note = '横柱第' + (i + 1) + '个端面。对着锥尖垂线比横向偏移，再比它离锥尖的高度。端面看不见的部分沿轴向推算，不能照搬另一端的宽度。';
      const face = PE.buildCuttingCircle(cam, center, S.cross.u, S.cross.v, S.cross.r);
      axes(face.center, apex, apex);
      for (const p of face.midpoints) {
        line(mix(face.center, p, .65), p, .21);
        tick(p, true, 4, .33);
      }
    }
    return result;
  }

  function graphite(op) {
    if (op.layer === 'shade' || op.type === 'fill') return op;
    // Commit the pressure at touch-down. A construction line stays light even
    // when a visible edge is reinforced on top of part of it much later.
    const o = { ...op, fadeAfter: null, dash: null };
    if (o.type === 'dot') {
      const dx = 2.7, dy = .9;
      return { ...o, type: 'polyline', width: 1.6, alpha: .41, roughness: .76,
        points: [{ x: o.x - dx, y: o.y + dy }, { x: o.x + dx, y: o.y - dy }] };
    }
    if (o.type !== 'polyline') return o;
    const permanent = o.layer === 'final' && op.fadeAfter == null;
    const structural = o.color === P.graphiteMid && !op.dash;
    const pressure = permanent ? .9 : structural ? .49 : op.dash ? .22 : .28;
    o.alpha = (op.alpha ?? .85) * pressure;
    o.width = permanent ? o.width : Math.min(o.width || 1.3, 1.52);
    o.roughness = permanent ? .61 : .93;
    if (!permanent && o.points.length === 2) o.overshoot = 2.8;
    return o;
  }

  function schedule(ops, steps) {
    ops.notes = [];
    for (let i = 0; i < steps.length; i++) {
      const group = ops.filter(o => o.step === i);
      const notes = ops.notes[i] = [];
      let elapsed = 0, last, current;
      for (const op of group) {
        if (op.note && op.note !== current) {
          current = op.note;
          notes.push({ at: elapsed, text: current });
        }
        const pts = op.points;
        const travel = last && pts ? distance(last, pts[0]) : 160;
        elapsed += .12 + Math.min(1.1, travel / 480);
        op.t0 = elapsed;
        elapsed += op.weight || 1;
        op.t1 = elapsed;
        if (pts) last = pts.at(-1);
      }
      const scale = .96 / elapsed;
      for (const op of group) {
        op.t0 *= scale;
        op.t1 *= scale;
      }
      for (const note of notes) note.at = i + note.at * scale;
    }
    return ops;
  }

  function lesson(source) {
    const steps = source.steps.map(s => ({ ...s }));
    // In the all-points-first sequence, the first connected box is step 6.
    const staged = steps[5].title.includes('底座');
    const start = staged ? 5 : 3;
    const descriptions = [
      ['定整组的四界', '左、右、下、上，用宽比高'],
      ['比较四件物体的占位', '先估间距，再核对高低'],
      ['逐个找底座八角', '顶角比宽高，底角沿竖线找'],
      ['量锥心偏移和探出量', '从锥尖吊垂线，用侧边定深度'],
      ['找立柱切点与横柱端面', '分开比量侧边、开口与轴向']
    ];
    for (let i = 0; i < start; i++) [steps[i].title, steps[i].short] = descriptions[i];
    if (staged) {
      steps[6].tip = '过四个切点，按底座两组棱的方向轻带方框。对角线要交在锥心。切去四角，再找另外四个切点。';
      steps[7].tip = '分四段走弧，轻轻擦过八个切点。由锥尖向底圆引切线，背弧保留淡稿。';
      steps[9].short = '由四个极点补出四个斜切点';
      steps[9].tip = '连对角线找框心。比较侧切点在框高中的位置，沿半对角线取点，过点平行另一条对角线切角。';
      steps[11].short = '检查相切，只加强可见弧';
      steps[16].title = '辨清遮挡，复勾近边';
      steps[16].tip = '眼睛沿着横柱走一遍。被遮住的母线停在轻稿，交线转到背面就提笔，只压实前面的转折。';
      steps[17].tip = '保留起稿笔痕。顺着形体轻排暗面，交界处多叠一层，留出反光，最后压实底部接触点。';
    }
    return { ...source, steps, build(params) {
      const original = source.build(params);
      const ops = locate(params, source.paper).filter(o => o.step < start);
      ops.paper = source.paper;
      for (const op of original) {
        if (op.step < start) continue;
        if (op.type === 'label') {
          if (op.text.includes('%') && ops.length) ops.at(-1).note = op.text;
          continue;
        }
        const stroke = graphite(op);
        // A loose first pass on long straight edges, followed by the accurate
        // return stroke. Never offset a seam or a short contact segment.
        if (op.layer === 'draft' && op.type === 'polyline' && op.points.length === 2 &&
            op.color === P.graphiteMid && !op.dash && distance(...op.points) > 115) {
          const [a, b] = op.points;
          const m = mix(a, b, .54);
          const offset = Math.sin(ops.length * 1.3) * 2.6;
          ops.push({ ...stroke, id: 'trial-' + op.id, alpha: .16, width: 1.34,
            roughness: 1.05, weight: .73, points: [a, { x: m.x + offset, y: m.y - offset }, b] });
          stroke.points = [b, a];
        }
        ops.push(stroke);
      }
      return schedule(ops, steps);
    }};
  }
  return { lesson };
})();
