// The model supplies a visibility and light map only. No pixel from this map
// is painted on the paper. Each emitted polyline is one physical pencil stroke.
window.Hatching = (() => {
  'use strict';
  const PE = PerspectiveEngine;
  const scale = .4;
  function build(scene, paper, step) {
    const w = Math.ceil(paper.width * scale), h = Math.ceil(paper.height * scale);
    const surface = new Uint8Array(w * h), darkness = new Float32Array(w * h);
    const { groups, cam, solids } = scene;
    const project = p => {
      const q = cam.project(p);
      return { x: q.x * scale, y: q.y * scale, depth: q.depth };
    };
    const triangles = ModelView.mesh(scene);
    for (const tri of triangles) for (const p of tri)
      p.t = Math.min(1, .47 + (p.t - .63) * 1.52 + .04 * Math.min(1, p.y));
    ModelView.rasterize(triangles, project, true, w, h, ModelView.windowLight, (i, t, solid) => {
      surface[i] = 1 + solids.indexOf(solid);
      darkness[i] = Math.min(1, Math.max(0, (1 - t) * 1.85));
    });
    const bounds = groups.map(g => PE.screenBounds(g.map(cam.project)));
    // Project two progressively tighter shadows. Do not cross a visible solid.
    function shadow(group, reach, tone) {
      const hull = PE.hull(group.map(p => project({
        x: p.x + reach * p.y, y: 0, z: p.z - .25 * reach * p.y
      })));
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
          if (!surface[i]) darkness[i] = Math.max(darkness[i], tone);
        }
      }
    }
    for (const group of [groups[0], groups[2]]) {
      shadow(group, .42, .48);
      shadow(group, .075, .98);
    }

    let state = 721;
    const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
    const strokes = [];
    function pass(id, angle, spacing, threshold, pressure, note) {
      const b = id ? bounds[id - 1] : { minX: 0, minY: 0, w: paper.width, h: paper.height };
      const cx = b.minX + b.w / 2, cy = b.minY + b.h / 2;
      const radius = Math.hypot(b.w, b.h) / 2 + 3;
      const runs = [];
      for (let d = -radius; d < radius; d += spacing * (.85 + .3 * random())) {
        const a = (angle + .72 * (random() - .5)) * Math.PI / 180;
        const dx = Math.cos(a), dy = Math.sin(a);
        const point = u => ({ x: cx - d * dy + u * dx, y: cy + d * dx + u * dy });
        let start = null, sum = 0, count = 0;
        const reach = 100 + random() * 88;
        for (let u = -radius; u <= radius + 3; u += 2) {
          const p = point(u);
          const k = Math.floor(p.y * scale) * w + Math.floor(p.x * scale);
          const inside = p.x > 3 && p.x < paper.width - 3 && p.y > 3 && p.y < paper.height - 3 &&
            surface[k] === id && darkness[k] > threshold;
          if (inside) {
            if (start === null) start = u;
            sum += darkness[k];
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
          width: 1.54 + random() * .66, roughness: .57, doublePass: false,
          alpha: pressure * tone * (.86 + .14 * random()),
          weight: .075 + Math.hypot(b.x - a.x, b.y - a.y) / 730 });
      }
    }
    const planes = [
      [1, -55, '先顺底座的面斜排，亮面留纸白。'],
      [2, -67, '沿锥身倾斜排线，碰到横柱就提笔。'],
      [4, -9, '顺横柱排线，到交线停笔，换到另一侧再起笔。'],
      [3, -83, '顺立柱排线，从半调子渐渐过渡到暗面。']
    ];
    for (const [id, angle, note] of planes) pass(id, angle, 4.1, .14, .68, note);
    for (const [id, angle] of planes)
      pass(id, angle + 26, 4.8, .73, .58, '换个方向叠第二层。只加深暗部，把亮面和反光留出来。');
    pass(0, -7, 4, .2, .63, '横向轻排桌面投影，笔触顺着桌面走。');
    pass(0, -19, 3.5, .75, .62, '最后压实物体接触桌面的地方，往外逐渐减轻。');
    return strokes;
  }
  return { build };
})();
