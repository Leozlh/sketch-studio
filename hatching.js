// The model supplies a visibility and light map only. No pixel from this map
// is painted on the paper. Each emitted polyline is one physical pencil stroke.
window.Hatching = (() => {
  'use strict';
  const PE = PerspectiveEngine;
  const scale = .4;
  function build(scene, paper, step, brief = false) {
    const w = Math.ceil(paper.width * scale), h = Math.ceil(paper.height * scale);
    const surface = new Uint8Array(w * h), darkness = new Float32Array(w * h);
    const { groups, cam, solids } = scene;
    const project = p => {
      const q = cam.project(p);
      return { x: q.x * scale, y: q.y * scale, depth: q.depth };
    };
    const cast = new Float32Array(w * h);
    const triangles = ModelView.mesh(scene, ModelView.incidence);
    ModelView.rasterize(triangles, project, true, w, h, ModelView.windowLight, (i, t, solid, shadow, form) => {
      surface[i] = 1 + solids.indexOf(solid);
      // Keep the cast shadow separate so it can be drawn after modelling
      // the form. Less extra graphite is needed on an already dark plane.
      cast[i] = Math.min(shadow, (form - t) * 2.4);
      // Separate the narrow side plane from the broad half-tone. Keep the
      // contact band on the front from triggering the side-only passes.
      const contrast = solid === solids[0] ? (form < .5 ? 1.41 : 1.22) : 1.34;
      darkness[i] = Math.min(1, Math.max(0, (1 - form) * contrast));
    });
    const bounds = groups.map(g => PE.screenBounds(g.map(cam.project)));
    // Project two progressively tighter shadows. Do not cross a visible solid.
    function shadow(group, reach, tone) {
      const hull = PE.hull(group.map(p => project(ModelView.floorPoint(p, reach))));
      const b = PE.screenBounds(hull);
      for (let y = Math.max(0, Math.ceil(b.minY)); y <= Math.min(h - 1, b.maxY); y++) {
        const cuts = [];
        hull.forEach((a, i) => {
          const b = hull[(i + 1) % hull.length];
          if ((a.y > y) !== (b.y > y)) cuts.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
        });
        if (!cuts.length) continue;
        const right = Math.min(w - 8, Math.max(...cuts));
        for (let x = Math.max(8, Math.ceil(Math.min(...cuts))); x <= right; x++) {
          const i = y * w + x;
          const margin = Math.min(x, w - x, h - y) / (64 * scale);
          if (!surface[i]) darkness[i] = Math.max(darkness[i], tone * Math.min(1, margin));
        }
      }
    }
    for (const group of [groups[0], groups[2]]) {
      shadow(group, .72, .48);
      shadow(group, .13, .98);
    }

    let state = 721;
    const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
    const strokes = [];
    function pass(id, angle, spacing, threshold, pressure, note, mask = darkness, style = {}) {
      const b = id ? bounds[id - 1] : { minX: 0, minY: 0, w: paper.width, h: paper.height };
      const cx = b.minX + b.w / 2, cy = b.minY + b.h / 2;
      const radius = Math.hypot(b.w, b.h) / 2 + 3;
      const apex = angle === null ? cam.project(groups[1].at(-1)) : null;
      const extent = apex ? b.w * .55 : radius;
      const runs = [];
      for (let d = -extent; d < extent; d += spacing * (.85 + .3 * random())) {
        const a = (angle + .72 * (random() - .5)) * Math.PI / 180;
        const dx = Math.cos(a), dy = Math.sin(a);
        // d is a distance along the baseline for the fan, not an angle.
        const point = apex
          ? u => ({ x: apex.x + (cx + d - apex.x) * (u + radius) / b.h, y: apex.y + u + radius })
          : u => ({ x: cx - d * dy + u * dx, y: cy + d * dx + u * dy });
        let start = null, sum = 0, count = 0;
        const reach = style.reach ? style.reach * (.62 + random() * .65) : 85 + random() * 78;
        for (let u = -radius; u <= radius + 3; u += 2) {
          const p = point(u);
          const k = Math.floor(p.y * scale) * w + Math.floor(p.x * scale);
          const inside = p.x > 3 && p.x < paper.width - 3 && p.y > 3 && p.y < paper.height - 3 &&
            surface[k] === id && mask[k] > threshold;
          if (inside && count && Math.abs(mask[k] - sum / count) > (style.toneBreak ?? .21)) {
            if (u - start > 5) runs.push({ a: point(start), b: point(u), tone: sum / count });
            start = null;
            sum = count = 0;
          }
          if (inside) {
            if (start === null) start = u;
            sum += mask[k];
            count++;
          }
          if (start === null || (inside && u - start < reach && u < radius)) continue;
          const end = inside ? u : u - 2;
          if (end - start > 6) runs.push({ a: point(start + random()), b: point(end - random()), tone: sum / count });
          start = null;
          sum = count = 0;
        }
      }
      // Work nearby lines in a patch before moving to the next part of a form.
      // Lift across holes in the silhouette and the two piercing seams.
      let last = runs[0]?.a;
      while (runs.length) {
        let best = Infinity, pick = 0, reverse = false;
        for (let i = 0; i < runs.length; i++) {
          const { a, b } = runs[i];
          const da = (a.x - last.x) ** 2 + (a.y - last.y) ** 2;
          const db = (b.x - last.x) ** 2 + (b.y - last.y) ** 2;
          if (Math.min(da, db) < best) {
            best = Math.min(da, db);
            pick = i;
            reverse = db < da;
          }
        }
        const { a, b, tone } = runs.splice(pick, 1)[0];
        const points = reverse ? [b, a] : [a, b];
        last = points[1];
        strokes.push({ id: 'tone-' + strokes.length, step, layer: 'shade', type: 'polyline',
          points, note, kind: 'hatching', color: SketchEngine.PALETTE.graphite,
          width: (style.width ?? 2.05) + random() * .78, roughness: .57, doublePass: false,
          alpha: pressure * tone * (.86 + .14 * random()),
          weight: .075 + Math.hypot(b.x - a.x, b.y - a.y) / 730 });
      }
    }
    if (brief) {
      // A structural study needs a value distinction at each turn, not a
      // uniform finish. Keep one open pass per form and a few contact marks.
      const broad = { reach: 248, width: 2.25, toneBreak: .43 };
      const turn = { reach: 230, width: 2.45 };
      const contact = { reach: 94, width: 2.75 };
      pass(1, -78, 3, .57, .95, '对照底座的两条竖棱，暗侧面压深，顶面留白。', darkness, broad);
      pass(1, -44, 26, .12, .56, '正面轻带几笔，保留棱线和纸白。', darkness, broad);
      pass(2, null, 14, .32, .84, '顺锥身母线向锥尖收拢，穿插处提笔。', darkness, broad);
      pass(2, null, 10, .74, .88, '收紧明暗交界线，外侧留一点反光。', darkness, turn);
      pass(4, 3, 7, .45, .84, '沿横柱轻排背光面，认清两段可见的母线。', darkness, broad);
      pass(2, -36, 5, .16, .94, '横柱挡住窗光，影子贴着锥面转折。', cast, contact);
      pass(4, 22, 4.6, .16, .94, '锥身落在横柱上的投影随柱面转弯。', cast, contact);
      pass(1, -24, 4.5, .25, .95, '压住锥底在顶面上的投影，注意探出的部分。', cast, contact);
      pass(3, -88, 10, .37, .78, '沿立柱母线轻铺暗部，两侧留出亮面和反光。', darkness, broad);
      pass(3, -86, 5.5, .76, .92, '交界线顺柱身延伸，向两侧减轻。', darkness, turn);
      pass(0, -7, 15, .27, .73, '横向带出桌面投影，远端放轻。', darkness, broad);
      pass(0, -14, 7, .72, .94, '压实两处接触影，最后比较整组的落脚点。', darkness, contact);
      // Quick sweeps have a minimum touch-down time. Longer strokes
      // still take longer and retain their own lift before the next one.
      for (const op of strokes) {
        const [a, b] = op.points;
        op.weight = .077 + Math.hypot(b.x - a.x, b.y - a.y) / 1190;
      }
      return strokes;
    }

    const planes = [
      [1, -55, '分出底座顶面的亮、正面的灰和侧面的暗。'],
      [2, -78, '顺锥面铺灰，向锥尖收拢，保留受光面。'],
      [4, 3, '顺横柱轴向轻排，顶面留亮，往下逐渐加深。'],
      [3, -87, '顺立柱排长线，从亮面过渡到灰面。']
    ];
    for (const [id, angle, note] of planes) pass(id, angle, 3.25, .09, .94, note);
    for (const [id, angle] of planes) {
      pass(id, angle + 29, 3.15, .58, .91, '叠画背光面。反光比交界线亮，仍要比受光面的灰调子暗。');
      if (id === 1) {
        const side = '沿竖棱一侧交叉排线，压深背光侧面，保留正面的灰调。';
        pass(id, -82, 2.65, .79, .86, side);
        pass(id, -116, 3.45, .79, .61, side);
      } else {
        pass(id, angle - 8, 2.25, .72, .97, '顺着形体加深明暗交界线，向两边放轻，留出暗部的反光。');
        pass(id, angle + 14, 2.25, .81, .88, '加深交界线最暗的一带，避免描成一条硬边。');
      }
    }
    for (const [id, angle, note] of [
      [2, -36, '横柱挡住左上方的窗光，投影贴着锥面转折，靠近穿插处更实。'],
      [4, 24, '观察锥身落在横柱上的投影，沿柱面转过去。'],
      [1, -22, '压深锥底落在底座上的投影。']
    ]) {
      pass(id, angle, 1.85, .1, 1, note, cast);
      pass(id, angle + 42, 2.1, .58, .96, note, cast);
      pass(id, angle - 15, 2.6, .82, .95, note, cast);
    }
    pass(0, -7, 3, .2, .88, '横向轻排桌面投影，笔触顺着桌面走。');
    pass(0, -19, 2.5, .75, .94, '最后压实物体接触桌面的地方，往外逐渐减轻。');
    return strokes;
  }
  return { build };
})();
