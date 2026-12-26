// The model supplies a visibility and light map only. No pixel from this map
// is painted on the paper. Each emitted polyline is one physical pencil stroke.
// Shading follows classical academic order:
//   1) Core shadows & major shadow shapes (establish light/shadow two-value split)
//   2) Unify the entire shadow family (keep reflected light darker than halftones)
//   3) Model halftones from core toward light (establish three planes & five values)
//   4) Deepen mutual cast shadows, core accents & grounded table contact seams
window.Hatching = (() => {
  'use strict';
  const PE = PerspectiveEngine;
  const scale = 0.4;

  function build(scene, paper, step) {
    const w = Math.ceil(paper.width * scale),
      h = Math.ceil(paper.height * scale);
    const surface = new Uint8Array(w * h),
      darkness = new Float32Array(w * h);
    const { groups, cam, solids } = scene;
    const project = (p) => {
      const q = cam.project(p);
      return { x: q.x * scale, y: q.y * scale, depth: q.depth };
    };
    const cast = new Float32Array(w * h);
    const triangles = ModelView.mesh(scene, ModelView.incidence);
    ModelView.rasterize(triangles, project, true, w, h, ModelView.windowLight, (i, t, solid, shadow, form) => {
      surface[i] = 1 + solids.indexOf(solid);
      cast[i] = Math.min(shadow, (form - t) * 2.55);
      // Matte plaster value curve:
      // - Lit top planes (>0.88) stay clean paper white
      // - Front halftone (0.65..0.78) gets a gentle airy grey
      // - Shadow family (<0.55), including reflected light and backlit end-cap, stays solidly unified
      if (solid === solids[0]) {
        const d = Math.max(0, 0.90 - form);
        darkness[i] = Math.min(1, form < 0.50 ? d * 1.66 : d * 1.16);
      } else {
        const d = Math.max(0, 0.91 - form);
        darkness[i] = Math.min(1, form < 0.54 ? 0.52 + (0.54 - form) * 2.05 : d * 1.44);
      }
    });

    const bounds = groups.map((g) => PE.screenBounds(g.map(cam.project)));

    // Three-stage feathered tabletop cast shadows (broad penumbra -> main shadow -> grounded contact).
    function shadow(group, reach, tone) {
      const hull = PE.hull(group.map((p) => project(ModelView.floorPoint(p, reach))));
      const b = PE.screenBounds(hull);
      const spanX = Math.max(1, b.maxX - b.minX);
      for (let y = Math.max(0, Math.ceil(b.minY)); y <= Math.min(h - 1, b.maxY); y++) {
        const cuts = [];
        hull.forEach((a, i) => {
          const nxt = hull[(i + 1) % hull.length];
          if ((a.y > y) !== (nxt.y > y)) cuts.push(a.x + ((nxt.x - a.x) * (y - a.y)) / (nxt.y - a.y));
        });
        if (!cuts.length) continue;
        const left = Math.max(8, Math.ceil(Math.min(...cuts)));
        const right = Math.min(w - 8, Math.max(...cuts));
        for (let x = left; x <= right; x++) {
          const i = y * w + x;
          if (surface[i]) continue;
          const falloff = reach > 0.3 ? 1 - 0.44 * Math.max(0, (x - b.minX) / spanX) : 1;
          const margin = Math.min(x, w - x, h - y) / (76 * scale);
          const v = tone * falloff * Math.min(1, margin * margin);
          if (v > darkness[i]) darkness[i] = v;
        }
      }
    }
    for (const group of [groups[0], groups[2]]) {
      shadow(group, 0.78, 0.36);
      shadow(group, 0.36, 0.58);
      shadow(group, 0.12, 0.96);
    }

    let state = 721;
    const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
    const strokes = [];
    let phase = 0;

    // Enforce ergonomic unidirectional pencil pull: downward for vertical and
    // diagonal strokes, left-to-right for horizontal strokes. Never scrub back
    // and forth bottom-to-top like a zig-zag printer.
    function orientRun(a, b) {
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const flip = Math.abs(dy) >= Math.abs(dx) * 0.35 ? dy < 0 : dx < 0;
      return flip ? [b, a] : [a, b];
    }

    function emitRuns(runs, pressure, note, opts = {}) {
      if (!runs.length) return;
      const baseW = opts.width || 1.85;
      const wVar = opts.widthVar == null ? 0.62 : opts.widthVar;
      // Preserve natural scan progression (ordered across the form, top-to-bottom
      // within each hatching band) rather than randomly hopping and reversing.
      const ordered = runs.map((run) => {
        const [a, b] = orientRun(run.a, run.b);
        return { a, b, tone: run.tone, band: run.band ?? 0, order: run.order ?? 0 };
      });
      ordered.sort((u, v) => u.band - v.band || u.order - v.order);
      for (const { a, b, tone } of ordered) {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        strokes.push({
          id: 'tone-' + strokes.length,
          step, phase,
          layer: 'shade',
          type: 'polyline',
          points: [a, b],
          note,
          kind: 'hatching',
          color: SketchEngine.PALETTE.graphite,
          width: baseW + random() * wVar,
          roughness: opts.roughness || 0.62,
          doublePass: false,
          alpha: Math.min(0.94, pressure * tone * (0.84 + 0.18 * random())),
          weight: 0.08 + len / 920,
        });
      }
    }

    function pass(id, angle, spacing, threshold, pressure, note, mask = darkness, opts = {}) {
      const b = id ? bounds[id - 1] : { minX: 0, minY: 0, w: paper.width, h: paper.height };
      const cx = b.minX + b.w / 2,
        cy = b.minY + b.h / 2;
      const radius = Math.hypot(b.w, b.h) / 2 + 4;
      const runs = [];
      const minLen = opts.minLen || 8;
      const maxVal = opts.maxVal == null ? Infinity : opts.maxVal;
      const toneBreak = opts.toneBreak || (id === 0 ? 0.46 : 0.30);
      const maxReach = opts.reach || (id === 0 ? 175 : 122);
      // Normalize base pass direction to pull downward / left-to-right.
      let baseRad = (angle * Math.PI) / 180;
      if (Math.abs(Math.sin(baseRad)) >= Math.abs(Math.cos(baseRad)) * 0.35
        ? Math.sin(baseRad) < 0 : Math.cos(baseRad) < 0) {
        baseRad += Math.PI;
      }

      let lineIndex = 0;
      for (let d = -radius; d < radius; d += spacing * (0.84 + 0.32 * random())) {
        const a = baseRad + (((opts.angleJit || 1.6) * (random() - 0.5)) * Math.PI) / 180;
        const dx = Math.cos(a),
          dy = Math.sin(a);
        const point = (u) => ({ x: cx - d * dy + u * dx, y: cy + d * dx + u * dy });
        let start = null,
          sum = 0,
          count = 0;
        let segLimit = maxReach * (0.58 + 0.68 * random());
        let bandIdx = 0;
        for (let u = -radius; u <= radius + 3; u += 2) {
          const p = point(u);
          const k = Math.floor(p.y * scale) * w + Math.floor(p.x * scale);
          const inside =
            p.x > 3 &&
            p.x < paper.width - 3 &&
            p.y > 3 &&
            p.y < paper.height - 3 &&
            surface[k] === id &&
            mask[k] > threshold &&
            mask[k] <= maxVal;
          if (inside && count && Math.abs(mask[k] - sum / count) > toneBreak) {
            if (u - start > minLen) {
              runs.push({ a: point(start), b: point(u), tone: sum / count, band: bandIdx++, order: lineIndex });
            }
            start = null;
            sum = count = 0;
          }
          if (inside) {
            if (start === null) {
              start = u;
              segLimit = maxReach * (0.55 + 0.72 * random());
            }
            sum += mask[k];
            count++;
          }
          if (start === null || (inside && u - start < segLimit && u < radius)) continue;
          const end = inside ? u : u - 2;
          if (end - start > minLen) {
            const padA = (random() - 0.35) * 2.0;
            const padB = (random() - 0.35) * 2.0;
            const pA = point(start + padA),
              pB = point(end - padB);
            if (
              pA.x >= 1 &&
              pA.x <= paper.width - 1 &&
              pA.y >= 1 &&
              pA.y <= paper.height - 1 &&
              pB.x >= 1 &&
              pB.x <= paper.width - 1 &&
              pB.y >= 1 &&
              pB.y <= paper.height - 1
            ) {
              runs.push({ a: pA, b: pB, tone: sum / count, band: bandIdx++, order: lineIndex });
            }
          }
          start = null;
          sum = count = 0;
          if (inside && u < radius) {
            start = Math.max(-radius, u - (6 + random() * 10));
            sum = mask[k];
            count = 1;
            segLimit = maxReach * (0.58 + 0.68 * random());
          }
        }
        lineIndex++;
      }
      emitRuns(runs, pressure, note, opts);
    }

    // Conical fan-hatching converging toward the upright cone apex.
    function coneFanPass(threshold, pressure, note, dThetaDeg, opts = {}) {
      const cone = solids[1];
      const apex = cam.project({
        x: cone.base.x + cone.h * cone.axis.x,
        y: cone.base.y + cone.h * cone.axis.y,
        z: cone.base.z + cone.h * cone.axis.z,
      });
      const b = bounds[1];
      const maxR = Math.hypot(b.w, b.h) + 12;
      const aLeft = Math.atan2(b.maxY - apex.y, b.minX - 6 - apex.x);
      const aRight = Math.atan2(b.maxY - apex.y, b.maxX + 6 - apex.x);
      const aMin = Math.min(aLeft, aRight),
        aMax = Math.max(aLeft, aRight);
      const stepRad = (dThetaDeg * Math.PI) / 180;
      const runs = [];
      const maxReach = opts.reach || 135;

      let rayIdx = 0;
      for (let ang = aMin; ang <= aMax; ang += stepRad * (0.85 + 0.30 * random())) {
        const a = ang + (random() - 0.5) * stepRad * 0.42;
        const dx = Math.cos(a),
          dy = Math.sin(a);
        const point = (r) => ({ x: apex.x + r * dx, y: apex.y + r * dy });
        let start = null,
          sum = 0,
          count = 0,
          segLimit = maxReach * (0.58 + 0.68 * random()),
          bandIdx = 0;
        for (let r = 8; r <= maxR; r += 2) {
          const p = point(r);
          const k = Math.floor(p.y * scale) * w + Math.floor(p.x * scale);
          const inside =
            p.x > 3 &&
            p.x < paper.width - 3 &&
            p.y > 3 &&
            p.y < paper.height - 3 &&
            surface[k] === 2 &&
            darkness[k] > threshold;
          if (inside) {
            if (start === null) {
              start = r;
              segLimit = maxReach * (0.55 + 0.72 * random());
            }
            sum += darkness[k];
            count++;
          }
          if (start === null || (inside && r - start < segLimit && r < maxR)) continue;
          const end = inside ? r : r - 2;
          if (end - start > 9) runs.push({ a: point(start), b: point(end), tone: sum / count, band: bandIdx++, order: rayIdx });
          start = null;
          sum = count = 0;
          if (inside && r < maxR) {
            start = Math.max(8, r - (7 + random() * 9));
            sum = darkness[k];
            count = 1;
            segLimit = maxReach * (0.58 + 0.68 * random());
          }
        }
        rayIdx++;
      }
      emitRuns(runs, pressure, note, opts);
    }

    // =========================================================================
    // STAGE 1: 先定明暗交界线与大投影（黑白二分法，先立骨架和光影大关系！）
    // =========================================================================
    pass(
      1,
      -78,
      3.1,
      0.56,
      0.86,
      '先做黑白二分：沿底座前竖棱压出暗侧面，先确立长方体的受光与背光大关系。',
      darkness,
      { width: 2.05 },
    );
    coneFanPass(
      0.66,
      0.86,
      '先找圆锥的明暗交界线：笔触向锥尖收拢，上部转折急更实、下部渐宽柔和。',
      1.05,
      { reach: 130, width: 2.05 },
    );
    pass(
      4,
      -4,
      3.15,
      0.64,
      0.86,
      '先找横柱下沿的明暗交界线，并顺势压暗完全背光的右端圆面。',
      darkness,
      { reach: 115, width: 1.95 },
    );
    pass(
      3,
      -89,
      3.05,
      0.66,
      0.88,
      '先定立柱的明暗交界线：上部离高窗近对比最实，中下部略柔。',
      darkness,
      { reach: 155, width: 2.08 },
    );
    pass(
      0,
      -7,
      3.8,
      0.16,
      0.74,
      '顺势扫出桌面大投影，把背光暗面与投影连成一片，先立住整体黑白二分。',
      darkness,
      { reach: 185, toneBreak: 0.48, angleJit: 2.0, width: 1.85 },
    );

    // =========================================================================
    // STAGE 2: 统一铺暗部（暗面与反光统归暗部家族，反光绝不跳白！）
    // =========================================================================
    phase = 1;
    const unifyNote = '统一铺暗部：把交界线、暗面和反光先归入同一暗部层次，反光绝不能亮过灰面。';
    pass(1, -38, 3.35, 0.56, 0.78, unifyNote, darkness, { width: 1.92 });
    coneFanPass(0.49, 0.80, unifyNote, 1.25, { reach: 125, width: 1.9 });
    pass(2, -32, 4.1, 0.51, 0.64, unifyNote, darkness, { reach: 105, width: 1.72 });
    pass(4, 24, 3.6, 0.48, 0.74, unifyNote, darkness, { reach: 105, width: 1.8 });
    pass(4, -74, 3.25, 0.52, 0.78, '横柱右端圆面背离窗光，作为平面暗面要沉稳统一，不要留得过白。', darkness, {
      reach: 75,
      width: 1.78,
    });
    pass(3, -64, 3.7, 0.49, 0.72, unifyNote, darkness, { reach: 125, width: 1.85 });
    pass(3, -86, 3.85, 0.49, 0.68, unifyNote, darkness, { reach: 145, width: 1.82 });

    // =========================================================================
    // STAGE 3: 从交界线向亮面柔和过渡出灰面（立出三大面，留住干净受光亮面）
    // =========================================================================
    phase = 2;
    pass(
      1,
      -52,
      4.2,
      0.08,
      0.72,
      '再推中间灰面：底座顶面留白受光，轻排正面灰面，靠近前竖棱保持清晰亮暗反差。',
      darkness,
      { reach: 140, width: 1.75 },
    );
    pass(
      1,
      -24,
      6.0,
      0.10,
      0.34,
      '再推中间灰面：底座顶面留白受光，轻排正面灰面，靠近前竖棱保持清晰亮暗反差。',
      darkness,
      { reach: 132, width: 1.55 },
    );
    coneFanPass(
      0.08,
      0.74,
      '顺圆锥母线向受光侧轻排过渡灰面，向锥尖收拢，左侧高光区留白透气。',
      1.15,
      { reach: 135, width: 1.72 },
    );
    pass(
      4,
      3,
      3.95,
      0.09,
      0.72,
      '顺横柱轴向由交界线向上轻推灰面，顶面受光部留亮。',
      darkness,
      { reach: 125, width: 1.68 },
    );
    pass(
      3,
      -87,
      4.1,
      0.08,
      0.74,
      '顺立柱由交界线向左轻排长线过渡灰面，左侧受光面与顶面保持干净。',
      darkness,
      { reach: 160, width: 1.78 },
    );

    // =========================================================================
    // STAGE 4: 深入刻画互投影、加重交界线核心与前竖棱、卡实桌面着地接触缝
    // =========================================================================
    phase = 3;
    for (const [id, angle, note] of [
      [2, -36, '深入刻画互投影：横柱挡住左上方的窗光，投影贴着锥面转折，靠近穿插口更实。'],
      [4, 22, '观察锥身落在横柱上的投影，沿柱面弧度转过去，交界处压实。'],
      [1, -20, '压深锥底落在底座顶面上的投影，托出圆锥底部的空间体积。'],
    ]) {
      pass(id, angle, 2.35, 0.10, 0.92, note, cast, { reach: 90, width: 1.85 });
      pass(id, angle + 38, 2.75, 0.52, 0.88, note, cast, { reach: 82, width: 1.88 });
      pass(id, angle - 16, 3.15, 0.76, 0.86, note, cast, { reach: 75, width: 1.9 });
    }

    // Core-shadow & front-edge refinement (avoid outlining as a hard wire)
    phase = 4;
    const accentNote = '局部加重明暗交界线最实的一带与底座前竖棱，向两侧放轻，避免画成死硬黑条。';
    pass(1, -106, 3.6, 0.74, 0.76, accentNote, darkness, { width: 1.85 });
    coneFanPass(0.76, 0.92, accentNote, 1.0, { reach: 112, width: 1.98 });
    pass(3, -78, 3.15, 0.76, 0.88, accentNote, darkness, { reach: 125, width: 1.95 });

    // Grounded tabletop cast shadow refinement: crisp dark contact seam fading softly outward
    phase = 5;
    pass(
      0,
      -18,
      3.55,
      0.44,
      0.76,
      '整理桌面投影：遵循近黑实、远浅虚，笔触顺着水平桌面铺开。',
      darkness,
      { reach: 145, toneBreak: 0.44, angleJit: 1.9, width: 1.85 },
    );
    pass(
      0,
      -9,
      2.55,
      0.72,
      0.98,
      '最后压实底座与立柱接触桌面的底缝，往外逐渐放轻，让整组静物稳稳落地。',
      darkness,
      { reach: 105, toneBreak: 0.46, angleJit: 1.4, width: 2.1 },
    );

    return strokes;
  }
  return { build };
})();
