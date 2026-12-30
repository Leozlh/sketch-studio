/**
 * Type 2 Lessons: Geometric Solids & True Two-Point Perspective
 * 1) geo-combo: Full 5-stage pipeline
 *    取景框 -> 控制位置 -> 割圆法画圆/椭圆 -> 穿插体与两点透视 -> 主次虚实收尾
 * 2) cut-circle: Focused deep-dive on 割圆法 (square -> diagonals -> midlines/tangents -> octagon -> ellipse)
 */
(function (global) {
  'use strict';

  const P = global.SketchEngine.PALETTE;
  const PE = global.PerspectiveEngine;
  const columnHeight = 1.88, upperRingHeight = 1.35;

  // ===========================================================================
  // Lesson 2A: 几何组合全流程（两点透视 + 穿插体 + 割圆圆柱）
  // ===========================================================================
  // Only animate the visible part of a ray. A distant vanishing point
  // determines its slope, never the time spent drawing outside the paper.
  function rayEnd(start, vp) {
    const x = Math.max(24, Math.min(1096, vp.x));
    if (x === vp.x) return { x2: x, y2: vp.y };
    const t = (x - start.x) / (vp.x - start.x);
    return { x2: x, y2: start.y + t * (vp.y - start.y) };
  }

  function addStroke(ops, op) {
    if (op.type === 'line') {
      const dx = op.x2 - op.x1, dy = op.y2 - op.y1;
      if (Math.abs(dy) >= Math.abs(dx) * 0.35 ? dy < 0 : dx < 0) {
        op = { ...op, x1: op.x2, y1: op.y2, x2: op.x1, y2: op.y1 };
      }
    }
    ops.push(op);
  }

  let measure;
  function layoutLabels(ops, solids) {
    if (typeof document === 'undefined') return ops;
    measure ||= document.createElement('canvas').getContext('2d');
    measure.font = global.SketchEngine.LABEL_FONT;
    const occupied = [...solids];
    for (const label of ops.filter(o => o.type === 'label')) {
      const w = Math.ceil(measure.measureText(label.text).width);
      const shift = label.align === 'center' ? w / 2 : label.align === 'right' ? w : 0;
      const left = label.x - shift;
      // In (left, centerY) space, expand each obstacle by the text size
      // and halo. The nearest feasible point lies on an edge or corner,
      // or keeps one or both of the original coordinates.
      const blocks = occupied.map(b => ({
        l: b.minX - w - 8, r: b.maxX + 8, t: b.minY - 15, b: b.maxY + 15
      }));
      const xs = [left, 32, 1088 - w, ...blocks.flatMap(r => [r.l, r.r])];
      const ys = [label.y, 36, 640, ...blocks.flatMap(r => [r.t, r.b])];
      const weight = label.layer === 'perspective' ? 4 : 1;
      let best = Infinity, x, y;
      for (const u of xs) for (const v of ys) {
        if (u < 32 || u + w > 1088 || v < 36 || v > 640) continue;
        const cost = (u - left) ** 2 + weight * (v - label.y) ** 2;
        if (cost >= best || blocks.some(r => u > r.l && u < r.r && v > r.t && v < r.b)) continue;
        best = cost;
        x = u;
        y = v;
      }
      if (!Number.isFinite(best)) continue;
      occupied.push({ minX: x, maxX: x + w, minY: y - 7, maxY: y + 7 });
      label.x = x + shift;
      label.y = y;
      if (label.id === 'gc-seam-lbl') {
        const leader = ops.find(o => o.id === 'gc-seam-leader');
        leader.points[1] = { x: Math.max(x, Math.min(x + w, leader.points[0].x)), y: y + (leader.points[0].y > y ? 10 : -10) };
      }
    }
    return ops;
  }

  function comboGeometry(camParams) {
    // Classic balanced 2-point perspective where both VP1 & VP2 are clearly readable
    const cam = PE.createCamera({
      yawDeg: camParams.yawDeg,
      eyeY: camParams.eyeY,
      dist: camParams.dist,
      subjectScale: 96,
      cx: 548,
      target: { x: 0.35, z: -0.05 },
      groundRefY: 422,
      eyeToPx: 76,
    });

    // Scene solids in world space (Y=0 is tabletop)
    // 1) Upright pillar box (穿插主体立柱)
    const vB = { x0: -0.68, x1: 0.56, y0: 0, y1: 2.55, z0: -0.6, z1: 0.6 };
    // 2) Horizontal piercing beam along X (穿插横梁)
    const hB = { x0: -1.55, x1: 1.45, y0: 0.85, y1: 1.56, z0: -0.32, z1: 0.32 };
    // 3) Upright cylinder placed front-right (完整割圆法圆柱体)
    const cyl = { cx: 2.55, cz: 1.32, r: 0.64, h: columnHeight };

    const vBox = PE.buildBox(cam, vB);
    const beamParts = PE.splitBeamAlongX(cam, vB, hB);
    const seams = PE.computePiercingSeams(cam, vB, hB);

    const cylBot = PE.buildCuttingCircle(
      cam,
      { x: cyl.cx, y: 0, z: cyl.cz },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      cyl.r,
    );
    const cylTop = PE.buildCuttingCircle(
      cam,
      { x: cyl.cx, y: cyl.h, z: cyl.cz },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      cyl.r,
    );
    return { cam, vB, hB, cyl, vBox, beamParts, seams, cylBot, cylTop };
  }

  function buildGeoComboOps(camParams) {
    const ops = [];
    const push = op => addStroke(ops, op);
    const pushRect = (base) => {
      const { x, y, w, h, t0 = 0, t1 = 1, id, ...style } = base;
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
    };

    const { cam, vB, hB, cyl, vBox, beamParts, seams, cylBot, cylTop } = comboGeometry(camParams);
    const cylBotArcs = PE.splitHorizontalCircleFrontBack(cylBot.circle);
    const cylTopArcs = PE.splitHorizontalCircleFrontBack(cylTop.circle);

    // Collect projected scene corners to drive the true viewfinder & positioning boxes
    const allPts = vBox.p
      .concat(beamParts.leftPart.p)
      .concat(beamParts.rightPart.p)
      .concat(cylBot.circle)
      .concat(cylTop.circle);
    const overall = PE.screenBounds(allPts);
    const vBounds = PE.screenBounds(vBox.p);
    const hBounds = PE.screenBounds(beamParts.leftPart.p.concat(beamParts.rightPart.p));
    const cBounds = PE.screenBounds(cylBot.circle.concat(cylTop.circle));

    // Clamp visible VP marker coordinates to sheet edges so off-sheet VPs show clean directional cue
    const vpOnSheet = (vp) => {
      const clampedX = Math.max(24, Math.min(1096, vp.x));
      const isClamped = clampedX !== vp.x;
      return { x: clampedX, y: vp.y, isClamped, real: vp };
    };
    const vpLVis = vpOnSheet(cam.vpL);
    const vpRVis = vpOnSheet(cam.vpR);

    // -------------------------------------------------------------------------
    // STEP 0: 取景框与视平线 (Viewfinder, Composition Box, HL & VP1/VP2)
    // -------------------------------------------------------------------------
    const vfPadX = 68;
    const vfPadTop = 44;
    const vfPadBot = 52;
    const vfX = Math.max(40, overall.minX - vfPadX);
    const vfY = Math.max(36, Math.min(cam.horizonY - 38, overall.minY - vfPadTop));
    const vfW = Math.min(1040, overall.maxX + vfPadX - vfX);
    const vfH = Math.min(620, overall.maxY + vfPadBot - vfY);

    // Viewfinder outer rectangle (4 ergonomic strokes: top/bottom L->R, left/right T->B)
    pushRect({
      id: 'gc-vf-rect',
      step: 0,
      t0: 0.0,
      t1: 0.42,
      layer: 'viewfinder',
      x: vfX,
      y: vfY,
      w: vfW,
      h: vfH,
      color: P.blue,
      width: 1.5,
      roughness: 0.4,
      fadeAfter: 4.1,
      fadeTo: 0.22,
    });
    // L-shaped viewfinder corner brackets (emphasize cropping framing)
    const br = 20;
    const corners = [
      [
        [vfX, vfY + br],
        [vfX, vfY],
        [vfX + br, vfY],
      ],
      [
        [vfX + vfW - br, vfY],
        [vfX + vfW, vfY],
        [vfX + vfW, vfY + br],
      ],
      [
        [vfX, vfY + vfH - br],
        [vfX, vfY + vfH],
        [vfX + br, vfY + vfH],
      ],
      [
        [vfX + vfW - br, vfY + vfH],
        [vfX + vfW, vfY + vfH],
        [vfX + vfW, vfY + vfH - br],
      ],
    ];
    corners.forEach((pts, i) => {
      push({
        id: `gc-vf-br-${i}`,
        step: 0,
        t0: 0.28 + i * 0.04,
        t1: 0.48 + i * 0.04,
        layer: 'viewfinder',
        type: 'polyline',
        points: pts.map(([x, y]) => ({ x, y })),
        color: P.blue,
        width: 2.7,
        roughness: 0.25,
        fadeAfter: 4.1,
        fadeTo: 0.35,
      });
    });

    // Rule-of-thirds / crosshair framing inside viewfinder
    push({
      id: 'gc-vf-cx',
      step: 0,
      t0: 0.38,
      t1: 0.62,
      layer: 'viewfinder',
      type: 'line',
      x1: vfX + vfW * 0.5,
      y1: vfY,
      x2: vfX + vfW * 0.5,
      y2: vfY + vfH,
      color: P.blue,
      width: 0.9,
      dash: [5, 6],
      alpha: 0.42,
      fadeAfter: 2.9,
      fadeTo: 0.08,
    });

    // Horizon line (HL) spanning the sheet
    push({
      id: 'gc-hl',
      step: 0,
      t0: 0.45,
      t1: 0.85,
      layer: 'perspective',
      type: 'line',
      x1: 30,
      y1: cam.horizonY,
      x2: 1090,
      y2: cam.horizonY,
      color: P.teal,
      width: 1.45,
      dash: [9, 5],
      alpha: 0.88,
      fadeAfter: 4.2,
      fadeTo: 0.34,
    });
    push({
      id: 'gc-hl-lbl',
      step: 0,
      t0: 0.68,
      t1: 0.95,
      layer: 'perspective',
      type: 'label',
      x: 560,
      y: cam.horizonY - 14,
      align: 'center',
      color: P.teal,
      text: '视平线 HL（与眼睛等高）',
      fadeAfter: 4.1,
      fadeTo: 0.38,
    });

    // A clipped point is not a vanishing point. Use an arrow at the edge
    // when the true intersection of a family of lines is off the paper.
    [vpLVis,vpRVis].forEach(({x,y,isClamped},i)=>{
      const dx=i?-9:9;
      push({
        id:'gc-vp'+(i+1)+'-marker',step:0,t0:.72+i*.04,t1:.96,
        layer:'perspective',color:P.teal,
        ...(isClamped ? {type:'polyline',width:1.8,
          points:[{x:x+dx,y:y-6},{x,y},{x:x+dx,y:y+6}]} :
          {type:'dot',x,y,r:4.5,ring:true})
      });
    });
    push({
      id: 'gc-vp1-lbl',
      step: 0,
      t0: 0.78,
      t1: 1.0,
      layer: 'perspective',
      type: 'label',
      x: vpLVis.x + (vpLVis.isClamped ? 12 : 0),
      y: vpLVis.y - 20,
      align: vpLVis.isClamped ? 'left' : 'center',
      color: P.teal,
      text: vpLVis.isClamped ? '← VP1（画外左灭点）' : 'VP1 左灭点',
    });

    push({
      id: 'gc-vp2-lbl',
      step: 0,
      t0: 0.82,
      t1: 1.0,
      layer: 'perspective',
      type: 'label',
      x: vpRVis.x - (vpRVis.isClamped ? 12 : 0),
      y: vpRVis.y - 20,
      align: vpRVis.isClamped ? 'right' : 'center',
      color: P.teal,
      text: vpRVis.isClamped ? 'VP2（画外右灭点）→' : 'VP2 右灭点',
    });

    // -------------------------------------------------------------------------
    // STEP 1: 控制位置与占位框 (Bounding boxes, center axes, ground line)
    // -------------------------------------------------------------------------
    // The supports touch the actual contours before any perspective
    // squares are constructed. A square corner would overstate the width.
    const extreme=(key,side)=>allPts.reduce((a,b)=>side*(a[key]-b[key])>0?a:b);
    const stops=[extreme('y',1),extreme('y',-1),extreme('x',-1),extreme('x',1)];
    stops.forEach(({x,y},i)=>{
      const dx=i<2?13:0,dy=i<2?0:13;
      const style={step:1,t0:i*.045,t1:i*.045+.085,layer:'viewfinder',
        color:P.red,fadeAfter:2.1,fadeTo:0};
      push({...style,id:'gc-limit-'+i,type:'line',width:1.9,x1:x-dx,y1:y-dy,x2:x+dx,y2:y+dy});
      push({...style,id:'gc-stop-'+i,type:'dot',r:3.5,x,y});
    });
    pushRect({
      id: 'gc-ov-box',
      step: 1,
      t0: 0.21,
      t1: 0.42,
      layer: 'viewfinder',
      x: overall.minX,
      y: overall.minY,
      w: overall.w,
      h: overall.h,
      color: P.blue,
      width: 1.25,
      dash: [6, 4],
      alpha: 0.72,
      fadeAfter: 3.1,
      fadeTo: 0.14,
    });
    // Vertical pillar bounding box
    pushRect({
      id: 'gc-pos-pillar',
      step: 1,
      t0: 0.42,
      t1: 0.57,
      layer: 'viewfinder',
      x: vBounds.minX,
      y: vBounds.minY,
      w: vBounds.w,
      h: vBounds.h,
      color: P.blue,
      width: 1.3,
      alpha: 0.72,
      fadeAfter: 3.2,
      fadeTo: 0.12,
    });
    // Horizontal beam height band
    pushRect({
      id: 'gc-pos-beam',
      step: 1,
      t0: 0.57,
      t1: 0.72,
      layer: 'viewfinder',
      x: hBounds.minX,
      y: hBounds.minY,
      w: hBounds.w,
      h: hBounds.h,
      color: P.blue,
      width: 1.15,
      dash: [4, 4],
      alpha: 0.64,
      fadeAfter: 3.2,
      fadeTo: 0.1,
    });
    // Cylinder slot bounding box + vertical centerline
    pushRect({
      id: 'gc-pos-cyl',
      step: 1,
      t0: 0.72,
      t1: 0.87,
      layer: 'viewfinder',
      x: cBounds.minX,
      y: cBounds.minY,
      w: cBounds.w,
      h: cBounds.h,
      color: P.blue,
      width: 1.25,
      alpha: 0.72,
      fadeAfter: 3.2,
      fadeTo: 0.12,
    });
    // This is the projection of the physical axis, not an ellipse symmetry axis.
    push({
      id: 'gc-cyl-axis',
      step: 1,
      t0: 0.86,
      t1: 0.99,
      layer: 'cutcircle',
      type: 'line',
      x1: cylTop.center.x,
      y1: cylTop.center.y - 26,
      x2: cylBot.center.x,
      y2: cylBot.center.y + 24,
      color: P.red,
      width: 1.2,
      dash: [6, 4],
      alpha: 0.72,
      fadeAfter: 4.1,
      fadeTo: 0.22,
    });
    // Key extreme ticks (最高/最低/最左/最右)
    push({
      id: 'gc-tick-lbl',
      step: 1,
      t0: 0.72,
      t1: 0.96,
      layer: 'viewfinder',
      type: 'label',
      x: (overall.minX + overall.maxX) * 0.5,
      y: overall.maxY + 26,
      align: 'center',
      color: P.blue,
      text: '柱宽算一份，整组宽 '+(overall.w/cBounds.w).toFixed(2)+' 份，高 '+(overall.h/cBounds.w).toFixed(2)+' 份',
      fadeAfter: 2.1,
      fadeTo: 0,
    });

    // -------------------------------------------------------------------------
    // STEP 3: 割圆法画右侧圆柱 (After primary perspective structure is established)
    // -------------------------------------------------------------------------
    const addCutCircleOps = (cc, prefix, tOffset, isTop) => {
      for (let i = 0; i < 4; i++) {
        const a = cc.sqCorners[i], b = cc.sqCorners[(i + 1) % 4];
        push({
          id: `${prefix}-sq-${i}`,
          step: 3,
          t0: tOffset + i * 0.045,
          t1: tOffset + (i + 1) * 0.045,
          layer: 'cutcircle',
          type: 'line',
          x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          color: P.blue,
          width: 1.35,
          alpha: 0.88,
          fadeAfter: 4.1,
          fadeTo: 0.16,
        });
      }
      push({
        id: `${prefix}-d1`,
        step: 3,
        t0: tOffset + 0.1,
        t1: tOffset + 0.22,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.sqCorners[0].x,
        y1: cc.sqCorners[0].y,
        x2: cc.sqCorners[2].x,
        y2: cc.sqCorners[2].y,
        color: P.blue,
        width: 0.95,
        alpha: 0.68,
        fadeAfter: 4.1,
        fadeTo: 0.1,
      });
      push({
        id: `${prefix}-d2`,
        step: 3,
        t0: tOffset + 0.14,
        t1: tOffset + 0.26,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.sqCorners[1].x,
        y1: cc.sqCorners[1].y,
        x2: cc.sqCorners[3].x,
        y2: cc.sqCorners[3].y,
        color: P.blue,
        width: 0.95,
        alpha: 0.68,
        fadeAfter: 4.1,
        fadeTo: 0.1,
      });
      push({
        id: `${prefix}-m1`,
        step: 3,
        t0: tOffset + 0.18,
        t1: tOffset + 0.3,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.midpoints[0].x,
        y1: cc.midpoints[0].y,
        x2: cc.midpoints[2].x,
        y2: cc.midpoints[2].y,
        color: P.teal,
        width: 1.0,
        dash: [4, 3],
        alpha: 0.78,
        fadeAfter: 4.1,
        fadeTo: 0.12,
      });
      push({
        id: `${prefix}-m2`,
        step: 3,
        t0: tOffset + 0.2,
        t1: tOffset + 0.32,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.midpoints[1].x,
        y1: cc.midpoints[1].y,
        x2: cc.midpoints[3].x,
        y2: cc.midpoints[3].y,
        color: P.teal,
        width: 1.0,
        dash: [4, 3],
        alpha: 0.78,
        fadeAfter: 4.1,
        fadeTo: 0.12,
      });
      cc.midpoints.forEach((m, i) => {
        push({
          id: `${prefix}-tpt-${i}`,
          step: 3,
          t0: tOffset + 0.24,
          t1: tOffset + 0.34,
          layer: 'cutcircle',
          type: 'dot',
          x: m.x,
          y: m.y,
          r: 2.8,
          color: P.red,
          fadeAfter: 4.1,
          fadeTo: 0.2,
        });
      });
      for (let i = 0; i < 4; i++) {
        const a = cc.octCorners[(2 * i + 7) % 8], b = cc.octCorners[2 * i];
        push({
          id: `${prefix}-oct-${i}`,
          step: 3,
          t0: tOffset + 0.28 + i * 0.04,
          t1: tOffset + 0.32 + i * 0.04,
          layer: 'cutcircle',
          type: 'line',
          x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          color: P.red,
          width: 1.35,
          alpha: 0.85,
          fadeAfter: 4.1,
          fadeTo: 0.15,
        });
      }
      const arcs = isTop ? cylTopArcs : cylBotArcs;
      const lr = (pts) => (pts.length > 1 && pts[0].x > pts[pts.length - 1].x ? pts.slice().reverse() : pts);
      const topVisible = isTop && cam.eyeY > cyl.h;
      const edgeOn = isTop && Math.abs(cam.eyeY - cyl.h) < 1e-7;
      if (!edgeOn)
        push({
          id: `${prefix}-ell-back`,
          step: 3,
          t0: tOffset + 0.4,
          t1: tOffset + 0.54,
          layer: topVisible ? 'final' : 'hidden',
          type: 'polyline',
          points: lr(arcs.back),
          color: topVisible ? P.graphite : P.graphiteSoft,
          width: topVisible ? 2.15 : 1.15,
          dash: topVisible ? null : [5, 5],
          roughness: 0.35,
        });
      push({
        id: `${prefix}-ell-front`,
        step: 3,
        t0: tOffset + 0.42,
        t1: tOffset + 0.56,
        layer: 'final',
        type: 'polyline',
        points: edgeOn ? [arcs.left, arcs.right] : lr(arcs.front),
        color: P.graphite,
        width: 2.25,
        roughness: 0.38,
      });
    };

    addCutCircleOps(cylBot, 'gc-cbot', 0.0, false);
    addCutCircleOps(cylTop, 'gc-ctop', 0.34, true);

    push({
      id: 'gc-cyl-side-l',
      step: 3,
      t0: 0.82,
      t1: 0.96,
      layer: 'final',
      type: 'line',
      x1: cylTop.leftTangent.x,
      y1: cylTop.leftTangent.y,
      x2: cylBot.leftTangent.x,
      y2: cylBot.leftTangent.y,
      color: P.graphite,
      width: 2.25,
    });
    push({
      id: 'gc-cyl-side-r',
      step: 3,
      t0: 0.84,
      t1: 0.98,
      layer: 'final',
      type: 'line',
      x1: cylTop.rightTangent.x,
      y1: cylTop.rightTangent.y,
      x2: cylBot.rightTangent.x,
      y2: cylBot.rightTangent.y,
      color: P.graphite,
      width: 2.25,
    });
    push({
      id: 'gc-cut-lbl',
      step: 3,
      t0: 0.58,
      t1: 0.96,
      layer: 'cutcircle',
      type: 'label',
      x: Math.min(915, cylTop.center.x + 8),
      y: cylTop.center.y - 36,
      align: 'center',
      color: P.blue,
      text: '割圆法：方框 → 切角 → 椭圆',
      fadeAfter: 4.1,
      fadeTo: 0.35,
    });

    // -------------------------------------------------------------------------
    // STEP 2: 穿插主体与两点透视射线 (Primary structure first: VP rays -> pillar -> beam -> seams)
    // -------------------------------------------------------------------------
    const drawVPRays = (edgeList, prefix, tBase) => {
      edgeList.forEach((e, idx) => {
        if (e.axis === 'y') return;
        const targetVP = e.axis === 'x' ? cam.vpR : cam.vpL;
        const distA = Math.hypot(e.a.x - targetVP.x, e.a.y - targetVP.y);
        const distB = Math.hypot(e.b.x - targetVP.x, e.b.y - targetVP.y);
        const nearPt = distA > distB ? e.a : e.b;
        push({
          id: `${prefix}-ray-${idx}`,
          step: 2,
          t0: tBase + (idx % 4) * 0.03,
          t1: tBase + 0.26,
          layer: 'perspective',
          type: 'line',
          x1: nearPt.x,
          y1: nearPt.y,
          ...rayEnd(nearPt, targetVP),
          color: P.teal,
          width: 0.85,
          alpha: 0.34,
          roughness: 0.15,
          fadeAfter: 4.15,
          fadeTo: 0.15,
        });
      });
    };
    drawVPRays(vBox.edges, 'gc-vp-v', 0.0);
    const cylRayStarts = [
      { pt: cylTop.sqCorners[0], vp: cam.vpL },
      { pt: cylTop.sqCorners[1], vp: cam.vpL },
      { pt: cylBot.sqCorners[0], vp: cam.vpR },
      { pt: cylBot.sqCorners[3], vp: cam.vpR },
    ];
    cylRayStarts.forEach((r, i) => {
      push({
        id: `gc-vp-c-${i}`,
        step: 2,
        t0: 0.08 + i * 0.03,
        t1: 0.3,
        layer: 'perspective',
        type: 'line',
        x1: r.pt.x,
        y1: r.pt.y,
        ...rayEnd(r.pt, r.vp),
        color: P.teal,
        width: 0.78,
        alpha: 0.28,
        roughness: 0.15,
        fadeAfter: 4.15,
        fadeTo: 0.11,
      });
    });

    const near = beamParts.leftPart,
      far = beamParts.rightPart;
    const nearMask = PE.hull(near.p),
      pillarMask = PE.hull(vBox.p);
    const parts = [
      { box: near, masks: [], cap: 'right', name: 'near' },
      { box: vBox, masks: [nearMask], name: 'pillar' },
      { box: far, masks: [pillarMask, nearMask], cap: 'left', name: 'far' },
    ];
    for (const { box, masks, cap, name } of parts) {
      box.edges.forEach((edge, i) => {
        if (edge.faces.includes(cap)) return;
        const spans = edge.visible ? PE.splitStroke(edge.a, edge.b, masks) : [edge];
        spans.forEach(({ a, b, visible }, j) => {
          if (Math.hypot(a.x - b.x, a.y - b.y) < 0.01) return;
          const id = 'gc-' + name + '-' + i + '-' + j;
          const stroke = {
            id,
            step: 2,
            t0: visible ? 0.36 : 0.22,
            t1: visible ? 0.68 : 0.44,
            layer: visible ? 'final' : 'hidden',
            type: 'line',
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            roughness: 0.28,
            width: visible ? (edge.isSilhouette ? 2.1 : 1.65) : 1,
            color: visible ? P.graphite : P.graphiteSoft,
            dash: visible ? null : [5, 5],
            alpha: visible ? 1 : 0.48,
          };
          push(stroke);
          if (visible && edge.isSilhouette) {
            const depth = (edge.a.depth + edge.b.depth) / 2;
            push({
              ...stroke,
              id: id + '-accent',
              step: 4,
              t0: 0,
              t1: 0.34,
              width: (2.55 * cam.dist) / depth,
              alpha: 0.65,
            });
          }
        });
      });
    }

    beamParts.innerPart.edges.forEach((e, i) => {
      if (e.axis === 'x') {
        push({
          id: `gc-h-in-${i}`,
          step: 2,
          t0: 0.34,
          t1: 0.56,
          layer: 'hidden',
          type: 'line',
          x1: e.a.x,
          y1: e.a.y,
          x2: e.b.x,
          y2: e.b.y,
          color: P.red,
          width: 1.15,
          dash: [4, 4],
          alpha: 0.62,
          roughness: 0.25,
        });
      }
    });

    const exposed = [];
    for (const [key, seam, beam] of [
      ['l', seams.leftSeam, near],
      ['r', seams.rightSeam, far],
    ]) {
      ['bottom', 'front', 'top', 'back'].forEach((face, i) => {
        const a = seam.q2[i],
          b = seam.q2[(i + 1) % 4];
        const visible = seam.visible && beam.faceVis[face];
        const line = {
          id: 'gc-seam-' + key + i,
          step: 2,
          t0: 0.68,
          t1: 0.92,
          type: 'line',
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          roughness: 0.16,
        };
        if (visible) {
          exposed.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          push({ ...line, id: line.id + '-edge', layer: 'final', color: P.graphite, width: 1.7 });
        }
        push({
          ...line,
          layer: 'hidden',
          color: P.red,
          width: visible ? 2.3 : 1.1,
          alpha: visible ? 1 : 0.48,
          dash: visible ? null : [4, 4],
        });
      });
    }

    const seamTopMid = exposed[exposed.length - 1];
    const lblX = seamTopMid.x - 92;
    const lblY = seamTopMid.y - 82;
    push({
      id: 'gc-seam-leader',
      step: 2,
      t0: 0.78,
      t1: 0.92,
      layer: 'hidden',
      type: 'polyline',
      points: [
        { x: seamTopMid.x, y: seamTopMid.y - 2 },
        { x: lblX + 18, y: lblY + 12 },
      ],
      color: P.red,
      width: 1.0,
      alpha: 0.72,
      fadeAfter: 4.4,
      fadeTo: 0.35,
    });
    push({
      id: 'gc-seam-lbl',
      step: 2,
      t0: 0.8,
      t1: 0.98,
      layer: 'hidden',
      type: 'label',
      x: lblX,
      y: lblY,
      align: 'center',
      color: P.red,
      text: '穿插交线（相贯口）',
      fadeAfter: 4.4,
      fadeTo: 0.62,
    });

    // -------------------------------------------------------------------------
    // STEP 4: 主次虚实与轻排线收尾 (Front-left-upper studio light matching "↖ 左上主光")
    // -------------------------------------------------------------------------
    const light = { x: -0.58, y: 0.92, z: 0.32 };
    for (const { box, masks, cap, name } of parts) {
      for (const face of box.faces) {
        if (!face.visible || face.key === cap) continue;
        const n = face.n;
        const intensity = Math.max(0, n.x * light.x + n.y * light.y + n.z * light.z);
        if (intensity >= 0.5) continue;
        push({
          id: 'gc-shade-' + name + face.key,
          step: 4,
          t0: 0.24,
          t1: 0.67,
          layer: 'shade',
          type: 'hatch',
          points: face.idx.map((k) => box.p[k]),
          masks,
          angle: -52,
          spacing: 6.5,
          color: P.graphite,
          alpha: 0.24 * (1 - intensity),
          width: 1,
        });
      }
    }
    // Shadow of the projecting beam on the lit pillar face. Project the
    // entire prism along -light, then restrict it to the receiving face.
    const cast = (p, axis, value) => {
      const t = (p[axis] - value) / light[axis];
      return cam.project({ x: p.x - t * light.x, y: p.y - t * light.y, z: p.z - t * light.z });
    };
    function faceShadow(id, source, receiver, key, axis, value, masks) {
      const face = receiver.faces.find((f) => f.key === key);
      if (!face.visible) return;
      push({
        id,
        step: 4,
        t0: 0.48,
        t1: 0.85,
        type: 'hatch',
        layer: 'shade',
        points: PE.hull(source.map((p) => cast(p, axis, value))),
        within: face.idx.map((i) => receiver.p[i]),
        masks,
        angle: -52,
        spacing: 5.8,
        color: P.graphite,
        alpha: 0.18,
        width: 1,
      });
    }
    faceShadow('gc-shadow-joint', near.verts, vBox, 'left', 'x', vB.x0, [nearMask]);
    const upper = vBox.verts.map((p) => ({ ...p, y: Math.max(hB.y1, p.y) }));
    faceShadow('gc-shadow-top', upper, far, 'top', 'y', hB.y1, [pillarMask, nearMask]);
    const cylinderMask = PE.hull(cylBot.circle.concat(cylTop.circle));
    const dark = cylBotArcs.front.filter((p) => {
      const surface = cylBot.circle3[cylBot.circle.indexOf(p)];
      return (surface.x-cyl.cx)*light.x + (surface.z-cyl.cz)*light.z <= 0;
    });
    if (dark.length >= 2)
      push({
        id: 'gc-shade-cyl',
        step: 4,
        t0: 0.42,
        t1: 0.8,
        layer: 'shade',
        type: 'hatch',
        angle: -86,
        spacing: 5.8,
        width: 1,
        color: P.graphite,
        alpha: 0.22,
        points: dark.concat(dark.map((p) => cylTop.circle[cylBot.circle.indexOf(p)]).reverse()),
      });

    const ground = (p) => cast(p, 'y', 0);
    const masks = [nearMask, pillarMask, PE.hull(far.p), cylinderMask];
    const cylinderVerts = cylBot.circle3.concat(cylTop.circle3);
    for (const verts of [vBox.verts, near.verts, far.verts, cylinderVerts]) {
      const points = PE.hull(verts.map(ground));
      push({
        id: 'gc-cast-' + masks.length,
        step: 4,
        t0: 0.56,
        t1: 0.96,
        layer: 'shade',
        type: 'hatch',
        points,
        masks: masks.slice(),
        angle: -3,
        spacing: 5.5,
        color: P.graphite,
        alpha: 0.2,
        width: 1,
      });
      masks.push(points);
    }

    // Table horizon plane faint line label
    push({
      id: 'gc-light-cue',
      step: 4,
      t0: 0.72,
      t1: 0.98,
      layer: 'shade',
      type: 'label',
      x: overall.minX - 38,
      y: overall.minY + 4,
      align: 'right',
      color: P.graphiteSoft,
      text: '↖ 左上主光',
    });

    const portion=n=>Math.round(n*100)+'%';
    ops.notes = {
      0:[{at:0,text:'先定视平线。圈点标出纸内的灭点，箭头指向纸外的灭点。延长退线时要朝真正的交点收拢。'}],
      1:[{at:1,text:'四个红点先定下、上、左、右。让外框四边刚好碰到它们。轮廓和框边接触的位置往往偏离框角。'},
        {at:1.42,text:'立柱占全组宽的 '+portion(vBounds.w/overall.w)+'。先量它到左界的距离，再找横梁上下沿。圆柱占位贴住两侧轮廓，稍后再画外切方框。'}],
      2:[{at:2,text:Math.abs(cam.eyeY-vB.y1)<1e-7?'立柱顶面正好压在视平线上。先找底角，沿竖棱往上推，不能靠顶面两组重合的线来定深度。':
          '先找立柱近角。沿两组退向交出对角，再沿竖线定下方四点。把横梁前上棱轻轻延伸到柱内。'},
        {at:2.62,text:'入口与出口在立柱的两个侧面上。过入口顶角沿梁的长棱延伸，与出口竖边相交。看红线，背后的部分画虚。'}],
      3:[{at:3,text:'先用外切方框的对角线找圆心投影。两个圆共用竖直母线，开口分别量。'+
        (cam.eyeY===cyl.h?'此时正对柱顶高度，上圆收到一条线上。':'看看方框的角比圆柱占位多伸出了多少。')}]
    };
    ops.practice = {
      bounds: overall,
      points: [
        [vBox.p[7], '立柱左前上角', '沿左前竖棱向上找顶角，再量它到画框上边的距离。'],
        [beamParts.leftPart.p[7], '横梁左端前上角', '先比横梁伸出立柱的长度，再比它离柱顶的高度。'],
        [vBox.p[2], '立柱右前下角', '沿竖直方向检查它与右前上角的对齐关系。'],
        [cylBot.rightTangent, '圆柱右侧底部切点', '沿最右侧母线向下找它与底部椭圆的接点。']
      ]
    };
    return layoutLabels(ops, [vBounds,hBounds,cBounds]);
  }

  // ===========================================================================
  // Lesson 2B: 割圆法画圆与椭圆专题放大 (Square -> Diagonals -> Tangents -> Octagon -> Smooth Ellipse)
  // ===========================================================================
  function cutGeometry(camParams) {
    // Fit the nearest bottom corner while keeping the horizon and both VPs coherent.
    const angle = (camParams.yawDeg * Math.PI) / 180;
    const closest = camParams.dist - 1.35 * (Math.sin(angle) + Math.cos(angle));
    const horizon = 410 - (camParams.eyeY - 0.15) * 76;
    const cam = PE.createCamera({
      ...camParams,
      subjectScale: Math.min(112, ((595 - horizon) * closest) / (camParams.eyeY * camParams.dist)),
      cx: 560,
      target: { x: 0, z: 0 },
      groundRefY: 410,
      eyeToPx: 76,
    });

    // Single large horizontal perspective square (shows foreshortening clearly!)
    const ccBot = PE.buildCuttingCircle(
      cam,
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      1.35,
    );
    // A second circle of equal radius, higher and closer to the horizon.
    const ccTop = PE.buildCuttingCircle(
      cam,
      { x: 0, y: upperRingHeight, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      1.35,
    );

    return { cam, ccBot, ccTop };
  }

  function buildCutCircleFocusOps(camParams) {
    const ops = [];
    const push = op => addStroke(ops, op);

    const { cam, ccBot, ccTop } = cutGeometry(camParams);
    // Horizon line reference
    push({
      id: 'cc-hl',
      step: 0,
      t0: 0.0,
      t1: 0.35,
      layer: 'perspective',
      type: 'line',
      x1: 36,
      y1: cam.horizonY,
      x2: 1084,
      y2: cam.horizonY,
      color: P.teal,
      width: 1.35,
      dash: [9, 5],
      alpha: 0.8,
    });
    push({
      id: 'cc-hl-lbl',
      step: 0,
      t0: 0.15,
      t1: 0.45,
      layer: 'perspective',
      type: 'label',
      x: 560,
      y: cam.horizonY - 14,
      align: 'center',
      color: P.teal,
      text: '视平线 HL（越接近视平线，椭圆越扁）',
    });

    // Measure three consecutive corners, then extend the missing two
    // sides back from their vanishing directions to the fourth corner.
    const [a,b,c,d]=ccBot.sqCorners;
    const known={step:0,layer:'viewfinder',color:P.blue};
    [a,b,c,d].forEach(({x,y},i)=>{
      const start=[.18,.25,.32,.86][i];
      push({...known,id:'cc-corner-'+i,type:'dot',x,y,r:i===3?5:3.6,
        color:i===3?P.red:P.blue,t0:start,t1:start+.08,fadeAfter:1.1,fadeTo:0});
    });
    push({...known,id:'cc-given',type:'polyline',points:[a,b,c],width:2,t0:.33,t1:.53});
    [[a,cam.vpR],[c,cam.vpL],[c,cam.vpR],[a,cam.vpL]].forEach(([pt, vp], i) => {
      push({
        id: `cc-ray-${i}`,
        step: 0,
        t0: 0.38 + i * 0.07,
        t1: 0.54 + i * 0.07,
        layer: 'perspective',
        type: 'line',
        x1: pt.x,
        y1: pt.y,
        ...rayEnd(pt, vp),
        color: vp===cam.vpR?P.blue:P.teal,
        width: 0.85,
        alpha: 0.54,
        roughness: 0.15,
      });
    });
    [c,a].forEach((from,i)=>push({...known,id:'cc-meet-'+i,type:'polyline',
      points:[from,d],width:2,t0:.66+i*.12,t1:.78+i*.12}));
    push({
      id: 'cc-lbl-0',
      step: 0,
      t0: 0.6,
      t1: 0.96,
      layer: 'viewfinder',
      type: 'label',
      x: Math.max(150, ccBot.sqCorners[0].x - 16),
      y: Math.max(110, ccBot.sqCorners[0].y - 6),
      align: 'right',
      color: P.blue,
      text: '① 量三个角，交出近角',
    });

    // Step 1: Diagonals & perspective center + midlines (4 exact tangent points)
    push({
      id: 'cc-d1',
      step: 1,
      t0: 0.0,
      t1: 0.28,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.sqCorners[0].x,
      y1: ccBot.sqCorners[0].y,
      x2: ccBot.sqCorners[2].x,
      y2: ccBot.sqCorners[2].y,
      color: P.blue,
      width: 1.4,
    });
    push({
      id: 'cc-d2',
      step: 1,
      t0: 0.18,
      t1: 0.46,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.sqCorners[1].x,
      y1: ccBot.sqCorners[1].y,
      x2: ccBot.sqCorners[3].x,
      y2: ccBot.sqCorners[3].y,
      color: P.blue,
      width: 1.4,
    });
    push({
      id: 'cc-center',
      step: 1,
      t0: 0.38,
      t1: 0.54,
      layer: 'cutcircle',
      type: 'dot',
      x: ccBot.center.x,
      y: ccBot.center.y,
      r: 4.5,
      ring: true,
      color: P.red,
    });
    push({
      id: 'cc-m1',
      step: 1,
      t0: 0.46,
      t1: 0.72,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.midpoints[0].x,
      y1: ccBot.midpoints[0].y,
      x2: ccBot.midpoints[2].x,
      y2: ccBot.midpoints[2].y,
      color: P.teal,
      width: 1.5,
      dash: [6, 4],
    });
    push({
      id: 'cc-m2',
      step: 1,
      t0: 0.58,
      t1: 0.84,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.midpoints[1].x,
      y1: ccBot.midpoints[1].y,
      x2: ccBot.midpoints[3].x,
      y2: ccBot.midpoints[3].y,
      color: P.teal,
      width: 1.5,
      dash: [6, 4],
    });
    ccBot.midpoints.forEach((m, i) => {
      push({
        id: `cc-mid-dot-${i}`,
        step: 1,
        t0: 0.74 + i * 0.04,
        t1: 0.96,
        layer: 'cutcircle',
        type: 'dot',
        x: m.x,
        y: m.y,
        r: 4.4,
        color: P.red,
      });
    });
    push({
      id: 'cc-lbl-1',
      step: 1,
      t0: 0.72,
      t1: 1.0,
      layer: 'cutcircle',
      type: 'label',
      x: 560,
      y: Math.min(638, Math.max(ccBot.sqCorners[2].y, ccBot.sqCorners[3].y) + 28),
      align: 'center',
      color: P.red,
      text: '② 对角线交点为圆心投影，过此点找 4 个切点',
    });

    // Step 2: Cut the 4 corners -> inscribed-tangent octagon (割圆法切角)
    push({
      id: 'cc-oct',
      step: 2,
      t0: 0.0,
      t1: 0.65,
      layer: 'cutcircle',
      type: 'polyline',
      closed: true,
      points: ccBot.octCorners,
      color: P.red,
      width: 2.25,
    });
    // Mark diagonal circle intersection points
    ccBot.diagCirclePts.forEach((pt, i) => {
      push({
        id: `cc-diag-pt-${i}`,
        step: 2,
        t0: 0.45 + i * 0.06,
        t1: 0.82,
        layer: 'cutcircle',
        type: 'dot',
        x: pt.x,
        y: pt.y,
        r: 3.6,
        color: P.teal,
      });
    });
    // Shaded cut corner triangles to make "cutting corners" unmistakable!
    const cutTris = [
      [ccBot.sqCorners[0], ccBot.octCorners[0], ccBot.octCorners[7]],
      [ccBot.sqCorners[1], ccBot.octCorners[1], ccBot.octCorners[2]],
      [ccBot.sqCorners[2], ccBot.octCorners[3], ccBot.octCorners[4]],
      [ccBot.sqCorners[3], ccBot.octCorners[5], ccBot.octCorners[6]],
    ];
    cutTris.forEach((tri, i) => {
      push({
        id: `cc-tri-${i}`,
        step: 2,
        t0: 0.25 + i * 0.08,
        t1: 0.72,
        layer: 'cutcircle',
        type: 'fill',
        points: tri,
        color: 'rgba(182, 64, 59, 0.14)',
      });
    });
    push({
      id: 'cc-lbl-2',
      step: 2,
      t0: 0.62,
      t1: 0.98,
      layer: 'cutcircle',
      type: 'label',
      x: Math.max(290, ccBot.sqCorners[3].x - 16),
      y: Math.min(615, ccBot.sqCorners[3].y + 4),
      align: 'right',
      color: P.red,
      text: '③ 外切八边形 · 切点在边上',
    });

    // Step 3: Smooth perspective ellipse inside octagon + avoid "pointy football" callout
    push({
      id: 'cc-ell-bot',
      step: 3,
      t0: 0.0,
      t1: 0.72,
      layer: 'final',
      type: 'polyline',
      closed: true,
      points: ccBot.circle,
      color: P.graphite,
      width: 3.0,
      roughness: 0.35,
    });
    // Emphasize rounded left/right ends
    [ccBot.leftTangent, ccBot.rightTangent].forEach((pt, i) => {
      push({
        id: `cc-end-ring-${i}`,
        step: 3,
        t0: 0.62,
        t1: 0.9,
        layer: 'final',
        type: 'dot',
        x: pt.x,
        y: pt.y,
        r: 2.5,
        ring: true,
        color: P.red,
      });
    });
    push({
      id: 'cc-lbl-3',
      step: 3,
      t0: 0.65,
      t1: 1.0,
      layer: 'final',
      type: 'label',
      x: Math.min(930, ccBot.rightTangent.x + 28),
      y: Math.min(585, ccBot.rightTangent.y + 4),
      color: P.red,
      text: '④ 两端圆转，切忌画尖',
    });

    // Step 4: Compare with a higher parallel circle (closer to HL -> flatter ellipse!)
    push({
      id: 'cc-v-axis',
      step: 4,
      t0: 0.0,
      t1: 0.28,
      layer: 'viewfinder',
      type: 'line',
      x1: ccTop.center.x,
      y1: ccTop.center.y - 24,
      x2: ccBot.center.x,
      y2: ccBot.center.y,
      color: P.red,
      width: 1.35,
      dash: [6, 4],
    });
    push({
      id: 'cc-sq-top',
      step: 4,
      t0: 0.16,
      t1: 0.44,
      layer: 'viewfinder',
      type: 'polyline',
      closed: true,
      points: ccTop.sqCorners,
      color: P.blue,
      width: 1.45,
      alpha: 0.72,
    });
    push({
      id: 'cc-oct-top',
      step: 4,
      t0: 0.32,
      t1: 0.56,
      layer: 'cutcircle',
      type: 'polyline',
      closed: true,
      points: ccTop.octCorners,
      color: P.red,
      width: 1.25,
      alpha: 0.65,
    });
    push({
      id: 'cc-ell-top',
      step: 4,
      t0: 0.48,
      t1: 0.82,
      layer: 'final',
      type: 'polyline',
      closed: cam.eyeY > upperRingHeight,
      points: cam.eyeY > upperRingHeight ? ccTop.circle : [ccTop.leftTangent, ccTop.rightTangent],
      color: P.graphite,
      width: 2.6,
      roughness: 0.35,
    });
    // Vertical tangent sides showing instant cylinder formation
    push({
      id: 'cc-side-l',
      step: 4,
      t0: 0.7,
      t1: 0.94,
      layer: 'final',
      type: 'line',
      x1: ccTop.leftTangent.x,
      y1: ccTop.leftTangent.y,
      x2: ccBot.leftTangent.x,
      y2: ccBot.leftTangent.y,
      color: P.graphite,
      width: 2.2,
    });
    push({
      id: 'cc-side-r',
      step: 4,
      t0: 0.74,
      t1: 0.98,
      layer: 'final',
      type: 'line',
      x1: ccTop.rightTangent.x,
      y1: ccTop.rightTangent.y,
      x2: ccBot.rightTangent.x,
      y2: ccBot.rightTangent.y,
      color: P.graphite,
      width: 2.2,
    });
    push({
      id: 'cc-lbl-4',
      step: 4,
      t0: 0.72,
      t1: 1.0,
      layer: 'final',
      type: 'label',
      x: Math.min(930, ccTop.rightTangent.x + 28),
      y: Math.max(82, ccTop.rightTangent.y),
      color: P.teal,
      text: '⑤ 近 HL → 更扁',
    });

    const bounds = PE.screenBounds(ccBot.sqCorners.concat(ccTop.sqCorners));
    // This circle is centered on the camera target. Its projected center
    // and its image's symmetry center share x, but differ along y. Measure
    // the gap on the rendered ring, independently of the diagonal crossing.
    const bottom = PE.screenBounds(ccBot.circle);
    const top = PE.screenBounds(ccTop.circle);
    const symmetry = {x:(bottom.minX+bottom.maxX)/2,y:(bottom.minY+bottom.maxY)/2};
    const offset = (symmetry.y-ccBot.center.y)/bottom.h;
    // Round sub-pixel projection noise away before displaying a half-tie.
    const percent = (Math.round(offset*1000+1e-9)/10).toFixed(1)+'%';
    const centers = {kind:'centers',circle:ccBot.circle,corners:ccBot.sqCorners,
      projected:ccBot.center,symmetry,bottom,offset,percent,
      description:'底面椭圆中心在圆心投影下方，间距为椭圆高度的 '+percent+'。'};
    const openings = [ccTop,ccBot].map(({circle},i)=>{
      const box = i ? bottom : top;
      const ratio = box.h/box.w;
      const label = (i?'下圆':'上圆')+' · '+(box.h<1e-7?'平视成线':(ratio*100).toFixed(1)+'%');
      return {circle,box,ratio,label};
    });
    ops.ellipses = {1:centers,3:centers,4:{kind:'openings',openings,
      description:'椭圆高度相对宽度的比例。'+openings.map(o=>o.label).join('，')+'。'}};
    ops.notes = {
      0:[{at:0,text:'先量连续三个角，轻连两边。蓝色辅助线退向右灭点，绿色辅助线退向左灭点。'},
        {at:.58,text:'从右角和左角分别沿对应退线往近处延伸。红点是交出的第四角。若近角太低，回查两组边的斜度。'}],
      1:[{at:1,text:'对角线交点 O 是圆心的投影。用它向两侧灭点连线找四个切点。'+centers.description}],
      2:[{at:2,text:'在原正方形里，圆周在半对角线约七成处。透视后这张图从 O 到右角应取 '+
        (100*Math.hypot(ccBot.diagCirclePts[2].x-ccBot.center.x,ccBot.diagCirclePts[2].y-ccBot.center.y)/
          Math.hypot(c.x-ccBot.center.x,c.y-ccBot.center.y)).toFixed(1)+'%。让切边擦过这个点，八边形的顶点留在圆外。'}],
      3:[{at:3,text:'顺着八个切点连圆弧，左右两端要圆转。椭圆上下边界的正中是 E。缩短视距，观察 O 和 E 的间距占比怎样变。'}],
      4:[{at:4,text:'用高除以宽来比较开口。两个圆一样大，上圆离视平线更近。'+
        (top.h<1e-7?'现在视点与柱顶等高，上圆收成了一条线。':'点「平视柱顶」，看上圆怎样收成一条线。')}]
    };
    ops.practice = {
      bounds,
      points: [
        [ccBot.sqCorners[3], '底面方框近角', '比较近角到左右两边的距离，再看下方留白。'],
        [ccBot.center, '底面圆心的投影', '用外框的两条对角线交叉检查。'],
        [ccBot.midpoints[2], '底面前边切点', '先定位圆心，再沿透视中线找到前边上的切点。'],
        [ccTop.rightTangent, '上圆最右点', '沿右侧母线向上找切点。视平线越接近上圆，椭圆越扁。']
      ]
    };
    return layoutLabels(ops, [bounds]);
  }

  global.GeoLessons = {
    'geo-combo': {
      id: 'geo-combo',
      columnHeight,
      title: '几何组合与两点透视',
      desc: '从取景框开始，先用两点透视立起主穿插方柱，再给右侧圆柱割圆。拖动画纸，观察同组棱线如何收向灭点。',
      isPerspective: true,
      defaultCam: { yawDeg: 40, eyeY: 3.15, dist: 11.4 },
      layers: [
        { id: 'viewfinder', label: '取景框与占位框', color: P.blue, defaultOn: true },
        { id: 'perspective', label: '视平线与灭点射线', color: P.teal, defaultOn: true },
        { id: 'cutcircle', label: '割圆法辅助构造', color: P.blue, defaultOn: true },
        { id: 'hidden', label: '内部虚线与穿插线', color: P.red, defaultOn: true },
        { id: 'final', label: '外轮廓主结构线', color: P.graphite, defaultOn: true },
        { id: 'shade', label: '明暗轻排线', color: '#6b737b', defaultOn: true },
      ],
      steps: [
        {
          title: '取景框与视平线',
          short: '定 HL 与左右灭点 VP1 / VP2',
          tip: '动笔前先用取景框确立画面范围，并标出与眼睛等高的视平线 HL。两点透视下这两组水平边分别收向左右两个灭点 VP1 与 VP2，所有竖边严格垂直。',
        },
        {
          title: '控制位置与比例',
          short: '拉出大框与各几何体占位',
          tip: '先定整组几何体的最高、最低、最左、最右四点，再切分立柱、横梁与右侧圆柱各自的矩形占位框和竖向中轴，确保构图不偏不挤。',
        },
        {
          title: '穿插主体与两点透视',
          short: '先主后次：射线收敛 + 相贯交线',
          tip: '先画主体方柱穿插：两组水平棱分别收向 VP1、VP2，竖棱一律从上往下拉直。用虚线交代被遮挡的背面与柱内穿透段，并用红笔标出横梁出入立柱面的“穿插交线”。',
        },
        {
          title: '割圆法画右侧圆柱',
          short: '方框 → 对角线 → 切角 → 椭圆',
          tip: '主体骨架立稳后再画配角圆柱：顶底面都在透视正方形里完成，连对角线定透视中心、找 4 个切点并切角，最后顺势拉出两侧竖母线与流畅椭圆。',
        },
        {
          title: '主次虚实与轻排线',
          short: '加重近实棱线，统一暗面',
          tip: '辅助线退淡，把最前方的轮廓棱线加重加实（近实远虚）。最后按左前上方主光给暗面与桌面投影铺一层单向轻排线，体量感就稳稳立住了。',
        },
      ],
      geometry: comboGeometry,
      build: buildGeoComboOps,
    },
    'cut-circle': {
      id: 'cut-circle',
      columnHeight: upperRingHeight,
      title: '割圆法画圆与椭圆专题',
      desc: '在透视方框里找切点，比较圆心的投影与椭圆中心。拖动视点高度，观察上下两个圆的开口变化。',
      isPerspective: true,
      defaultCam: { yawDeg: 36, eyeY: 2.55, dist: 10.6 },
      layers: [
        { id: 'viewfinder', label: '透视外方框与中轴', color: P.blue, defaultOn: true },
        { id: 'perspective', label: '视平线与灭点射线', color: P.teal, defaultOn: true },
        { id: 'cutcircle', label: '对角线、切点与切角', color: P.red, defaultOn: true },
        { id: 'final', label: '顺滑透视椭圆成稿', color: P.graphite, defaultOn: true },
      ],
      steps: [
        {
          title: '画透视正方形',
          short: '沿 VP1 / VP2 确定底面方框',
          tip: '画圆先画方：保证四条边严格收敛到左右灭点 VP1 / VP2，圆才不会飘出平面或歪斜。',
        },
        {
          title: '对角线与四切点',
          short: '区分圆心投影与椭圆中心',
          tip: '对角线交点是空间圆心的投影，通常与画面上的椭圆中心不同。过交点向两个灭点连线，与方框相交得到四个切点。',
        },
        {
          title: '切角成八边形',
          short: '红色三角示意“切掉的角”',
          tip: '切掉四角得到外切八边形。四个原边中点和四个对角线上的青绿色圆点是切点，八边形顶点都在圆外。',
        },
        {
          title: '连接成顺滑椭圆',
          short: '两端圆转，切忌橄榄球尖角',
          tip: '用流畅弧线擦过八边形的 8 个切点。尤其注意左右两端必须呈饱满圆弧转折，画成尖角是初学者最常见的误区。',
        },
        {
          title: '视平线对比（上下两圆）',
          short: '离视平线越近，椭圆越扁',
          tip: '两个圆在空间里一样大。上圆更靠近视平线，开口更窄。点「平视柱顶」，看看上圆如何收成一条线。',
        },
      ],
      geometry: cutGeometry,
      build: buildCutCircleFocusOps,
    },
  };
})(window);
