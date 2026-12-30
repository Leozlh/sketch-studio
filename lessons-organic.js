/**
 * Type 1 Lessons: Simplifying everyday organic forms into basic shapes
 * 1) 青椒 (Bell Pepper)
 * 2) 人脸 (Human Face - Classical Loomis 3/4 construction)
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
        Y = (y) => 324 + (y - 320) * k;
      const parts = ops.filter((o) =>
        i === 0
          ? o.layer === 'shapes'
          : o.layer === 'cuts' ||
            (face && ['fc-jaw-l', 'fc-jaw-r', 'fc-sphere', 'fc-ear-round-0', 'fc-ear-round-1'].includes(o.id)),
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
        else if (op.points) mini.points = op.points.map((p) => ({ x: X(p.x), y: Y(p.y) }));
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
          ? ['大圆与透视椭圆 · 定头颅', '梯形和楔形 · 找五官'][i]
          : ['大小圆 · 组合果瓣', '直线切角 · 找转折'][i],
      });
    }
    return ops;
  }

  function pushBox(push, cfg) {
    const { id, x, y, w, h, t0 = 0, t1 = 1, ...style } = cfg;
    const dt = (t1 - t0) / 4;
    const edges = [
      [x, y, x + w, y],
      [x, y + h, x + w, y + h],
      [x, y, x, y + h],
      [x + w, y, x + w, y + h],
    ];
    edges.forEach(([x1, y1, x2, y2], i) =>
      push({ ...style, id: `${id}-${i}`, type: 'line', x1, y1, x2, y2, t0: t0 + dt * i, t1: t0 + dt * (i + 1) }),
    );
  }

  // ===========================================================================
  // Lesson 1A: 青椒 (Bell Pepper)
  // ===========================================================================
  function buildPepperOps() {
    const ops = [];
    const push = (op) => ops.push(op);

    // Split contour into natural top-to-bottom left & right arcs (never bottom-to-top!)
    const pepperLeft = [
      { x: 540, y: 205 },
      { x: 472, y: 185 },
      { x: 406, y: 215 },
      { x: 392, y: 312 },
      { x: 416, y: 446 },
      { x: 454, y: 525 },
      { x: 498, y: 506 },
      { x: 556, y: 538 },
    ];
    const pepperRight = [
      { x: 580, y: 204 },
      { x: 632, y: 186 },
      { x: 702, y: 212 },
      { x: 722, y: 312 },
      { x: 698, y: 448 },
      { x: 660, y: 522 },
      { x: 616, y: 512 },
      { x: 556, y: 538 },
    ];
    const pepperOutline = [...pepperLeft, ...pepperRight.slice(0, -1).reverse()];
    const stemLeft = [
      { x: 562, y: 112 },
      { x: 548, y: 158 },
      { x: 526, y: 194 },
      { x: 520, y: 218 },
      { x: 542, y: 229 },
      { x: 572, y: 224 },
      { x: 590, y: 208 },
    ];
    const stemRight = [
      { x: 592, y: 108 },
      { x: 604, y: 122 },
      { x: 584, y: 170 },
      { x: 590, y: 208 },
    ];
    const stemOutline = [...stemLeft, ...stemRight.slice(0, -1).reverse()];

    // Step 0: Optional reference silhouette (layer defaultOn: false) & central axis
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
    // Tilted central axis line (top -> bottom)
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

    // Step 1: Outer bounding box (4 natural strokes) & proportion ticks
    pushBox(push, {
      id: 'pep-bbox',
      step: 1,
      t0: 0.0,
      t1: 0.45,
      layer: 'guide',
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

    // Step 2: One large shoulder circle and one smaller foot per lobe.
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
    // Tilted short cylinder / trapezoid for the stem (top -> bottom edges)
    const stemStyle = {
      step: 2,
      layer: 'shapes',
      color: P.teal,
      width: 1.45,
      alpha: 0.85,
      fadeAfter: 4.1,
      fadeTo: 0.16,
    };
    [
      [564, 112, 598, 120],
      [564, 112, 540, 208],
      [598, 120, 576, 208],
      [540, 208, 576, 208],
    ].forEach(([x1, y1, x2, y2], i) =>
      push({ ...stemStyle, id: 'pep-stem-cyl-' + i, type: 'line', x1, y1, x2, y2, t0: 0.86 + i * 0.025, t1: 0.885 + i * 0.025 }),
    );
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

    // Step 3: Straight tangent cuts (split left & right, BOTH pulled top -> bottom)
    push({
      id: 'pep-cut-l',
      step: 3,
      t0: 0.0,
      t1: 0.34,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 530, y: 206 },
        { x: 472, y: 184 },
        { x: 408, y: 212 },
        { x: 390, y: 312 },
        { x: 414, y: 448 },
        { x: 454, y: 526 },
        { x: 498, y: 506 },
        { x: 556, y: 540 },
      ],
      color: P.red,
      width: 1.55,
      roughness: 0.6,
      overshoot: 4,
      fadeAfter: 4.5,
      fadeTo: 0.16,
    });
    push({
      id: 'pep-cut-r',
      step: 3,
      t0: 0.32,
      t1: 0.65,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 582, y: 206 },
        { x: 632, y: 184 },
        { x: 702, y: 210 },
        { x: 724, y: 312 },
        { x: 700, y: 448 },
        { x: 660, y: 524 },
        { x: 616, y: 512 },
        { x: 556, y: 540 },
      ],
      color: P.red,
      width: 1.55,
      roughness: 0.6,
      overshoot: 4,
      fadeAfter: 4.5,
      fadeTo: 0.16,
    });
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

    // Step 4: Clean rounded contour linework (left & right pulled top -> bottom)
    push({
      id: 'pep-final-body-l',
      step: 4,
      t0: 0.0,
      t1: 0.3,
      layer: 'final',
      type: 'curve',
      closed: false,
      points: pepperLeft,
      tension: 0.24,
      color: P.graphite,
      width: 2.8,
      roughness: 0.72,
    });
    push({
      id: 'pep-final-body-r',
      step: 4,
      t0: 0.28,
      t1: 0.56,
      layer: 'final',
      type: 'curve',
      closed: false,
      points: pepperRight,
      tension: 0.24,
      color: P.graphite,
      width: 2.8,
      roughness: 0.72,
    });
    push({
      id: 'pep-final-stem-l',
      step: 4,
      t0: 0.48,
      t1: 0.66,
      layer: 'final',
      type: 'curve',
      closed: false,
      points: stemLeft,
      tension: 0.2,
      color: P.graphite,
      width: 2.45,
      roughness: 0.68,
    });
    push({
      id: 'pep-final-stem-r',
      step: 4,
      t0: 0.6,
      t1: 0.74,
      layer: 'final',
      type: 'curve',
      closed: false,
      points: stemRight,
      tension: 0.2,
      color: P.graphite,
      width: 2.45,
      roughness: 0.68,
    });
    push({
      id: 'pep-stem-cap',
      step: 4,
      t0: 0.68,
      t1: 0.82,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 562, y: 112 },
        { x: 572, y: 118 },
        { x: 587, y: 122 },
        { x: 598, y: 119 },
      ],
      color: P.graphite,
      width: 2.0,
    });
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
      angle: 176,
      spacing: 5.5,
      color: 'rgba(38, 42, 46, 0.25)',
      width: 1.15,
    });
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
      angle: 126,
      spacing: 6.5,
      color: 'rgba(38, 42, 46, 0.22)',
      width: 1.05,
    });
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
      angle: 122,
      spacing: 7.2,
      color: 'rgba(38, 42, 46, 0.16)',
      width: 0.98,
    });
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
      angle: 116,
      spacing: 6.5,
      color: 'rgba(38, 42, 46, 0.18)',
      width: 0.95,
    });
    return compareShapes(ops);
  }

  // ===========================================================================
  // Lesson 1B: 人脸 (Classical Loomis 3/4 Portrait Construction)
  // ===========================================================================
  function buildFaceOps() {
    const ops = [];
    const push = (op) => ops.push(op);

    // These heights are landmarks in this drawing, not fixed anatomical ratios.
    const cx = 562;
    const cy = 274;
    const R = 144;
    const side = {cx:626,cy:282,rx:56,ry:92,rot:-.05};
    const sideDX = -side.ry*Math.sin(side.rot), sideDY = side.ry*Math.cos(side.rot);

    const faceProfileLeft = [
      { x: 470, y: 196 }, // forehead left
      { x: 463, y: 244 }, // upper brow slope
      { x: 464, y: 282 }, // brow bone
      { x: 458, y: 306 }, // orbital dip
      { x: 452, y: 332 }, // far cheekbone
      { x: 462, y: 386 }, // cheek plane
      { x: 478, y: 450 }, // far jaw taper
      { x: 498, y: 476 }, // chin left
      { x: 512, y: 482 }, // chin center
    ];
    const faceJawRight = [
      { x: 642, y: 364 }, // below ear
      { x: 626, y: 414 }, // jaw angle (gonion)
      { x: 576, y: 458 }, // lower jaw
      { x: 534, y: 480 }, // chin right
      { x: 512, y: 482 }, // chin center
    ];
    const faceOutline = [
      { x: 544, y: 128 },
      { x: 488, y: 152 },
      ...faceProfileLeft,
      ...faceJawRight.slice(0, -1).reverse(),
      { x: 672, y: 344 },
      { x: 698, y: 248 },
      { x: 678, y: 174 },
      { x: 622, y: 128 },
    ];

    // Step 0: Optional reference silhouette (defaultOn: false) + cranial sphere + foreshortened temple ellipse
    push({
      id: 'fc-ref-sil',
      step: 0,
      t0: 0.0,
      t1: 0.35,
      layer: 'ref',
      type: 'fill',
      curve: true,
      points: faceOutline,
      tension: 0.24,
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
    // Locate the side plane with respect to the center of the skull.
    const aid = {layer:'guide',color:P.teal,alpha:.78,fadeTo:0,roughness:.14};
    push({...aid,id:'fc-diameter',step:0,t0:.04,t1:.22,type:'line',width:1.15,
      x1:cx-R,y1:cy,x2:cx+R,y2:cy,dash:[5,5],fadeAfter:1});
    push({...aid,id:'fc-sphere-origin',step:0,t0:.11,t1:.22,type:'dot',x:cx,y:cy,r:3,fadeAfter:1});
    push({...aid,id:'fc-offset',step:0,t0:.43,t1:.55,type:'polyline',width:1.8,fadeAfter:1,
      points:[{x:cx,y:cy},{x:side.cx,y:cy},{x:side.cx,y:side.cy}]});
    push({...aid,id:'fc-side-origin',step:0,t0:.52,t1:.62,type:'dot',x:side.cx,y:side.cy,r:3,fadeAfter:2});
    push({
      id: 'fc-side-plane',
      step: 0,
      t0: 0.52,
      t1: 0.88,
      layer: 'shapes',
      type: 'ellipse',
      ...side,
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
      x: 734,
      y: 224,
      color: P.blue,
      text: '正圆定颅骨，透视椭圆切侧面',
      fadeAfter: 2.0,
      fadeTo: 0,
    });

    // Step 1: Midline on the face versus horizontal measurements on paper.
    push({
      id: 'fc-mid-curve',
      step: 1,
      t0: 0.0,
      t1: 0.34,
      layer: 'axis',
      type: 'curve',
      points: [
        { x: 528, y: 132 },
        { x: 492, y: 192 },
        { x: 486, y: 286 },
        { x: 484, y: 382 },
        { x: 500, y: 432 },
        { x: 512, y: 482 },
      ],
      color: P.red,
      width: 1.55,
      fadeAfter: 4.1,
      fadeTo: 0.18,
    });
    push({
      id: 'fc-side-v',
      step: 1,
      t0: 0.28,
      t1: 0.5,
      layer: 'axis',
      type: 'line',
      x1: side.cx-sideDX,
      y1: side.cy-sideDY,
      x2: side.cx+sideDX,
      y2: side.cy+sideDY,
      color: P.red,
      width: 1.15,
      dash: [5, 4],
      alpha: 0.72,
      fadeAfter: 4.1,
      fadeTo: 0.14,
    });
    push({
      id: 'fc-brow-line',
      step: 1,
      t0: 0.38,
      t1: 0.62,
      layer: 'axis',
      type: 'curve',
      points: [
        { x: 454, y: 284 },
        { x: 486, y: 286 },
        { x: 556, y: 286 },
        { x: 626, y: 282 },
      ],
      color: P.red,
      width: 1.4,
      fadeAfter: 4.1,
      fadeTo: 0.16,
    });
    const thirds = [
      { id: 'hair', y: 192, lbl: '发际线', t0: 0.54 },
      { id: 'brow', y: 286, lbl: '眉弓线', t0: 0.63 },
      { id: 'nose', y: 382, lbl: '鼻底线', t0: 0.72 },
      { id: 'chin', y: faceProfileLeft.at(-1).y, lbl: '下巴底', t0: 0.81 },
    ];
    for (const th of thirds) {
      push({
        id: `fc-third-${th.id}`,
        step: 1,
        t0: th.t0,
        t1: th.t0 + 0.17,
        layer: 'guide',
        type: 'line',
        x1: 358,
        y1: th.y,
        x2: th.id === 'brow' || th.id === 'nose' ? 718 : 668,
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
        t0: th.t0 + 0.05,
        t1: th.t0 + 0.19,
        layer: 'guide',
        type: 'label',
        x: 346,
        y: th.y,
        align: 'right',
        color: P.teal,
        text: th.lbl,
        fadeAfter: 3.1,
        fadeTo: 0,
      });
    }
    push({
      id: 'fc-bracket',
      step: 1,
      t0: 0.78,
      t1: 0.96,
      layer: 'guide',
      type: 'polyline',
      points: [
        { x: 378, y: 192 },
        { x: 368, y: 192 },
        { x: 368, y: thirds[3].y },
        { x: 378, y: thirds[3].y },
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
      y: 334,
      align: 'right',
      color: P.teal,
      text: '本稿三段近似等长',
      fadeAfter: 3.1,
      fadeTo: 0,
    });

    // Step 2: Check the jaw below the side plane, then sight the ear.
    const jaw=faceJawRight[1];
    push({...aid,id:'fc-jaw-plumb',step:2,t0:.04,t1:.26,type:'line',width:1.25,
      x1:side.cx,y1:side.cy,x2:side.cx,y2:jaw.y,dash:[4,4],fadeAfter:3});
    push({...aid,id:'fc-jaw-stop',step:2,t0:.23,t1:.32,type:'dot',x:jaw.x,y:jaw.y,r:3.2,fadeAfter:3});
    push({
      id: 'fc-jaw-l',
      step: 2,
      t0: 0.0,
      t1: 0.28,
      layer: 'shapes',
      type: 'polyline',
      points: [
        { x: 460, y: 286 },
        { x: 452, y: 332 },
        { x: 462, y: 386 },
        { x: 480, y: 452 },
        { x: 512, y: 482 },
      ],
      color: P.blue,
      width: 1.65,
      fadeAfter: 4.1,
      fadeTo: 0.18,
    });
    push({
      id: 'fc-jaw-r',
      step: 2,
      t0: 0.26,
      t1: 0.52,
      layer: 'shapes',
      type: 'polyline',
      points: [
        { x: 642, y: 332 },
        { x: 626, y: 414 },
        { x: 576, y: 458 },
        { x: 534, y: 480 },
        { x: 512, y: 482 },
      ],
      color: P.blue,
      width: 1.65,
      fadeAfter: 4.1,
      fadeTo: 0.18,
    });
    // Cheekbone / front-to-side plane boundary (top -> bottom)
    push({
      id: 'fc-cheek-plane',
      step: 2,
      t0: 0.36,
      t1: 0.62,
      layer: 'shapes',
      type: 'polyline',
      points: [
        { x: 582, y: 284 },
        { x: 588, y: 342 },
        { x: 562, y: 422 },
        { x: 534, y: 480 },
      ],
      color: P.blue,
      width: 1.2,
      dash: [4, 4],
      alpha: 0.72,
      fadeAfter: 4.1,
      fadeTo: 0.12,
    });
    // Ear circles strictly spanning brow (286) to nose base (382) inside the lower-back quadrant
    for (const [i, ex, ey, er] of [
      [0, 654, 312, 24],
      [1, 648, 360, 19],
    ]) {
      push({
        id: 'fc-ear-round-' + i,
        step: 2,
        t0: 0.56 + i * 0.12,
        t1: 0.68 + i * 0.12,
        layer: 'shapes',
        type: 'ellipse',
        cx: ex,
        cy: ey,
        rx: er,
        ry: er,
        color: P.teal,
        width: 1.5,
        fadeAfter: 4.1,
        fadeTo: 0.1,
      });
    }
    push({
      id: 'fc-neck-l',
      step: 2,
      t0: 0.72,
      t1: 0.92,
      layer: 'shapes',
      type: 'line',
      x1: 514,
      y1: 482,
      x2: 506,
      y2: 566,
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
      x1: 642,
      y1: 376,
      x2: 676,
      y2: 566,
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
      x: 724,
      y: 334,
      color: P.teal,
      text: '对照耳顶与眉弓、耳垂与鼻底',
      fadeAfter: 3.1,
      fadeTo: 0,
    });

    // Step 3: Geometric feature blocks (眼窝梯形、鼻楔三棱柱、口轮匝肌)
    const cutStyle = { step: 3, layer: 'cuts', color: P.red, width: 1.25, alpha: 0.8, fadeAfter: 4.3, fadeTo: 0.14 };
    [
      [458, 285, 486, 288],
      [456, 318, 484, 320],
      [458, 285, 456, 318],
      [486, 288, 484, 320],
    ].forEach(([x1, y1, x2, y2], i) =>
      push({ ...cutStyle, id: 'fc-socket-l-' + i, type: 'line', x1, y1, x2, y2, t0: i * 0.05, t1: 0.06 + i * 0.05 }),
    );
    [
      [504, 288, 568, 286],
      [506, 320, 562, 320],
      [504, 288, 506, 320],
      [568, 286, 562, 320],
    ].forEach(([x1, y1, x2, y2], i) =>
      push({ ...cutStyle, id: 'fc-socket-r-' + i, type: 'line', x1, y1, x2, y2, t0: 0.16 + i * 0.05, t1: 0.22 + i * 0.05 }),
    );
    // Nose wedge prism (bridge left/right edges top -> bottom + underside triangle)
    push({
      id: 'fc-nose-wedge-l',
      step: 3,
      t0: 0.34,
      t1: 0.5,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 486, y: 288 },
        { x: 468, y: 368 },
        { x: 486, y: 382 },
        { x: 512, y: 376 },
      ],
      color: P.red,
      width: 1.35,
      alpha: 0.85,
      fadeAfter: 4.3,
      fadeTo: 0.14,
    });
    push({
      id: 'fc-nose-wedge-r',
      step: 3,
      t0: 0.46,
      t1: 0.62,
      layer: 'cuts',
      type: 'polyline',
      points: [
        { x: 500, y: 288 },
        { x: 500, y: 356 },
        { x: 512, y: 376 },
      ],
      color: P.red,
      width: 1.35,
      alpha: 0.85,
      fadeAfter: 4.3,
      fadeTo: 0.14,
    });
    for (const [i, mx, mr] of [
      [0, 488, 17],
      [1, 518, 20],
    ]) {
      push({
        id: 'fc-mouth-round-' + i,
        step: 3,
        t0: 0.58 + i * 0.12,
        t1: 0.7 + i * 0.12,
        layer: 'cuts',
        type: 'ellipse',
        cx: mx,
        cy: 426,
        rx: mr,
        ry: mr,
        color: P.red,
        width: 1.25,
        alpha: 0.78,
        fadeAfter: 4.3,
        fadeTo: 0.1,
      });
    }
    push({
      id: 'fc-mouth-line',
      step: 3,
      t0: 0.72,
      t1: 0.92,
      layer: 'cuts',
      type: 'line',
      x1: 474,
      y1: 426,
      x2: 528,
      y2: 422,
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
      x: 724,
      y: 426,
      color: P.red,
      text: '梯形眼窝 · 三棱鼻 · 双圆定嘴',
      fadeAfter: 4.2,
      fadeTo: 0,
    });

    // Step 4: Classical 3/4 Portrait Linework (all strokes ergonomic top->bottom / left->right!)
    push({
      id: 'fc-final-head-l',
      step: 4,
      t0: 0.0,
      t1: 0.2,
      layer: 'final',
      type: 'curve',
      points: faceProfileLeft,
      tension: 0.22,
      color: P.graphite,
      width: 2.5,
      roughness: 0.56,
    });
    push({
      id: 'fc-final-head-r',
      step: 4,
      t0: 0.18,
      t1: 0.34,
      layer: 'final',
      type: 'curve',
      points: faceJawRight,
      tension: 0.22,
      color: P.graphite,
      width: 2.5,
      roughness: 0.56,
    });
    // Hair volume split at crown (both sides drawn top -> bottom)
    push({
      id: 'fc-final-hair-l',
      step: 4,
      t0: 0.24,
      t1: 0.36,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 544, y: 126 },
        { x: 492, y: 148 },
        { x: 466, y: 196 },
      ],
      tension: 0.24,
      color: P.graphite,
      width: 2.4,
      roughness: 0.68,
    });
    push({
      id: 'fc-final-hair-r',
      step: 4,
      t0: 0.3,
      t1: 0.46,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 544, y: 126 },
        { x: 622, y: 128 },
        { x: 682, y: 174 },
        { x: 700, y: 248 },
        { x: 686, y: 326 },
        { x: 668, y: 368 },
      ],
      tension: 0.24,
      color: P.graphite,
      width: 2.4,
      roughness: 0.68,
    });
    push({
      id: 'fc-hairline',
      step: 4,
      t0: 0.36,
      t1: 0.48,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 468, y: 198 },
        { x: 518, y: 184 },
        { x: 584, y: 196 },
        { x: 622, y: 244 },
        { x: 634, y: 294 },
      ],
      tension: 0.25,
      color: P.graphite,
      width: 1.85,
    });
    // Eyebrows (structural arch wrapping tightly around far brow ridge, L -> R)
    push({
      id: 'fc-brow-l',
      step: 4,
      t0: 0.46,
      t1: 0.55,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 460, y: 285 },
        { x: 472, y: 280 },
        { x: 485, y: 284 },
      ],
      color: P.graphite,
      width: 2.55,
      roughness: 0.48,
    });
    push({
      id: 'fc-brow-r',
      step: 4,
      t0: 0.5,
      t1: 0.62,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 504, y: 285 },
        { x: 540, y: 276 },
        { x: 576, y: 286 },
      ],
      color: P.graphite,
      width: 2.65,
      roughness: 0.48,
    });
    // Far left eye: crease + firm upper lash arch + upper-lid-tucked shaded iris + soft lower rim
    push({
      id: 'fc-eye-l-crease',
      step: 4,
      t0: 0.56,
      t1: 0.63,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 461, y: 299 },
        { x: 472, y: 294 },
        { x: 483, y: 300 },
      ],
      color: P.graphiteMid,
      width: 1.15,
    });
    push({
      id: 'fc-eye-l',
      step: 4,
      t0: 0.58,
      t1: 0.67,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 460, y: 306 },
        { x: 471, y: 300 },
        { x: 483, y: 307 },
      ],
      color: P.graphite,
      width: 2.3,
    });
    push({
      id: 'fc-eye-l-iris',
      step: 4,
      t0: 0.63,
      t1: 0.7,
      layer: 'final',
      type: 'fill',
      curve: true,
      points: [
        { x: 465, y: 303 },
        { x: 474, y: 303 },
        { x: 473, y: 310 },
        { x: 466, y: 310 },
      ],
      color: 'rgba(38, 42, 46, 0.86)',
    });
    push({
      id: 'fc-eye-l-lower',
      step: 4,
      t0: 0.65,
      t1: 0.71,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 462, y: 311 },
        { x: 471, y: 312 },
        { x: 481, y: 310 },
      ],
      color: P.graphiteMid,
      width: 1.15,
    });
    // Near right eye: crease + almond upper arch + shaded iris tucked under upper lid + lower lid
    push({
      id: 'fc-eye-r-crease',
      step: 4,
      t0: 0.62,
      t1: 0.7,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 512, y: 301 },
        { x: 536, y: 294 },
        { x: 560, y: 303 },
      ],
      color: P.graphiteMid,
      width: 1.25,
    });
    push({
      id: 'fc-eye-r',
      step: 4,
      t0: 0.64,
      t1: 0.75,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 508, y: 310 },
        { x: 534, y: 301 },
        { x: 560, y: 310 },
      ],
      color: P.graphite,
      width: 2.45,
    });
    push({
      id: 'fc-eye-r-iris',
      step: 4,
      t0: 0.69,
      t1: 0.77,
      layer: 'final',
      type: 'fill',
      curve: true,
      points: [
        { x: 524, y: 304 },
        { x: 539, y: 304 },
        { x: 538, y: 313 },
        { x: 525, y: 313 },
      ],
      color: 'rgba(38, 42, 46, 0.86)',
    });
    push({
      id: 'fc-eye-r-lid',
      step: 4,
      t0: 0.71,
      t1: 0.79,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 512, y: 314 },
        { x: 536, y: 316 },
        { x: 558, y: 312 },
      ],
      color: P.graphiteMid,
      width: 1.25,
    });
    // Nose: clean bridge ridge, tip, underside, nostril accent & wing (no cartoon hook!)
    push({
      id: 'fc-nose-final',
      step: 4,
      t0: 0.72,
      t1: 0.84,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 486, y: 288 },
        { x: 479, y: 332 },
        { x: 471, y: 365 },
        { x: 476, y: 376 },
        { x: 489, y: 380 },
      ],
      tension: 0.2,
      color: P.graphite,
      width: 2.1,
      roughness: 0.48,
    });
    push({
      id: 'fc-nose-bridge-plane',
      step: 4,
      t0: 0.76,
      t1: 0.85,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 499, y: 290 },
        { x: 497, y: 336 },
        { x: 499, y: 365 },
      ],
      color: P.graphiteSoft,
      width: 1.15,
    });
    push({
      id: 'fc-nostril',
      step: 4,
      t0: 0.78,
      t1: 0.86,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 486, y: 375 },
        { x: 494, y: 373 },
        { x: 500, y: 376 },
      ],
      color: P.graphite,
      width: 1.85,
    });
    push({
      id: 'fc-nose-wing',
      step: 4,
      t0: 0.79,
      t1: 0.88,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 508, y: 364 },
        { x: 514, y: 373 },
        { x: 504, y: 380 },
        { x: 492, y: 378 },
      ],
      color: P.graphite,
      width: 1.8,
    });
    // Lips (cupid's bow + parting shadow + soft lower lip shadow + chin shadow)
    push({
      id: 'fc-lip-line',
      step: 4,
      t0: 0.8,
      t1: 0.91,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 474, y: 426 },
        { x: 486, y: 424 },
        { x: 496, y: 427 },
        { x: 514, y: 426 },
        { x: 528, y: 422 },
      ],
      color: P.graphite,
      width: 2.1,
    });
    push({
      id: 'fc-lip-top',
      step: 4,
      t0: 0.83,
      t1: 0.93,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 476, y: 424 },
        { x: 486, y: 416 },
        { x: 495, y: 419 },
        { x: 506, y: 416 },
        { x: 524, y: 421 },
      ],
      color: P.graphiteMid,
      width: 1.35,
    });
    push({
      id: 'fc-lip-bot',
      step: 4,
      t0: 0.86,
      t1: 0.95,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 484, y: 437 },
        { x: 498, y: 440 },
        { x: 514, y: 435 },
      ],
      color: P.graphiteMid,
      width: 1.5,
    });
    push({
      id: 'fc-chin-shadow',
      step: 4,
      t0: 0.88,
      t1: 0.96,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 490, y: 456 },
        { x: 504, y: 459 },
        { x: 518, y: 455 },
      ],
      color: P.graphiteSoft,
      width: 1.25,
    });
    // Ear final contour (top -> bottom, aligned brow 286 to nose 382)
    push({
      id: 'fc-ear-final',
      step: 4,
      t0: 0.84,
      t1: 0.96,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 638, y: 304 },
        { x: 658, y: 288 },
        { x: 674, y: 308 },
        { x: 668, y: 354 },
        { x: 652, y: 380 },
        { x: 638, y: 370 },
      ],
      color: P.graphite,
      width: 2.0,
    });
    push({
      id: 'fc-ear-inner',
      step: 4,
      t0: 0.88,
      t1: 0.97,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 646, y: 314 },
        { x: 662, y: 304 },
        { x: 664, y: 336 },
        { x: 650, y: 358 },
      ],
      color: P.graphiteMid,
      width: 1.3,
    });
    // Neck contours (top -> bottom)
    push({
      id: 'fc-neck-final-l',
      step: 4,
      t0: 0.9,
      t1: 0.99,
      layer: 'final',
      type: 'line',
      x1: 514,
      y1: 482,
      x2: 506,
      y2: 566,
      color: P.graphite,
      width: 2.1,
    });
    push({
      id: 'fc-neck-final-r',
      step: 4,
      t0: 0.91,
      t1: 1.0,
      layer: 'final',
      type: 'curve',
      points: [
        { x: 642, y: 376 },
        { x: 656, y: 468 },
        { x: 676, y: 566 },
      ],
      color: P.graphite,
      width: 2.1,
    });

    // Step 5: Structural shading planes (all downward diagonal hatching!)
    push({
      id: 'fc-shade-side',
      step: 5,
      t0: 0.0,
      t1: 0.42,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 586, y: 204 },
        { x: 630, y: 248 },
        { x: 640, y: 356 },
        { x: 622, y: 414 },
        { x: 566, y: 460 },
        { x: 560, y: 382 },
        { x: 582, y: 288 },
      ],
      angle: 122,
      spacing: 7.0,
      color: 'rgba(38, 42, 46, 0.16)',
      width: 1.0,
    });
    push({
      id: 'fc-shade-orbit',
      step: 5,
      t0: 0.22,
      t1: 0.5,
      layer: 'shade',
      type: 'hatch',
      points: [
        { x: 504, y: 286 },
        { x: 568, y: 284 },
        { x: 562, y: 304 },
        { x: 506, y: 306 },
      ],
      angle: 132,
      spacing: 5.5,
      color: 'rgba(38, 42, 46, 0.18)',
      width: 0.95,
    });
    push({
      id: 'fc-shade-nose',
      step: 5,
      t0: 0.34,
      t1: 0.62,
      layer: 'shade',
      type: 'hatch',
      points: [
        { x: 474, y: 376 },
        { x: 512, y: 374 },
        { x: 512, y: 392 },
        { x: 484, y: 392 },
      ],
      angle: 142,
      spacing: 5.2,
      color: 'rgba(38, 42, 46, 0.23)',
      width: 1.0,
    });
    push({
      id: 'fc-shade-neck',
      step: 5,
      t0: 0.48,
      t1: 0.84,
      layer: 'shade',
      type: 'hatch',
      points: [
        { x: 514, y: 482 },
        { x: 576, y: 458 },
        { x: 626, y: 414 },
        { x: 642, y: 376 },
        { x: 660, y: 486 },
        { x: 510, y: 534 },
      ],
      angle: 132,
      spacing: 6.0,
      color: 'rgba(38, 42, 46, 0.24)',
      width: 1.05,
    });
    push({
      id: 'fc-shade-hair',
      step: 5,
      t0: 0.58,
      t1: 0.96,
      layer: 'shade',
      type: 'hatch',
      curve: true,
      points: [
        { x: 544, y: 128 },
        { x: 622, y: 130 },
        { x: 682, y: 176 },
        { x: 698, y: 248 },
        { x: 684, y: 320 },
        { x: 636, y: 292 },
        { x: 622, y: 244 },
        { x: 584, y: 196 },
      ],
      angle: 114,
      spacing: 6.8,
      color: 'rgba(38, 42, 46, 0.21)',
      width: 1.05,
    });

    // Use the authored eye and lip contours, so editing either moves the
    // comparison marks too. They disappear before the contour is finished.
    const feature=id=>ops.find(o=>o.id==='fc-'+id).points;
    const far=feature('eye-l'), near=feature('eye-r'), lip=feature('lip-line').at(-1);
    for (const [i,p] of [far[0],far.at(-1),near[0],near.at(-1),lip].entries()) {
      const start=i===4?.86:.32+.035*i;
      push({...aid,id:'fc-landmark-'+i,step:3,t0:start,t1:start+.09,type:'dot',
        x:p.x,y:p.y,r:2.9,fadeAfter:4.14,fadeDur:.28});
    }
    push({...aid,id:'fc-lip-plumb',step:3,t0:.58,t1:.86,type:'polyline',width:1.4,
      points:[near[0],{x:near[0].x,y:lip.y},lip],dash:[4,4],fadeAfter:4.1,fadeDur:.3});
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
        { id: 'ref', label: '淡灰参考剪影', color: '#9aa3aa', defaultOn: false },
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
          tip: '不要上来就抠边缘的小凹凸。先确定青椒的整体倾向：果体略向左稳、果柄微向右斜，从上往下拉一条贯穿整体的中心轴线。',
        },
        {
          title: '拉外框与定比例',
          short: '用直线框住高宽比',
          tip: '用轻蓝线从左往右、从上往下画出四条边界，切出约 4:5 的大矩形，并把果柄（≈1/5）和果体（≈4/5）分开。',
        },
        {
          title: '几何体概括',
          short: '三对大小圆 + 斜梯形',
          tip: '每瓣先画一个大圆定肩，再画一个小圆定底，用两笔连接两侧。中瓣稍低，顶部用小圆定蒂，接一个斜梯形画柄。',
        },
        {
          title: '切线修形',
          short: '用直折线切出转折角',
          tip: '别顺着圆边直接描曲线！分别沿左右两侧从上往下用偏硬的直线把肩部、腰线和底部鼓包“切”出来，物体的体积拐点才会清楚有力。',
        },
        {
          title: '圆润收稿',
          short: '退淡辅助线，加深结构',
          tip: '顺着切线拐点分左右两半从上往下圆滑连接外轮廓，加重果瓣交界处的凹沟线和果柄托叶边；此时把先前的辅助线放轻退后。',
        },
        {
          title: '对照圆与轮廓',
          short: '用圆找体量，用折线找转折',
          tip: '对照左边的圆和右边的折线。看看中间成稿的肩部沿着哪个圆走，哪几处转弯又离开了圆。最后在背光处顺手轻排几笔。',
        },
      ],
      build: buildPepperOps,
    },
    face: {
      id: 'face',
      seconds: 3.7,
      title: '人脸：Loomis 几何概括',
      desc: '用颅球和侧面椭圆判断转向。沿面中线比较三段高度，再用眼角、嘴角和下巴互相校准。',
      isPerspective: false,
      layers: [
        { id: 'ref', label: '淡灰轮廓参照', color: '#9aa3aa', defaultOn: false },
        { id: 'shapes', label: '颅骨球体与下颌', color: P.blue, defaultOn: true },
        { id: 'axis', label: '中轴与眉弓十字线', color: P.red, defaultOn: true },
        { id: 'guide', label: '比量与三庭参考线', color: P.teal, defaultOn: true },
        { id: 'cuts', label: '五官几何块面', color: P.red, defaultOn: true },
        { id: 'final', label: '成稿结构线', color: P.graphite, defaultOn: true },
        { id: 'compare', label: '基本形对照', color: P.blue, defaultOn: true },
        { id: 'shade', label: '明暗轻排线', color: '#6b737b', defaultOn: true },
      ],
      steps: [
        {
          title: '正圆定颅，椭圆切侧',
          short: '确定头颅体量与朝向',
          tip: '量出颅球直径。从球心向右移约两成直径，略往下点出侧面中心。观察这张范画里横向收窄的椭圆，宽约为高的六成。',
        },
        {
          title: '十字中轴与三庭',
          short: '发际、眉弓、鼻底、下巴',
          tip: '从发际量到下巴，先分三段，再逐段修正眉弓和鼻底的高度。绿线量纸面高度，红线沿脸转弯。遇到俯仰，重新比较三段长度。',
        },
        {
          title: '接下颌楔形与耳朵',
          short: '把球体延伸成完整头型',
          tip: '从侧面中心向下吊垂线，低于鼻底约三分之一庭处落下颌角。斜收至下巴。再横看耳顶与眉弓、耳垂与鼻底分别相差多少。',
        },
        {
          title: '五官几何定位',
          short: '梯形眼窝、三棱鼻、双圆定嘴',
          tip: '先标眼窝内的四个眼角。范画中远眼不到近眼的一半宽。从近眼内角垂直往下，向右偏约四成眼宽定位嘴角，再用鼻底和下巴复核高度。',
        },
        {
          title: '轮廓与五官收线',
          short: '加重骨点与关键转折',
          tip: '沿额角、颧骨、下颌角收线。眼睑从两眼角之间拱起，压住虹膜上缘。比较鼻尖与鼻底的左右偏移，再沿口部双圆接出口缝。',
        },
        {
          title: '对照基本形与五官',
          short: '从圆与折线看回头像',
          tip: '看左边的正圆与透视椭圆怎样控制头颅朝向，再看右边的梯形眼窝、三棱鼻怎样落成五官。最后在侧脸、眼窝与颈部顺手轻排暗面。',
        },
      ],
      build: buildFaceOps,
    },
  };
})(window);
