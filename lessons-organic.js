/**
 * Type 1 Lessons: Simplifying everyday organic forms into basic shapes
 * 1) 青椒 (Bell Pepper)
 * 2) 人脸 (Human Face - Loomis 3/4 construction)
 */
(function (global) {
  'use strict';

  const P = global.SketchEngine.PALETTE;

  // Reuse the lesson's actual landmarks for the two small comparison sketches.
  function compareShapes(ops) {
    const face = ops[0].id.startsWith('fc-');
    for (const op of ops) {
      if (op.layer !== 'shade') continue;
      op.t0 = 0.78 + 0.21 * op.t0;
      op.t1 = 0.78 + 0.21 * op.t1;
      op.alpha = 0.72;
    }
    for (const [i, center] of [196, 924].entries()) {
      const k = 0.64;
      const X = (x) => center + (x - 560) * k,
        Y = (y) => 324 + (y - 330) * k;
      const parts = ops.filter((o) =>
        i === 0
          ? o.layer === 'shapes'
          : o.layer === 'cuts' ||
            (face && ['fc-jaw-wedge', 'fc-sphere', 'fc-ear-round-0', 'fc-ear-round-1'].includes(o.id)),
      );
      parts.forEach((op, j) => {
        const mini = {
          ...op,
          step: 5,
          layer: 'compare',
          id: 'mini-' + i + '-' + op.id,
          width: 1.42,
          alpha: 0.9,
          fadeAfter: null,
          t0: 0.38 * (i + j / parts.length),
          t1: 0.38 * (i + (j + 1) / parts.length),
        };
        if (op.type === 'ellipse')
          Object.assign(mini, { cx: X(op.cx), cy: Y(op.cy), rx: k * op.rx, ry: k * op.ry });
        else if (op.type === 'line')
          Object.assign(mini, { x1: X(op.x1), y1: Y(op.y1), x2: X(op.x2), y2: Y(op.y2) });
        else mini.points = op.points.map((p) => ({ x: X(p.x), y: Y(p.y) }));
        ops.push(mini);
      });
      ops.push({
        id: 'caption-' + i,
        step: 5,
        t0: i * 0.38,
        t1: i * 0.38 + 0.15,
        layer: 'compare',
        type: 'label',
        x: center,
        y: 510,
        align: 'center',
        color: i ? P.red : P.blue,
        text: face
          ? ['大小圆 · 定头颅与耳朵', '梯形和三角形 · 找五官'][i]
          : ['大小圆 · 组合果瓣', '直线切角 · 找转折'][i],
      });
    }
    return ops;
  }

  // ===========================================================================
  // Lesson 1A: 青椒 (Bell Pepper)
  // ===========================================================================
  function buildPepperOps() {
    const ops = [];
    const push = (op) => ops.push(op);

    // Subtle reference contour (faded silhouette of the pepper)
    const pepperOutline = [
      { x: 540, y: 205 }, // stem saddle center
      { x: 472, y: 185 }, // left lobe shoulder
      { x: 406, y: 215 }, // left upper flank
      { x: 392, y: 312 }, // left mid
      { x: 416, y: 446 }, // left lower
      { x: 454, y: 525 }, // left bottom curve
      { x: 498, y: 506 }, // left-mid valley
      { x: 556, y: 538 }, // center bottom lobe
      { x: 616, y: 512 }, // right-mid valley
      { x: 660, y: 522 }, // right bottom
      { x: 698, y: 448 }, // right lower
      { x: 722, y: 312 }, // right mid
      { x: 702, y: 212 }, // right upper shoulder
      { x: 632, y: 186 }, // right top
      { x: 580, y: 204 }, // back toward stem
    ];

    const stemOutline = [
      { x: 520, y: 218 },
      { x: 542, y: 229 },
      { x: 572, y: 224 },
      { x: 590, y: 208 },
      { x: 584, y: 170 },
      { x: 604, y: 122 },
      { x: 592, y: 108 },
      { x: 562, y: 112 },
      { x: 548, y: 158 },
      { x: 526, y: 194 },
    ];

    // Step 0: Reference silhouette & frame axis
    push({
      id: 'pep-ref-fill',
      step: 0,
      t0: 0.0,
      t1: 0.55,
      layer: 'ref',
      type: 'fill',
      curve: true,
      points: pepperOutline,
      tension: 0.24,
      color: 'rgba(130, 142, 134, 0.14)',
      fadeAfter: 4.1,
      fadeTo: 0.04,
    });
    push({
      id: 'pep-ref-stem',
      step: 0,
      t0: 0.3,
      t1: 0.65,
      layer: 'ref',
      type: 'fill',
      curve: true,
      points: stemOutline,
      tension: 0.2,
      color: 'rgba(110, 128, 114, 0.16)',
      fadeAfter: 4.1,
      fadeTo: 0.03,
    });
    push({
      id: 'pep-ref-label',
      step: 0,
      t0: 0.45,
      t1: 0.85,
      layer: 'guide',
      type: 'label',
      x: 556,
      y: 578,
      align: 'center',
      color: P.graphiteSoft,
      text: '先眯眼看整体：忽略高光与小凹凸，只记“外轮廓与倾斜重心”',
      fadeAfter: 0.95,
      fadeTo: 0,
    });
    // Tilted central axis line
    push({
      id: 'pep-axis',
      step: 0,
      t0: 0.35,
      t1: 0.95,
      layer: 'axis',
      type: 'line',
      x1: 562,
      y1: 92,
      x2: 550,
      y2: 556,
      color: P.red,
      width: 1.25,
      dash: [7, 5],
      alpha: 0.72,
      fadeAfter: 4.0,
      fadeTo: 0.16,
    });

    // Step 1: Outer bounding box & proportion ticks
    push({
      id: 'pep-bbox',
      step: 1,
      t0: 0.0,
      t1: 0.45,
      layer: 'guide',
      type: 'rect',
      x: 386,
      y: 108,
      w: 342,
      h: 434,
      color: P.blue,
      width: 1.35,
      alpha: 0.78,
      fadeAfter: 3.9,
      fadeTo: 0.14,
    });
    // Shoulder horizontal divider (separates stem from main body)
    push({
      id: 'pep-div-stem',
      step: 1,
      t0: 0.32,
      t1: 0.62,
      layer: 'guide',
      type: 'line',
      x1: 368,
      y1: 188,
      x2: 746,
      y2: 188,
      color: P.blue,
      width: 1.15,
      dash: [5, 5],
      alpha: 0.68,
      fadeAfter: 3.9,
      fadeTo: 0.12,
    });
    // Midline of main body
    push({
      id: 'pep-div-mid',
      step: 1,
      t0: 0.48,
      t1: 0.74,
      layer: 'guide',
      type: 'line',
      x1: 374,
      y1: 362,
      x2: 742,
      y2: 362,
      color: P.blue,
      width: 1.0,
      dash: [4, 5],
      alpha: 0.56,
      fadeAfter: 3.9,
      fadeTo: 0.1,
    });
    // Height/width labels
    push({
      id: 'pep-dim-h',
      step: 1,
      t0: 0.55,
      t1: 0.9,
      layer: 'guide',
      type: 'label',
      x: 356,
      y: 364,
      align: 'right',
      color: P.blue,
      text: '果体 ≈ 4/5',
      fadeAfter: 2.0,
      fadeTo: 0,
    });
    push({
      id: 'pep-dim-s',
      step: 1,
      t0: 0.6,
      t1: 0.92,
      layer: 'guide',
      type: 'label',
      x: 356,
      y: 148,
      align: 'right',
      color: P.blue,
      text: '果柄 ≈ 1/5',
      fadeAfter: 2.0,
      fadeTo: 0,
    });
    push({
      id: 'pep-dim-w',
      step: 1,
      t0: 0.65,
      t1: 0.95,
      layer: 'guide',
      type: 'label',
      x: 557,
      y: 88,
      align: 'center',
      color: P.blue,
      text: '宽高比 ≈ 4 : 5（含果柄）',
      fadeAfter: 2.0,
      fadeTo: 0,
    });

    // One large shoulder circle and one smaller foot per lobe.
    const lobes = [
      [470, 264, 79, 469, 459, 61],
      [642, 262, 78, 638, 459, 60],
      [554, 294, 82, 555, 468, 69],
    ];
    lobes.forEach(([x, y, r, bx, by, br], i) => {
      const color = i === 2 ? P.teal : P.blue;
      const start = i * 0.26;
      const style = {
        step: 2,
        layer: 'shapes',
        color,
        width: 1.55,
        alpha: 0.84,
        fadeAfter: 3.8,
        fadeTo: 0.11,
      };
      for (const [cx, cy, radius, offset] of [
        [x, y, r, 0],
        [bx, by, br, 0.09],
      ]) {
        push({
          ...style,
          id: 'pep-round-' + i + '-' + offset,
          type: 'ellipse',
          cx,
          cy,
          rx: radius,
          ry: radius,
          t0: start + offset,
          t1: start + offset + 0.088,
        });
      }
      for (const side of [-1, 1]) {
        const t = start + (side < 0 ? 0.18 : 0.22);
        push({
          ...style,
          id: 'pep-join-' + i + '-' + side,
          type: 'line',
          x1: x + side * r,
          y1: y,
          x2: bx + side * br,
          y2: by,
          t0: t,
          t1: t + 0.039,
          alpha: 0.58,
        });
      }
    });
    push({
      id: 'pep-top-cup',
      step: 2,
      t0: 0.78,
      t1: 0.86,
      layer: 'shapes',
      type: 'ellipse',
      cx: 556,
      cy: 210,
      rx: 22,
      ry: 22,
      color: P.red,
      width: 1.35,
      fadeAfter: 4,
      fadeTo: 0.1,
    });
    // Tilted short cylinder / trapezoid for the stem
    push({
      id: 'pep-stem-cyl',
      step: 2,
      t0: 0.86,
      t1: 0.96,
      layer: 'shapes',
      type: 'polyline',
      closed: true,
      points: [
        { x: 540, y: 208 },
        { x: 564, y: 112 },
        { x: 598, y: 120 },
        { x: 576, y: 208 },
      ],
      color: P.teal,
      width: 1.45,
      alpha: 0.85,
      fadeAfter: 4.1,
      fadeTo: 0.16,
    });
    push({
      id: 'pep-shapes-lbl',
      step: 2,
      t0: 0.68,
      t1: 0.98,
      layer: 'guide',
      type: 'label',
      x: 752,
      y: 266,
      color: P.teal,
      text: '上大下小，两圆接成一瓣',
      fadeAfter: 3.1,
      fadeTo: 0,
    });
    push({
      id: 'pep-stem-lbl',
      step: 2,
      t0: 0.78,
      t1: 1.0,
      layer: 'guide',
      type: 'label',
      x: 626,
      y: 122,
      color: P.teal,
      text: '小圆接斜梯形，画出果柄',
      fadeAfter: 3.1,
      fadeTo: 0,
    });

    // Step 3: Straight tangent cuts (切线修形 — turn rounded ovals into crisp planes)
    const cutPoly = [
      { x: 530, y: 206 },
      { x: 472, y: 184 },
      { x: 408, y: 212 },
      { x: 390, y: 312 },
      { x: 414, y: 448 },
      { x: 454, y: 526 },
      { x: 498, y: 506 },
      { x: 556, y: 540 },
      { x: 616, y: 512 },
      { x: 660, y: 524 },
      { x: 700, y: 448 },
      { x: 724, y: 312 },
      { x: 702, y: 210 },
      { x: 632, y: 184 },
      { x: 582, y: 206 },
    ];
    push({
      id: 'pep-cut-poly',
      step: 3,
      t0: 0.0,
      t1: 0.65,
      layer: 'cuts',
      type: 'polyline',
      points: cutPoly,
      color: P.red,
      width: 1.55,
      roughness: 0.6,
      overshoot: 4,
      fadeAfter: 4.5,
      fadeTo: 0.16,
    });
    // Cross ridge crease hints between lobes
    push({
      id: 'pep-cut-crease-l',
      step: 3,
      t0: 0.55,
      t1: 0.85,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 505, y: 218 },
        { x: 486, y: 320 },
        { x: 488, y: 432 },
        { x: 498, y: 506 },
      ],
      color: P.red,
      width: 1.25,
      dash: [6, 4],
      alpha: 0.82,
      fadeAfter: 4.5,
      fadeTo: 0.14,
    });
    push({
      id: 'pep-cut-crease-r',
      step: 3,
      t0: 0.62,
      t1: 0.92,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 604, y: 218 },
        { x: 626, y: 316 },
        { x: 626, y: 432 },
        { x: 616, y: 512 },
      ],
      color: P.red,
      width: 1.25,
      dash: [6, 4],
      alpha: 0.82,
      fadeAfter: 4.5,
      fadeTo: 0.14,
    });
    push({
      id: 'pep-cut-lbl',
      step: 3,
      t0: 0.65,
      t1: 0.98,
      layer: 'guide',
      type: 'label',
      x: 752,
      y: 416,
      color: P.red,
      text: '直线切出肩部与底部转折',
      fadeAfter: 4.2,
      fadeTo: 0,
    });

    // Step 4: Clean rounded contour linework (成稿线)
    push({
      id: 'pep-final-body',
      step: 4,
      t0: 0.0,
      t1: 0.56,
      layer: 'final',
      type: 'curve',
      closed: false,
      points: pepperOutline,
      tension: 0.24,
      color: P.graphite,
      width: 2.8,
      roughness: 0.72,
    });
    push({
      id: 'pep-final-stem',
      step: 4,
      t0: 0.48,
      t1: 0.78,
      layer: 'final',
      type: 'curve',
      closed: true,
      points: stemOutline,
      tension: 0.2,
      color: P.graphite,
      width: 2.45,
      roughness: 0.68,
    });
    // A short curved lip completes the cut stem.
    push({
      id: 'pep-stem-cap',
      step: 4,
      t0: 0.68,
      t1: 0.82,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 565, y: 110 },
        { x: 572, y: 118 },
        { x: 587, y: 122 },
        { x: 598, y: 119 },
      ],
      color: P.graphite,
      width: 2.0,
    });
    // Organic inner lobe valleys
    push({
      id: 'pep-groove-l',
      step: 4,
      t0: 0.7,
      t1: 0.92,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 514, y: 214 },
        { x: 486, y: 312 },
        { x: 488, y: 422 },
        { x: 499, y: 504 },
      ],
      color: P.graphite,
      width: 1.9,
      roughness: 0.65,
    });
    push({
      id: 'pep-groove-r',
      step: 4,
      t0: 0.76,
      t1: 0.98,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 598, y: 216 },
        { x: 626, y: 314 },
        { x: 624, y: 426 },
        { x: 616, y: 510 },
      ],
      color: P.graphite,
      width: 1.9,
      roughness: 0.65,
    });
    // Top calyx rim curves
    push({
      id: 'pep-calyx-l',
      step: 4,
      t0: 0.82,
      t1: 0.98,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 468, y: 196 },
        { x: 508, y: 224 },
        { x: 544, y: 230 },
      ],
      color: P.graphiteMid,
      width: 1.45,
    });

    // Step 5: Subtle hatching shading & cast shadow (light from upper-left)
    push({
      id: 'pep-cast-shadow',
      step: 5,
      t0: 0.0,
      t1: 0.35,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 515, y: 534 },
        { x: 655, y: 518 },
        { x: 806, y: 526 },
        { x: 774, y: 562 },
        { x: 622, y: 572 },
        { x: 492, y: 562 },
      ],
      angle: -4,
      spacing: 5.5,
      color: 'rgba(38, 42, 46, 0.25)',
      width: 1.15,
    });
    // Right lobe shadow core
    push({
      id: 'pep-shade-r',
      step: 5,
      t0: 0.22,
      t1: 0.66,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 646, y: 204 },
        { x: 696, y: 248 },
        { x: 716, y: 342 },
        { x: 694, y: 454 },
        { x: 654, y: 518 },
        { x: 618, y: 506 },
        { x: 628, y: 382 },
        { x: 622, y: 248 },
      ],
      angle: -54,
      spacing: 6.5,
      color: 'rgba(38, 42, 46, 0.22)',
      width: 1.05,
    });
    // Center lobe right edge core shadow
    push({
      id: 'pep-shade-c',
      step: 5,
      t0: 0.48,
      t1: 0.85,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 590, y: 230 },
        { x: 622, y: 318 },
        { x: 620, y: 428 },
        { x: 610, y: 508 },
        { x: 562, y: 534 },
        { x: 572, y: 416 },
        { x: 574, y: 298 },
      ],
      angle: -58,
      spacing: 7.2,
      color: 'rgba(38, 42, 46, 0.16)',
      width: 0.98,
    });
    // Subtle left-valley shadow
    push({
      id: 'pep-shade-groove',
      step: 5,
      t0: 0.66,
      t1: 0.96,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 486, y: 222 },
        { x: 514, y: 226 },
        { x: 502, y: 368 },
        { x: 502, y: 498 },
        { x: 482, y: 486 },
        { x: 472, y: 342 },
      ],
      angle: -64,
      spacing: 6.5,
      color: 'rgba(38, 42, 46, 0.18)',
      width: 0.95,
    });
    return compareShapes(ops);
  }

  // ===========================================================================
  // Lesson 1B: 人脸 (Loomis 3/4 view basic structure)
  // ===========================================================================
  function buildFaceOps() {
    const ops = [];
    const push = (op) => ops.push(op);

    // Core Loomis sphere positioned slightly above center
    const cx = 560;
    const cy = 285;
    const R = 148;

    // Slight ghost silhouette reference
    const faceOutline = [
      { x: 525, y: 140 }, // crown
      { x: 468, y: 185 }, // left brow temple
      { x: 460, y: 248 }, // forehead left
      { x: 466, y: 292 }, // brow bone left
      { x: 454, y: 330 }, // left cheekbone
      { x: 466, y: 376 }, // cheek taper
      { x: 474, y: 432 }, // jaw left edge
      { x: 492, y: 492 }, // chin left
      { x: 518, y: 514 }, // chin tip
      { x: 556, y: 506 }, // chin right
      { x: 618, y: 446 }, // right jawline rising
      { x: 656, y: 382 }, // right jaw angle
      { x: 682, y: 330 }, // ear bottom
      { x: 694, y: 282 }, // ear top
      { x: 702, y: 236 }, // back skull
      { x: 670, y: 174 }, // upper back skull
      { x: 604, y: 138 }, // crown back
    ];

    // Step 0: Cranial sphere + side-plane cut ellipse
    push({
      id: 'fc-ref-sil',
      step: 0,
      t0: 0.0,
      t1: 0.35,
      layer: 'ref',
      type: 'fill',
      curve: true,
      points: faceOutline,
      tension: 0.25,
      color: 'rgba(138, 134, 128, 0.11)',
      fadeAfter: 4.1,
      fadeTo: 0.03,
    });
    push({
      id: 'fc-sphere',
      step: 0,
      t0: 0.08,
      t1: 0.56,
      layer: 'shapes',
      type: 'ellipse',
      cx,
      cy,
      rx: R,
      ry: R,
      color: P.blue,
      width: 1.8,
      roughness: 0.7,
      fadeAfter: 4.1,
      fadeTo: 0.18,
    });
    // Circular landmark for the temple, not the projected disk
    push({
      id: 'fc-side-plane',
      step: 0,
      t0: 0.52,
      t1: 0.88,
      layer: 'shapes',
      type: 'ellipse',
      cx: 652,
      cy: 292,
      rx: 55,
      ry: 55,
      rot: -0.06,
      color: P.blue,
      width: 1.5,
      alpha: 0.85,
      fadeAfter: 4.1,
      fadeTo: 0.16,
    });
    push({
      id: 'fc-lbl-sphere',
      step: 0,
      t0: 0.62,
      t1: 0.96,
      layer: 'guide',
      type: 'label',
      x: 742,
      y: 236,
      color: P.blue,
      text: '大圆定头，小圆找太阳穴',
      fadeAfter: 2.0,
      fadeTo: 0,
    });

    // Step 1: Centerline & 三庭 proportion lines (hairline, brow, nose base, chin)
    // Vertical centerline on turned face
    push({
      id: 'fc-mid-curve',
      step: 1,
      t0: 0.0,
      t1: 0.34,
      layer: 'axis',
      type: 'curve',
      points: [
        { x: 540, y: 138 },
        { x: 492, y: 204 },
        { x: 486, y: 290 },
        { x: 498, y: 398 },
        { x: 516, y: 514 },
      ],
      color: P.red,
      width: 1.55,
      fadeAfter: 4.1,
      fadeTo: 0.18,
    });
    // Side-plane cross axes
    push({
      id: 'fc-side-v',
      step: 1,
      t0: 0.28,
      t1: 0.5,
      layer: 'axis',
      type: 'line',
      x1: 658,
      y1: 192,
      x2: 646,
      y2: 394,
      color: P.red,
      width: 1.15,
      dash: [5, 4],
      alpha: 0.72,
      fadeAfter: 4.1,
      fadeTo: 0.14,
    });
    // Brow line (wraps around front sphere)
    push({
      id: 'fc-brow-line',
      step: 1,
      t0: 0.38,
      t1: 0.62,
      layer: 'axis',
      type: 'curve',
      points: [
        { x: 452, y: 292 },
        { x: 492, y: 298 },
        { x: 572, y: 296 },
        { x: 652, y: 292 },
      ],
      color: P.red,
      width: 1.4,
      fadeAfter: 4.1,
      fadeTo: 0.16,
    });
    // Three-thirds horizontal guide lines (三庭: 发际 / 眉弓 / 鼻底 / 下巴)
    const thirds = [
      { id: 'hair', y: 202, lbl: '发际线', t0: 0.56 },
      { id: 'brow', y: 294, lbl: '眉弓线', t0: 0.64 },
      { id: 'nose', y: 402, lbl: '鼻底线', t0: 0.72 },
      { id: 'chin', y: 512, lbl: '下巴底', t0: 0.8 },
    ];
    for (const th of thirds) {
      push({
        id: `fc-third-${th.id}`,
        step: 1,
        t0: th.t0,
        t1: th.t0 + 0.18,
        layer: 'guide',
        type: 'line',
        x1: 356,
        y1: th.y,
        x2: th.id === 'brow' ? 726 : 670,
        y2: th.y,
        color: P.teal,
        width: 1.05,
        dash: [5, 5],
        alpha: 0.68,
        fadeAfter: 4.0,
        fadeTo: 0.12,
      });
      push({
        id: `fc-third-lbl-${th.id}`,
        step: 1,
        t0: th.t0 + 0.06,
        t1: th.t0 + 0.2,
        layer: 'guide',
        type: 'label',
        x: 344,
        y: th.y,
        align: 'right',
        color: P.teal,
        text: th.lbl,
        fadeAfter: 3.1,
        fadeTo: 0,
      });
    }
    // Equal-thirds vertical bracket
    push({
      id: 'fc-bracket',
      step: 1,
      t0: 0.78,
      t1: 0.96,
      layer: 'guide',
      type: 'polyline',
      points: [
        { x: 378, y: 202 },
        { x: 368, y: 202 },
        { x: 368, y: 512 },
        { x: 378, y: 512 },
      ],
      color: P.teal,
      width: 1.05,
      alpha: 0.65,
      fadeAfter: 3.1,
      fadeTo: 0,
    });
    push({
      id: 'fc-santing',
      step: 1,
      t0: 0.84,
      t1: 1.0,
      layer: 'guide',
      type: 'label',
      x: 356,
      y: 352,
      align: 'right',
      color: P.teal,
      text: '本例上庭略短',
      fadeAfter: 3.1,
      fadeTo: 0,
    });

    // Step 2: Jaw wedge (下颌楔形) + ear placement
    push({
      id: 'fc-jaw-wedge',
      step: 2,
      t0: 0.0,
      t1: 0.52,
      layer: 'shapes',
      type: 'polyline',
      points: [
        { x: 460, y: 294 },
        { x: 454, y: 340 },
        { x: 472, y: 438 },
        { x: 492, y: 498 },
        { x: 516, y: 514 },
        { x: 556, y: 506 },
        { x: 616, y: 446 },
        { x: 650, y: 390 },
        { x: 654, y: 334 },
      ],
      color: P.blue,
      width: 1.65,
      fadeAfter: 4.1,
      fadeTo: 0.18,
    });
    // Corner jaw plane guide from brow edge down to chin corner
    push({
      id: 'fc-cheek-plane',
      step: 2,
      t0: 0.36,
      t1: 0.64,
      layer: 'shapes',
      type: 'line',
      x1: 598,
      y1: 296,
      x2: 556,
      y2: 506,
      color: P.blue,
      width: 1.2,
      dash: [4, 4],
      alpha: 0.72,
      fadeAfter: 4.1,
      fadeTo: 0.12,
    });
    for (const [i, cx, cy, r] of [
      [0, 670, 324, 22],
      [1, 663, 365, 17],
    ]) {
      push({
        id: 'fc-ear-round-' + i,
        step: 2,
        t0: 0.56 + i * 0.13,
        t1: 0.69 + i * 0.13,
        layer: 'shapes',
        type: 'ellipse',
        cx,
        cy,
        rx: r,
        ry: r,
        color: P.teal,
        width: 1.5,
        fadeAfter: 4.1,
        fadeTo: 0.1,
      });
    }
    // Simple neck cylinder
    push({
      id: 'fc-neck-l',
      step: 2,
      t0: 0.72,
      t1: 0.94,
      layer: 'shapes',
      type: 'line',
      x1: 526,
      y1: 512,
      x2: 516,
      y2: 586,
      color: P.blue,
      width: 1.4,
      fadeAfter: 4.3,
      fadeTo: 0.25,
    });
    push({
      id: 'fc-neck-r',
      step: 2,
      t0: 0.78,
      t1: 0.98,
      layer: 'shapes',
      type: 'line',
      x1: 650,
      y1: 392,
      x2: 682,
      y2: 586,
      color: P.blue,
      width: 1.4,
      fadeAfter: 4.3,
      fadeTo: 0.25,
    });
    push({
      id: 'fc-lbl-jaw',
      step: 2,
      t0: 0.65,
      t1: 0.98,
      layer: 'guide',
      type: 'label',
      x: 722,
      y: 342,
      color: P.teal,
      text: '耳朵落在眉弓—鼻底之间',
      fadeAfter: 3.1,
      fadeTo: 0,
    });

    // Step 3: Geometric feature blocks (眼窝梯形、鼻楔、口轮匝肌圆柱)
    // Eye socket keystone boxes
    push({
      id: 'fc-socket-l',
      step: 3,
      t0: 0.0,
      t1: 0.24,
      layer: 'cuts',
      type: 'polyline',
      closed: true,
      points: [
        { x: 462, y: 294 },
        { x: 492, y: 298 },
        { x: 486, y: 332 },
        { x: 458, y: 326 },
      ],
      color: P.red,
      width: 1.25,
      alpha: 0.8,
      fadeAfter: 4.3,
      fadeTo: 0.14,
    });
    push({
      id: 'fc-socket-r',
      step: 3,
      t0: 0.14,
      t1: 0.38,
      layer: 'cuts',
      type: 'polyline',
      closed: true,
      points: [
        { x: 508, y: 298 },
        { x: 572, y: 296 },
        { x: 564, y: 332 },
        { x: 508, y: 332 },
      ],
      color: P.red,
      width: 1.25,
      alpha: 0.8,
      fadeAfter: 4.3,
      fadeTo: 0.14,
    });
    // Nose wedge prism (bridge + underside triangle)
    push({
      id: 'fc-nose-wedge',
      step: 3,
      t0: 0.32,
      t1: 0.64,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 492, y: 298 },
        { x: 466, y: 382 },
        { x: 492, y: 404 },
        { x: 522, y: 394 },
        { x: 504, y: 298 },
      ],
      color: P.red,
      width: 1.35,
      alpha: 0.85,
      fadeAfter: 4.3,
      fadeTo: 0.14,
    });
    for (const [i, cx, r] of [
      [0, 490, 18],
      [1, 525, 22],
    ]) {
      push({
        id: 'fc-mouth-round-' + i,
        step: 3,
        t0: 0.56 + i * 0.13,
        t1: 0.69 + i * 0.13,
        layer: 'cuts',
        type: 'ellipse',
        cx,
        cy: 446,
        rx: r,
        ry: r,
        color: P.red,
        width: 1.25,
        alpha: 0.78,
        fadeAfter: 4.3,
        fadeTo: 0.1,
      });
    }
    // Mouth line
    push({
      id: 'fc-mouth-line',
      step: 3,
      t0: 0.7,
      t1: 0.92,
      layer: 'cuts',
      type: 'line',
      x1: 474,
      y1: 446,
      x2: 536,
      y2: 442,
      color: P.red,
      width: 1.35,
      fadeAfter: 4.3,
      fadeTo: 0.16,
    });
    push({
      id: 'fc-lbl-feat',
      step: 3,
      t0: 0.66,
      t1: 0.98,
      layer: 'guide',
      type: 'label',
      x: 722,
      y: 446,
      color: P.red,
      text: '梯形眼窝 · 三角鼻 · 双圆定嘴',
      fadeAfter: 4.2,
      fadeTo: 0,
    });

    // Step 4: Crisp final linework (轮廓 + 五官结构)
    push({
      id: 'fc-final-head',
      step: 4,
      t0: 0.0,
      t1: 0.36,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 472, y: 204 },
        { x: 466, y: 248 },
        { x: 468, y: 292 },
        { x: 458, y: 332 },
        { x: 468, y: 378 },
        { x: 476, y: 432 },
        { x: 492, y: 490 },
        { x: 518, y: 512 },
        { x: 558, y: 502 },
        { x: 618, y: 446 },
        { x: 654, y: 382 },
      ],
      tension: 0.22,
      color: P.graphite,
      width: 2.55,
      roughness: 0.58,
    });
    // Hair mass outline (simplified block)
    push({
      id: 'fc-final-hair',
      step: 4,
      t0: 0.18,
      t1: 0.44,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 468, y: 212 },
        { x: 486, y: 174 },
        { x: 548, y: 132 },
        { x: 626, y: 134 },
        { x: 686, y: 178 },
        { x: 706, y: 246 },
        { x: 694, y: 312 },
      ],
      tension: 0.24,
      color: P.graphite,
      width: 2.45,
      roughness: 0.72,
    });
    push({
      id: 'fc-hairline',
      step: 4,
      t0: 0.34,
      t1: 0.48,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 470, y: 212 },
        { x: 530, y: 196 },
        { x: 598, y: 204 },
        { x: 632, y: 256 },
        { x: 646, y: 304 },
      ],
      tension: 0.25,
      color: P.graphite,
      width: 1.9,
    });
    // Brows
    push({
      id: 'fc-brow-l',
      step: 4,
      t0: 0.44,
      t1: 0.56,
      layer: 'final',
      type: 'polyline',
      points: [
        { x: 458, y: 298 },
        { x: 474, y: 294 },
        { x: 492, y: 298 },
      ],
      color: P.graphite,
      width: 2.8,
      roughness: 0.5,
    });
    push({
      id: 'fc-brow-r',
      step: 4,
      t0: 0.48,
      t1: 0.62,
      layer: 'final',
      type: 'polyline',
      points: [
        { x: 512, y: 299 },
        { x: 544, y: 288 },
        { x: 578, y: 296 },
      ],
      color: P.graphite,
      width: 2.8,
      roughness: 0.5,
    });
    // Eyes
    push({
      id: 'fc-eye-l',
      step: 4,
      t0: 0.56,
      t1: 0.68,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 462, y: 318 },
        { x: 474, y: 311 },
        { x: 486, y: 318 },
      ],
      color: P.graphite,
      width: 2.2,
    });
    push({
      id: 'fc-eye-l-pupil',
      step: 4,
      t0: 0.64,
      t1: 0.72,
      layer: 'final',
      type: 'dot',
      x: 472,
      y: 318,
      r: 3.4,
      color: P.graphite,
    });
    push({
      id: 'fc-eye-r',
      step: 4,
      t0: 0.62,
      t1: 0.76,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 516, y: 320 },
        { x: 536, y: 311 },
        { x: 560, y: 319 },
      ],
      color: P.graphite,
      width: 2.2,
    });
    push({
      id: 'fc-eye-r-lid',
      step: 4,
      t0: 0.68,
      t1: 0.78,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 520, y: 325 },
        { x: 538, y: 328 },
        { x: 556, y: 322 },
      ],
      color: P.graphiteMid,
      width: 1.35,
    });
    push({
      id: 'fc-eye-r-pupil',
      step: 4,
      t0: 0.7,
      t1: 0.78,
      layer: 'final',
      type: 'dot',
      x: 535,
      y: 318,
      r: 4.1,
      color: P.graphite,
    });
    // Nose bridge & tip (sleeker 3/4 silhouette)
    push({
      id: 'fc-nose-final',
      step: 4,
      t0: 0.72,
      t1: 0.86,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 494, y: 302 },
        { x: 486, y: 344 },
        { x: 474, y: 378 },
        { x: 480, y: 394 },
        { x: 496, y: 398 },
        { x: 514, y: 390 },
        { x: 514, y: 378 },
      ],
      tension: 0.2,
      color: P.graphite,
      width: 2.1,
      roughness: 0.52,
    });
    // Subtle nostril cue
    push({
      id: 'fc-nostril',
      step: 4,
      t0: 0.8,
      t1: 0.9,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 486, y: 392 },
        { x: 494, y: 390 },
        { x: 501, y: 393 },
      ],
      color: P.graphite,
      width: 1.75,
    });
    // Lips
    push({
      id: 'fc-lip-line',
      step: 4,
      t0: 0.78,
      t1: 0.92,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 476, y: 446 },
        { x: 492, y: 444 },
        { x: 506, y: 446 },
        { x: 534, y: 440 },
      ],
      color: P.graphite,
      width: 2.15,
    });
    push({
      id: 'fc-lip-top',
      step: 4,
      t0: 0.82,
      t1: 0.94,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 478, y: 444 },
        { x: 490, y: 432 },
        { x: 502, y: 434 },
        { x: 528, y: 439 },
      ],
      color: P.graphiteMid,
      width: 1.45,
    });
    push({
      id: 'fc-lip-bot',
      step: 4,
      t0: 0.85,
      t1: 0.96,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 484, y: 454 },
        { x: 498, y: 460 },
        { x: 520, y: 454 },
      ],
      color: P.graphiteMid,
      width: 1.5,
    });
    // Ear final contour
    push({
      id: 'fc-ear-final',
      step: 4,
      t0: 0.84,
      t1: 0.98,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 656, y: 312 },
        { x: 676, y: 296 },
        { x: 688, y: 318 },
        { x: 682, y: 362 },
        { x: 662, y: 386 },
        { x: 648, y: 374 },
      ],
      color: P.graphite,
      width: 2.0,
    });
    // Neck contours
    push({
      id: 'fc-neck-final-l',
      step: 4,
      t0: 0.88,
      t1: 0.99,
      layer: 'final',
      type: 'line',
      x1: 528,
      y1: 512,
      x2: 520,
      y2: 582,
      color: P.graphite,
      width: 2.1,
    });
    push({
      id: 'fc-neck-final-r',
      step: 4,
      t0: 0.9,
      t1: 1.0,
      layer: 'final',
      type: 'line',
      x1: 648,
      y1: 392,
      x2: 678,
      y2: 582,
      color: P.graphite,
      width: 2.1,
    });

    // Step 5: Subtle structural shading planes (light from upper-left)
    push({
      id: 'fc-shade-side',
      step: 5,
      t0: 0.0,
      t1: 0.45,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 598, y: 218 },
        { x: 642, y: 254 },
        { x: 656, y: 362 },
        { x: 620, y: 444 },
        { x: 558, y: 500 },
        { x: 572, y: 392 },
        { x: 586, y: 294 },
      ],
      angle: -58,
      spacing: 7.2,
      color: 'rgba(38, 42, 46, 0.16)',
      width: 1.0,
    });
    push({
      id: 'fc-shade-nose',
      step: 5,
      t0: 0.3,
      t1: 0.62,
      layer: 'shade',
      type: 'hatch',
      points: [
        { x: 472, y: 396 },
        { x: 514, y: 392 },
        { x: 518, y: 410 },
        { x: 484, y: 410 },
      ],
      angle: -38,
      spacing: 5.5,
      color: 'rgba(38, 42, 46, 0.23)',
      width: 1.0,
    });
    push({
      id: 'fc-shade-neck',
      step: 5,
      t0: 0.45,
      t1: 0.85,
      layer: 'shade',
      type: 'hatch',
      points: [
        { x: 526, y: 514 },
        { x: 560, y: 506 },
        { x: 620, y: 448 },
        { x: 650, y: 392 },
        { x: 664, y: 496 },
        { x: 524, y: 556 },
      ],
      angle: -48,
      spacing: 6.2,
      color: 'rgba(38, 42, 46, 0.24)',
      width: 1.05,
    });
    push({
      id: 'fc-shade-hair',
      step: 5,
      t0: 0.56,
      t1: 0.96,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 548, y: 136 },
        { x: 628, y: 136 },
        { x: 686, y: 180 },
        { x: 704, y: 248 },
        { x: 690, y: 308 },
        { x: 650, y: 302 },
        { x: 632, y: 254 },
        { x: 598, y: 204 },
      ],
      angle: -66,
      spacing: 7.0,
      color: 'rgba(38, 42, 46, 0.21)',
      width: 1.05,
    });

    return compareShapes(ops);
  }

  global.OrganicLessons = {
    pepper: {
      id: 'pepper',
      seconds: 3.7,
      title: '青椒：基本图形概括',
      desc: '先把青椒看成三对大小圆。用直线接出果瓣、斜梯形定果柄，最后顺着圆的外缘修形。',
      isPerspective: false,
      layers: [
        { id: 'ref', label: '淡灰参考剪影', color: '#9aa3aa', defaultOn: true },
        { id: 'guide', label: '外框与比例线', color: P.blue, defaultOn: true },
        { id: 'axis', label: '倾斜中轴线', color: P.red, defaultOn: true },
        { id: 'shapes', label: '大小圆与梯形', color: P.teal, defaultOn: true },
        { id: 'cuts', label: '直线切角修形', color: P.red, defaultOn: true },
        { id: 'final', label: '成稿轮廓线', color: P.graphite, defaultOn: true },
        { id: 'compare', label: '基本形对照', color: P.blue, defaultOn: true },
        { id: 'shade', label: '明暗轻排线', color: '#6b737b', defaultOn: true },
      ],
      steps: [
        {
          title: '观察整体与重心',
          short: '定出轻微倾斜的中轴',
          tip: '不要上来就抠边缘的小凹凸。先确定青椒的整体倾向：果体略向左稳、果柄微向右斜，画一条贯穿上下的中心轴线。',
        },
        {
          title: '拉外框与定比例',
          short: '用直线框住高宽比',
          tip: '用轻蓝线画出最高、最低、最左、最右四条边，切出约 4:5 的大矩形，并把果柄（≈1/5）和果体（≈4/5）分开。',
        },
        {
          title: '几何体概括',
          short: '三对大小圆 + 斜梯形',
          tip: '每瓣先画一个大圆定肩，再画一个小圆定底，用两笔连接两侧。中瓣稍低，顶部用小圆定蒂，接一个斜梯形画柄。',
        },
        {
          title: '切线修形',
          short: '用直折线切出转折角',
          tip: '别顺着圆边直接描曲线！用偏硬的直线把肩部、腰线和底部鼓包“切”出来，物体的体积拐点才会清楚有力。',
        },
        {
          title: '圆润收稿',
          short: '退淡辅助线，加深结构',
          tip: '顺着切线拐点圆滑连接外轮廓，加重果瓣交界处的凹沟线和果柄托叶边；此时把先前的辅助线放轻退后。',
        },
        {
          title: '对照圆与轮廓',
          short: '用圆找体量，用折线找转折',
          tip: '对照左边的圆和右边的折线。看看中间成稿的肩部沿着哪个圆走，哪几处转弯又离开了圆。最后在背光处轻扫几笔。',
        },
      ],
      build: buildPepperOps,
    },
    face: {
      id: 'face',
      seconds: 3.7,
      title: '人脸：Loomis 几何概括',
      desc: '用经典 3/4 视角展示“大小圆定位 → 十字中轴与三庭 → 下颌楔形 → 五官体块 → 结构收线”的头像起稿逻辑。',
      isPerspective: false,
      layers: [
        { id: 'ref', label: '淡灰轮廓参照', color: '#9aa3aa', defaultOn: true },
        { id: 'shapes', label: '颅骨球体与下颌', color: P.blue, defaultOn: true },
        { id: 'axis', label: '中轴与眉弓十字线', color: P.red, defaultOn: true },
        { id: 'guide', label: '三庭比例参考线', color: P.teal, defaultOn: true },
        { id: 'cuts', label: '五官几何块面', color: P.red, defaultOn: true },
        { id: 'final', label: '成稿结构线', color: P.graphite, defaultOn: true },
        { id: 'compare', label: '基本形对照', color: P.blue, defaultOn: true },
        { id: 'shade', label: '明暗轻排线', color: '#6b737b', defaultOn: true },
      ],
      steps: [
        {
          title: '大圆套小圆',
          short: '确定头颅体量与朝向',
          tip: '用大圆定头颅，在右侧叠一个小圆找太阳穴。小圆只用来定位，脸朝哪边还要看下一步的中轴。',
        },
        {
          title: '十字中轴与三庭',
          short: '发际、眉弓、鼻底、下巴',
          tip: '沿球面画出弯曲的面部中轴线与眉弓线，标出发际、眉弓、鼻底和下巴。三庭近似等长可作起稿参考，本例上庭略短，应按观察调整。',
        },
        {
          title: '接下颌楔形与耳朵',
          short: '把球体延伸成完整头型',
          tip: '从颧骨和削平面引出折线向下收拢成下颌楔形；用上下两个圆找耳廓与耳垂，大致放在眉弓与鼻底之间。',
        },
        {
          title: '五官几何定位',
          short: '梯形眼窝、三角鼻、双圆定嘴',
          tip: '不要直接画眼睛睫毛！先把眼窝当梯形凹槽、鼻子当三棱楔形、嘴部用一大一小两个圆找左右起伏，远侧略窄，确认对称和透视后再细化。',
        },
        {
          title: '轮廓与五官收线',
          short: '加重骨点与关键转折',
          tip: '退淡几何起稿线，顺着结构交代额骨、颧骨、下颌角折线与发型大体块，再精细勾出眉眼、鼻尖、唇缝和耳廓。',
        },
        {
          title: '对照基本形与五官',
          short: '从圆与折线看回头像',
          tip: '看左边的大小圆怎样定位头和耳朵，再看右边的梯形眼窝、三角鼻怎样对应中间的五官。最后在侧脸和下巴下面略加排线。',
        },
      ],
      build: buildFaceOps,
    },
  };
})(window);
