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

  // ===========================================================================
  // Lesson 2A: 几何组合全流程（两点透视 + 穿插体 + 割圆圆柱）
  // ===========================================================================
  function buildGeoComboOps(camParams) {
    const ops = [];
    const push = (op) => ops.push(op);

    // Classic balanced 2-point perspective where both VP1 & VP2 are clearly readable
    const cam = PE.createCamera({
      yawDeg: camParams.yawDeg,
      eyeY: camParams.eyeY,
      dist: camParams.dist,
      subjectScale: 96,
      cx: 548,
      target: { x: 0.35, y: 1.05, z: -0.05 },
      groundRefY: 422,
      eyeToPx: 76,
    });

    // Scene solids in world space (Y=0 is tabletop)
    // 1) Upright pillar box (穿插主体立柱)
    const vB = { x0: -0.68, x1: 0.56, y0: 0, y1: 2.55, z0: -0.6, z1: 0.6 };
    // 2) Horizontal piercing beam along X (穿插横梁)
    const hB = { x0: -1.55, x1: 1.45, y0: 0.85, y1: 1.56, z0: -0.32, z1: 0.32 };
    // 3) Upright cylinder placed front-right (完整割圆法圆柱体)
    const cyl = { cx: 1.88, cz: 0.52, r: 0.64, h: 1.88 };

    const vBox = PE.buildBox(cam, vB);
    const beamParts = PE.splitBeamAlongX(cam, vB, hB);
    const seams = PE.computePiercingSeams(cam, vB, hB);

    const cylBot = PE.buildCuttingCircle(
      cam,
      { x: cyl.cx, y: 0, z: cyl.cz },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      cyl.r
    );
    const cylTop = PE.buildCuttingCircle(
      cam,
      { x: cyl.cx, y: cyl.h, z: cyl.cz },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      cyl.r
    );
    const cylBotArcs = PE.splitHorizontalCircleFrontBack(cylBot.circle);
    const cylTopArcs = PE.splitHorizontalCircleFrontBack(cylTop.circle);

    // Collect projected scene corners to drive the true viewfinder & positioning boxes
    const allPts = vBox.p
      .concat(beamParts.leftPart.p)
      .concat(beamParts.rightPart.p)
      .concat(cylBot.sqCorners)
      .concat(cylTop.sqCorners);
    const overall = PE.screenBounds(allPts);
    const vBounds = PE.screenBounds(vBox.p);
    const hBounds = PE.screenBounds(beamParts.leftPart.p.concat(beamParts.rightPart.p));
    const cBounds = PE.screenBounds(cylBot.sqCorners.concat(cylTop.sqCorners));

    // Clamp visible VP marker coordinates to sheet edges so off-sheet VPs show clean directional cue
    const vpOnSheet = (vp) => {
      const clampedX = Math.max(46, Math.min(1074, vp.x));
      const isClamped = Math.abs(clampedX - vp.x) > 1;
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

    // Viewfinder outer rectangle
    push({
      id: 'gc-vf-rect',
      step: 0,
      t0: 0.0,
      t1: 0.42,
      layer: 'viewfinder',
      type: 'rect',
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
      [[vfX, vfY + br], [vfX, vfY], [vfX + br, vfY]],
      [[vfX + vfW - br, vfY], [vfX + vfW, vfY], [vfX + vfW, vfY + br]],
      [[vfX, vfY + vfH - br], [vfX, vfY + vfH], [vfX + br, vfY + vfH]],
      [[vfX + vfW - br, vfY + vfH], [vfX + vfW, vfY + vfH], [vfX + vfW, vfY + vfH - br]],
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

    // Vanishing points VP1 & VP2
    push({
      id: 'gc-vp1-dot',
      step: 0,
      t0: 0.72,
      t1: 0.94,
      layer: 'perspective',
      type: 'dot',
      x: vpLVis.x,
      y: vpLVis.y,
      r: 4.5,
      ring: true,
      color: P.teal,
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
      id: 'gc-vp2-dot',
      step: 0,
      t0: 0.76,
      t1: 0.96,
      layer: 'perspective',
      type: 'dot',
      x: vpRVis.x,
      y: vpRVis.y,
      r: 4.5,
      ring: true,
      color: P.teal,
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
    // Overall composite bounding box inside viewfinder
    push({
      id: 'gc-ov-box',
      step: 1,
      t0: 0.0,
      t1: 0.34,
      layer: 'viewfinder',
      type: 'rect',
      x: overall.minX - 6,
      y: overall.minY - 6,
      w: overall.w + 12,
      h: overall.h + 12,
      color: P.blue,
      width: 1.25,
      dash: [6, 4],
      alpha: 0.72,
      fadeAfter: 3.1,
      fadeTo: 0.14,
    });
    // Vertical pillar bounding box
    push({
      id: 'gc-pos-pillar',
      step: 1,
      t0: 0.22,
      t1: 0.5,
      layer: 'viewfinder',
      type: 'rect',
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
    push({
      id: 'gc-pos-beam',
      step: 1,
      t0: 0.38,
      t1: 0.64,
      layer: 'viewfinder',
      type: 'rect',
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
    push({
      id: 'gc-pos-cyl',
      step: 1,
      t0: 0.52,
      t1: 0.78,
      layer: 'viewfinder',
      type: 'rect',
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
    // Cylinder vertical axis line (crucial for perpendicular ellipse major axes!)
    push({
      id: 'gc-cyl-axis',
      step: 1,
      t0: 0.64,
      t1: 0.88,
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
      text: '定最高、最低、最左、最右点 → 控制各体块占位比例与遮挡',
      fadeAfter: 2.1,
      fadeTo: 0,
    });

    // -------------------------------------------------------------------------
    // STEP 2: 割圆法画圆与透视椭圆 (True 3D square -> diagonals -> midlines -> octagon -> ellipse)
    // -------------------------------------------------------------------------
    const addCutCircleOps = (cc, prefix, tOffset, isTop) => {
      // 1. Perspective square enclosing the circle
      push({
        id: `${prefix}-sq`,
        step: 2,
        t0: tOffset,
        t1: tOffset + 0.18,
        layer: 'cutcircle',
        type: 'polyline',
        closed: true,
        points: cc.sqCorners,
        color: P.blue,
        width: 1.35,
        alpha: 0.88,
        fadeAfter: 4.1,
        fadeTo: 0.16,
      });
      // 2. Diagonals to find perspective center
      push({
        id: `${prefix}-d1`,
        step: 2,
        t0: tOffset + 0.1,
        t1: tOffset + 0.22,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.sqCorners[0].x, y1: cc.sqCorners[0].y,
        x2: cc.sqCorners[2].x, y2: cc.sqCorners[2].y,
        color: P.blue,
        width: 0.95,
        alpha: 0.68,
        fadeAfter: 4.1,
        fadeTo: 0.1,
      });
      push({
        id: `${prefix}-d2`,
        step: 2,
        t0: tOffset + 0.14,
        t1: tOffset + 0.26,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.sqCorners[1].x, y1: cc.sqCorners[1].y,
        x2: cc.sqCorners[3].x, y2: cc.sqCorners[3].y,
        color: P.blue,
        width: 0.95,
        alpha: 0.68,
        fadeAfter: 4.1,
        fadeTo: 0.1,
      });
      // 3. Perspective midlines defining the 4 tangent points
      push({
        id: `${prefix}-m1`,
        step: 2,
        t0: tOffset + 0.18,
        t1: tOffset + 0.3,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.midpoints[0].x, y1: cc.midpoints[0].y,
        x2: cc.midpoints[2].x, y2: cc.midpoints[2].y,
        color: P.teal,
        width: 1.0,
        dash: [4, 3],
        alpha: 0.78,
        fadeAfter: 4.1,
        fadeTo: 0.12,
      });
      push({
        id: `${prefix}-m2`,
        step: 2,
        t0: tOffset + 0.2,
        t1: tOffset + 0.32,
        layer: 'cutcircle',
        type: 'line',
        x1: cc.midpoints[1].x, y1: cc.midpoints[1].y,
        x2: cc.midpoints[3].x, y2: cc.midpoints[3].y,
        color: P.teal,
        width: 1.0,
        dash: [4, 3],
        alpha: 0.78,
        fadeAfter: 4.1,
        fadeTo: 0.12,
      });
      // 4 tangent dots
      cc.midpoints.forEach((m, i) => {
        push({
          id: `${prefix}-tpt-${i}`,
          step: 2,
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
      // 4. Cut the 4 corners -> inscribed-tangent octagon (割圆法切角)
      push({
        id: `${prefix}-oct`,
        step: 2,
        t0: tOffset + 0.28,
        t1: tOffset + 0.44,
        layer: 'cutcircle',
        type: 'polyline',
        closed: true,
        points: cc.octCorners,
        color: P.red,
        width: 1.35,
        alpha: 0.85,
        fadeAfter: 4.1,
        fadeTo: 0.15,
      });
      // 5. Smooth projected ellipse (split front/back for top/bottom realism)
      const arcs = isTop ? cylTopArcs : cylBotArcs;
      push({
        id: `${prefix}-ell-back`,
        step: 2,
        t0: tOffset + 0.4,
        t1: tOffset + 0.54,
        layer: isTop ? 'final' : 'hidden',
        type: 'polyline',
        points: arcs.back,
        color: isTop ? P.graphite : P.graphiteSoft,
        width: isTop ? 2.15 : 1.15,
        dash: isTop ? null : [5, 5],
        roughness: 0.35,
      });
      push({
        id: `${prefix}-ell-front`,
        step: 2,
        t0: tOffset + 0.42,
        t1: tOffset + 0.56,
        layer: 'final',
        type: 'polyline',
        points: arcs.front,
        color: P.graphite,
        width: 2.25,
        roughness: 0.38,
      });
    };

    // Draw bottom ellipse first (wider/rounder because further below HL!), then top ellipse
    addCutCircleOps(cylBot, 'gc-cbot', 0.0, false);
    addCutCircleOps(cylTop, 'gc-ctop', 0.34, true);

    // Connect exact screen-space tangent vertical generators of the cylinder
    push({
      id: 'gc-cyl-side-l',
      step: 2,
      t0: 0.82,
      t1: 0.96,
      layer: 'final',
      type: 'line',
      x1: cylTop.leftTangent.x, y1: cylTop.leftTangent.y,
      x2: cylBot.leftTangent.x, y2: cylBot.leftTangent.y,
      color: P.graphite,
      width: 2.25,
    });
    push({
      id: 'gc-cyl-side-r',
      step: 2,
      t0: 0.84,
      t1: 0.98,
      layer: 'final',
      type: 'line',
      x1: cylTop.rightTangent.x, y1: cylTop.rightTangent.y,
      x2: cylBot.rightTangent.x, y2: cylBot.rightTangent.y,
      color: P.graphite,
      width: 2.25,
    });
    push({
      id: 'gc-cut-lbl',
      step: 2,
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
    // STEP 3: 穿插体与两点透视射线 (VP1/VP2 rays, solid pillar + piercing beam + seams)
    // -------------------------------------------------------------------------
    // Extend key edges straight toward VP1 / VP2 so students see exact convergence!
    const drawVPRays = (edgeList, prefix, tBase) => {
      edgeList.forEach((e, idx) => {
        if (e.axis === 'y') return;
        const targetVP = e.axis === 'x' ? cam.vpR : cam.vpL;
        const distA = Math.hypot(e.a.x - targetVP.x, e.a.y - targetVP.y);
        const distB = Math.hypot(e.b.x - targetVP.x, e.b.y - targetVP.y);
        const nearPt = distA > distB ? e.a : e.b;
        push({
          id: `${prefix}-ray-${idx}`,
          step: 3,
          t0: tBase + (idx % 4) * 0.03,
          t1: tBase + 0.26,
          layer: 'perspective',
          type: 'line',
          x1: nearPt.x,
          y1: nearPt.y,
          x2: targetVP.x,
          y2: targetVP.y,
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
    // Add rays from cylinder square corners too!
    const cylRayStarts = [
      { pt: cylTop.sqCorners[0], vp: cam.vpL },
      { pt: cylTop.sqCorners[1], vp: cam.vpL },
      { pt: cylBot.sqCorners[0], vp: cam.vpR },
      { pt: cylBot.sqCorners[3], vp: cam.vpR },
    ];
    cylRayStarts.forEach((r, i) => {
      push({
        id: `gc-vp-c-${i}`,
        step: 3,
        t0: 0.08 + i * 0.03,
        t1: 0.3,
        layer: 'perspective',
        type: 'line',
        x1: r.pt.x, y1: r.pt.y,
        x2: r.vp.x, y2: r.vp.y,
        color: P.teal,
        width: 0.78,
        alpha: 0.28,
        roughness: 0.15,
        fadeAfter: 4.15,
        fadeTo: 0.11,
      });
    });

    // Hidden back edges of vertical pillar (drawn lightly dashed first — 透视穿帮校验线)
    vBox.edges.forEach((e, i) => {
      if (e.visible) return;
      push({
        id: `gc-v-hid-${i}`,
        step: 3,
        t0: 0.22,
        t1: 0.44,
        layer: 'hidden',
        type: 'line',
        x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
        color: P.graphiteSoft,
        width: 1.15,
        dash: [5, 5],
        roughness: 0.35,
      });
    });

    // Hidden inner segment of the horizontal beam passing INSIDE the vertical pillar!
    beamParts.innerPart.edges.forEach((e, i) => {
      // Skip seam quads themselves (drawn separately in vermilion)
      if (e.axis === 'x') {
        push({
          id: `gc-h-in-${i}`,
          step: 3,
          t0: 0.34,
          t1: 0.56,
          layer: 'hidden',
          type: 'line',
          x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
          color: P.red,
          width: 1.15,
          dash: [4, 4],
          alpha: 0.62,
          roughness: 0.25,
        });
      }
    });

    // Solid outer segments of horizontal beam (left emerging + right emerging)
    const addBeamPartEdges = (part, prefix, t0) => {
      part.edges.forEach((e, i) => {
        if (!e.visible) {
          push({
            id: `${prefix}-h-${i}`,
            step: 3,
            t0: t0 + 0.04,
            t1: t0 + 0.22,
            layer: 'hidden',
            type: 'line',
            x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
            color: P.graphiteSoft,
            width: 1.05,
            dash: [5, 5],
            roughness: 0.3,
          });
        } else {
          push({
            id: `${prefix}-v-${i}`,
            step: 3,
            t0: t0,
            t1: t0 + 0.28,
            layer: 'final',
            type: 'line',
            x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
            color: P.graphite,
            width: e.isSilhouette ? 2.15 : 1.75,
            roughness: 0.45,
          });
        }
      });
    };
    addBeamPartEdges(beamParts.leftPart, 'gc-bl', 0.42);
    addBeamPartEdges(beamParts.rightPart, 'gc-br', 0.48);

    // Solid front edges of vertical pillar
    vBox.edges.forEach((e, i) => {
      if (!e.visible) return;
      push({
        id: `gc-v-vis-${i}`,
        step: 3,
        t0: 0.36,
        t1: 0.68,
        layer: 'final',
        type: 'line',
        x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
        color: P.graphite,
        width: e.isSilhouette ? 2.25 : 1.85,
        roughness: 0.48,
      });
    });

    // Exact piercing intersection seam loops (穿插交线) highlighted in vermilion red-lead!
    const drawSeam = (seam, id, t0) => {
      push({
        id: `${id}-fill`,
        step: 3,
        t0: t0,
        t1: t0 + 0.16,
        layer: 'hidden',
        type: 'fill',
        points: seam.q2,
        color: seam.visible ? 'rgba(182, 64, 59, 0.12)' : 'rgba(182, 64, 59, 0.05)',
      });
      push({
        id: `${id}-loop`,
        step: 3,
        t0: t0,
        t1: t0 + 0.24,
        layer: 'hidden',
        type: 'polyline',
        closed: true,
        points: seam.q2,
        color: P.red,
        width: seam.visible ? 2.5 : 1.45,
        dash: seam.visible ? null : [5, 4],
        roughness: 0.25,
      });
    };
    drawSeam(seams.leftSeam, 'gc-seam-l', 0.68);
    drawSeam(seams.rightSeam, 'gc-seam-r', 0.74);

    // Annotate intersection seam with clean offset + leader line
    const activeSeam = seams.leftSeam.visible ? seams.leftSeam : seams.rightSeam;
    const seamTopMid = {
      x: (activeSeam.q2[2].x + activeSeam.q2[3].x) * 0.5,
      y: (activeSeam.q2[2].y + activeSeam.q2[3].y) * 0.5,
    };
    const lblX = seamTopMid.x + (seams.leftSeam.visible ? -92 : 92);
    const lblY = seamTopMid.y - 82;
    push({
      id: 'gc-seam-leader',
      step: 3,
      t0: 0.78,
      t1: 0.92,
      layer: 'hidden',
      type: 'polyline',
      points: [
        { x: seamTopMid.x, y: seamTopMid.y - 2 },
        { x: lblX + (seams.leftSeam.visible ? 18 : -18), y: lblY + 12 },
      ],
      color: P.red,
      width: 1.0,
      alpha: 0.72,
      fadeAfter: 4.4,
      fadeTo: 0.35,
    });
    push({
      id: 'gc-seam-lbl',
      step: 3,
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
    // STEP 4: 主次虚实与轻排线收尾 (Line weight hierarchy + simple core shadow hatching)
    // -------------------------------------------------------------------------
    // Reinforce vertical front edge & piercing seam junction with crisp 2B/4B accents
    vBox.edges.forEach((e, i) => {
      if (!e.visible || !e.isSilhouette) return;
      push({
        id: `gc-acc-v-${i}`,
        step: 4,
        t0: 0.0,
        t1: 0.34,
        layer: 'final',
        type: 'line',
        x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
        color: P.graphite,
        width: 2.9,
        roughness: 0.52,
      });
    });

    // Pick whichever visible vertical face sits furthest to the right (away from upper-left light!)
    const pickRightmostFace = (box) => {
      const sideKeys = new Set(['front', 'back', 'left', 'right']);
      let best = null;
      let bestX = -Infinity;
      for (const f of box.faces) {
        if (!f.visible || !sideKeys.has(f.key)) continue;
        const avgX = f.idx.reduce((s, k) => s + box.p[k].x, 0) / f.idx.length;
        if (avgX > bestX) {
          bestX = avgX;
          best = f;
        }
      }
      return best;
    };

    const pillarShadowFace = pickRightmostFace(vBox);
    if (pillarShadowFace) {
      push({
        id: 'gc-shade-pillar-r',
        step: 4,
        t0: 0.24,
        t1: 0.62,
        layer: 'shade',
        type: 'hatch',
        points: pillarShadowFace.idx.map((k) => vBox.p[k]),
        angle: -52,
        spacing: 7.5,
        color: 'rgba(38, 42, 46, 0.21)',
        width: 1.0,
      });
    }

    // Shadow side of right beam end
    const bRightFace = beamParts.rightPart.faces.find((f) => f.key === 'right');
    const bRightShadow = bRightFace && bRightFace.visible ? bRightFace : pickRightmostFace(beamParts.rightPart);
    if (bRightShadow) {
      push({
        id: 'gc-shade-beam-r',
        step: 4,
        t0: 0.36,
        t1: 0.66,
        layer: 'shade',
        type: 'hatch',
        points: bRightShadow.idx.map((k) => beamParts.rightPart.p[k]),
        angle: -52,
        spacing: 6.2,
        color: 'rgba(38, 42, 46, 0.24)',
        width: 1.0,
      });
    }

    // Shadow side of left beam's lower-right visible face
    const bLeftShadow = pickRightmostFace(beamParts.leftPart);
    if (bLeftShadow) {
      push({
        id: 'gc-shade-beam-l',
        step: 4,
        t0: 0.38,
        t1: 0.64,
        layer: 'shade',
        type: 'hatch',
        points: bLeftShadow.idx.map((k) => beamParts.leftPart.p[k]),
        angle: -52,
        spacing: 6.8,
        color: 'rgba(38, 42, 46, 0.16)',
        width: 0.95,
      });
    }

    // Sort front rim left-to-right so cylinder core shadow ALWAYS sits on its true RIGHT half!
    const topL2R = cylTopArcs.front.slice().sort((a, b) => a.x - b.x);
    const botL2R = cylBotArcs.front.slice().sort((a, b) => a.x - b.x);
    const cylRightBand = [];
    const sStart = Math.floor(topL2R.length * 0.56);
    for (let i = sStart; i < topL2R.length; i++) cylRightBand.push(topL2R[i]);
    for (let i = botL2R.length - 1; i >= Math.floor(botL2R.length * 0.56); i--) cylRightBand.push(botL2R[i]);
    push({
      id: 'gc-shade-cyl',
      step: 4,
      t0: 0.42,
      t1: 0.8,
      layer: 'shade',
      type: 'hatch',
      points: cylRightBand,
      angle: -86,
      spacing: 5.8,
      color: 'rgba(38, 42, 46, 0.22)',
      width: 0.98,
    });

    // Subtle ground cast shadow to the right of the upright pillar and cylinder
    const pillarBaseRight = vBox.p.slice(0, 4).sort((a, b) => b.x - a.x);
    const shadowPts = [
      { x: pillarBaseRight[0].x, y: pillarBaseRight[0].y },
      { x: pillarBaseRight[1].x, y: pillarBaseRight[1].y },
      { x: pillarBaseRight[1].x + 92, y: pillarBaseRight[1].y + 12 },
      { x: pillarBaseRight[0].x + 98, y: pillarBaseRight[0].y + 4 },
    ];
    push({
      id: 'gc-cast-pillar',
      step: 4,
      t0: 0.56,
      t1: 0.92,
      layer: 'shade',
      type: 'hatch',
      points: shadowPts,
      angle: -3,
      spacing: 5.5,
      color: 'rgba(38, 42, 46, 0.17)',
      width: 1.0,
    });
    const cylShadowPts = [
      { x: cylBot.center.x + 8, y: cylBot.center.y + 8 },
      { x: cylBot.rightTangent.x, y: cylBot.rightTangent.y },
      { x: cylBot.rightTangent.x + 68, y: cylBot.rightTangent.y + 6 },
      { x: cylBot.rightTangent.x + 36, y: cylBot.rightTangent.y + 24 },
      { x: cylBot.center.x + 12, y: cylBot.center.y + 22 },
    ];
    push({
      id: 'gc-cast-cyl',
      step: 4,
      t0: 0.64,
      t1: 0.96,
      layer: 'shade',
      type: 'hatch',
      points: cylShadowPts,
      angle: -3,
      spacing: 5.5,
      color: 'rgba(38, 42, 46, 0.16)',
      width: 0.98,
    });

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

    return ops;
  }

  // ===========================================================================
  // Lesson 2B: 割圆法画圆与椭圆专题放大 (Square -> Diagonals -> Tangents -> Octagon -> Smooth Ellipse)
  // ===========================================================================
  function buildCutCircleFocusOps(camParams) {
    const ops = [];
    const push = (op) => ops.push(op);

    const cam = PE.createCamera({
      yawDeg: camParams.yawDeg,
      eyeY: camParams.eyeY,
      dist: camParams.dist,
      subjectScale: 112,
      cx: 560,
      target: { x: 0, y: 0.55, z: 0 },
      groundRefY: 410,
      eyeToPx: 76,
    });

    // Single large horizontal perspective square (shows foreshortening clearly!)
    const ccBot = PE.buildCuttingCircle(
      cam,
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      1.35
    );
    // Secondary smaller upper circle (closer to HL = flatter ellipse!)
    const ccTop = PE.buildCuttingCircle(
      cam,
      { x: 0, y: 1.35, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      1.35
    );

    // Horizon line reference
    push({
      id: 'cc-hl',
      step: 0,
      t0: 0.0,
      t1: 0.35,
      layer: 'perspective',
      type: 'line',
      x1: 36, y1: cam.horizonY, x2: 1084, y2: cam.horizonY,
      color: P.teal, width: 1.35, dash: [9, 5], alpha: 0.8,
    });
    push({
      id: 'cc-hl-lbl',
      step: 0,
      t0: 0.15,
      t1: 0.45,
      layer: 'perspective',
      type: 'label',
      x: 560, y: cam.horizonY - 14, align: 'center', color: P.teal,
      text: '视平线 HL（越接近视平线，椭圆越扁）',
    });

    // Step 0: Perspective Square + VP rays
    push({
      id: 'cc-sq-bot',
      step: 0, t0: 0.1, t1: 0.65,
      layer: 'viewfinder',
      type: 'polyline', closed: true, points: ccBot.sqCorners,
      color: P.blue, width: 2.0,
    });
    // Corner convergence rays to VP1/VP2
    [
      [ccBot.sqCorners[0], cam.vpR],
      [ccBot.sqCorners[3], cam.vpR],
      [ccBot.sqCorners[0], cam.vpL],
      [ccBot.sqCorners[1], cam.vpL],
    ].forEach(([pt, vp], i) => {
      push({
        id: `cc-ray-${i}`,
        step: 0, t0: 0.42 + i * 0.05, t1: 0.88,
        layer: 'perspective',
        type: 'line', x1: pt.x, y1: pt.y, x2: vp.x, y2: vp.y,
        color: P.teal, width: 0.85, alpha: 0.32, roughness: 0.15,
      });
    });
    push({
      id: 'cc-lbl-0',
      step: 0, t0: 0.6, t1: 0.96,
      layer: 'viewfinder',
      type: 'label',
      x: Math.max(150, ccBot.sqCorners[0].x - 16), y: Math.max(110, ccBot.sqCorners[0].y - 6),
      align: 'right', color: P.blue, text: '① 两点透视正方形',
    });

    // Step 1: Diagonals & perspective center + midlines (4 exact tangent points)
    push({
      id: 'cc-d1',
      step: 1, t0: 0.0, t1: 0.28,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.sqCorners[0].x, y1: ccBot.sqCorners[0].y,
      x2: ccBot.sqCorners[2].x, y2: ccBot.sqCorners[2].y,
      color: P.blue, width: 1.4,
    });
    push({
      id: 'cc-d2',
      step: 1, t0: 0.18, t1: 0.46,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.sqCorners[1].x, y1: ccBot.sqCorners[1].y,
      x2: ccBot.sqCorners[3].x, y2: ccBot.sqCorners[3].y,
      color: P.blue, width: 1.4,
    });
    push({
      id: 'cc-center',
      step: 1, t0: 0.38, t1: 0.54,
      layer: 'cutcircle',
      type: 'dot', x: ccBot.center.x, y: ccBot.center.y, r: 4.5, ring: true, color: P.red,
    });
    push({
      id: 'cc-m1',
      step: 1, t0: 0.46, t1: 0.72,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.midpoints[0].x, y1: ccBot.midpoints[0].y,
      x2: ccBot.midpoints[2].x, y2: ccBot.midpoints[2].y,
      color: P.teal, width: 1.5, dash: [6, 4],
    });
    push({
      id: 'cc-m2',
      step: 1, t0: 0.58, t1: 0.84,
      layer: 'cutcircle',
      type: 'line',
      x1: ccBot.midpoints[1].x, y1: ccBot.midpoints[1].y,
      x2: ccBot.midpoints[3].x, y2: ccBot.midpoints[3].y,
      color: P.teal, width: 1.5, dash: [6, 4],
    });
    ccBot.midpoints.forEach((m, i) => {
      push({
        id: `cc-mid-dot-${i}`,
        step: 1, t0: 0.74 + i * 0.04, t1: 0.96,
        layer: 'cutcircle',
        type: 'dot', x: m.x, y: m.y, r: 4.4, color: P.red,
      });
    });
    push({
      id: 'cc-lbl-1',
      step: 1, t0: 0.72, t1: 1.0,
      layer: 'cutcircle',
      type: 'label',
      x: 560, y: Math.min(638, Math.max(ccBot.sqCorners[2].y, ccBot.sqCorners[3].y) + 28),
      align: 'center', color: P.red,
      text: '② 对角线定中心（略偏后）→ 过中心得 4 切点',
    });

    // Step 2: Cut the 4 corners -> inscribed-tangent octagon (割圆法切角)
    push({
      id: 'cc-oct',
      step: 2, t0: 0.0, t1: 0.65,
      layer: 'cutcircle',
      type: 'polyline', closed: true, points: ccBot.octCorners,
      color: P.red, width: 2.25,
    });
    // Mark diagonal circle intersection points
    ccBot.diagCirclePts.forEach((pt, i) => {
      push({
        id: `cc-diag-pt-${i}`,
        step: 2, t0: 0.45 + i * 0.06, t1: 0.82,
        layer: 'cutcircle',
        type: 'dot', x: pt.x, y: pt.y, r: 3.6, color: P.teal,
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
        step: 2, t0: 0.25 + i * 0.08, t1: 0.72,
        layer: 'cutcircle',
        type: 'fill', points: tri, color: 'rgba(182, 64, 59, 0.14)',
      });
    });
    push({
      id: 'cc-lbl-2',
      step: 2, t0: 0.62, t1: 0.98,
      layer: 'cutcircle',
      type: 'label',
      x: Math.max(290, ccBot.sqCorners[3].x - 16), y: Math.min(615, ccBot.sqCorners[3].y + 4),
      align: 'right', color: P.red, text: '③ 切去四角得八边形（8 点贴圆弧）',
    });

    // Step 3: Smooth perspective ellipse inside octagon + avoid "pointy football" callout
    push({
      id: 'cc-ell-bot',
      step: 3, t0: 0.0, t1: 0.72,
      layer: 'final',
      type: 'polyline', closed: true, points: ccBot.circle,
      color: P.graphite, width: 3.0, roughness: 0.35,
    });
    // Emphasize rounded left/right ends
    [ccBot.leftTangent, ccBot.rightTangent].forEach((pt, i) => {
      push({
        id: `cc-end-ring-${i}`,
        step: 3, t0: 0.62, t1: 0.9,
        layer: 'final',
        type: 'dot', x: pt.x, y: pt.y, r: 2.5, ring: true, color: P.red,
      });
    });
    push({
      id: 'cc-lbl-3',
      step: 3, t0: 0.65, t1: 1.0,
      layer: 'final',
      type: 'label',
      x: Math.min(930, ccBot.rightTangent.x + 28), y: Math.min(585, ccBot.rightTangent.y + 4),
      color: P.red, text: '④ 两端圆转，切忌画尖',
    });

    // Step 4: Compare with a higher parallel circle (closer to HL -> flatter ellipse!)
    push({
      id: 'cc-v-axis',
      step: 4, t0: 0.0, t1: 0.28,
      layer: 'viewfinder',
      type: 'line',
      x1: ccBot.center.x, y1: ccBot.center.y,
      x2: ccTop.center.x, y2: ccTop.center.y - 24,
      color: P.red, width: 1.35, dash: [6, 4],
    });
    push({
      id: 'cc-sq-top',
      step: 4, t0: 0.16, t1: 0.44,
      layer: 'viewfinder',
      type: 'polyline', closed: true, points: ccTop.sqCorners,
      color: P.blue, width: 1.45, alpha: 0.72,
    });
    push({
      id: 'cc-oct-top',
      step: 4, t0: 0.32, t1: 0.56,
      layer: 'cutcircle',
      type: 'polyline', closed: true, points: ccTop.octCorners,
      color: P.red, width: 1.25, alpha: 0.65,
    });
    push({
      id: 'cc-ell-top',
      step: 4, t0: 0.48, t1: 0.82,
      layer: 'final',
      type: 'polyline', closed: true, points: ccTop.circle,
      color: P.graphite, width: 2.6, roughness: 0.35,
    });
    // Vertical tangent sides showing instant cylinder formation
    push({
      id: 'cc-side-l',
      step: 4, t0: 0.7, t1: 0.94,
      layer: 'final',
      type: 'line',
      x1: ccTop.leftTangent.x, y1: ccTop.leftTangent.y,
      x2: ccBot.leftTangent.x, y2: ccBot.leftTangent.y,
      color: P.graphite, width: 2.2,
    });
    push({
      id: 'cc-side-r',
      step: 4, t0: 0.74, t1: 0.98,
      layer: 'final',
      type: 'line',
      x1: ccTop.rightTangent.x, y1: ccTop.rightTangent.y,
      x2: ccBot.rightTangent.x, y2: ccBot.rightTangent.y,
      color: P.graphite, width: 2.2,
    });
    push({
      id: 'cc-lbl-4',
      step: 4, t0: 0.72, t1: 1.0,
      layer: 'final',
      type: 'label',
      x: Math.min(930, ccTop.rightTangent.x + 28), y: Math.max(82, ccTop.rightTangent.y),
      color: P.teal, text: '⑤ 近 HL → 更扁',
    });

    return ops;
  }

  global.GeoLessons = {
    'geo-combo': {
      id: 'geo-combo',
      title: '几何组合与两点透视',
      desc: '内置实时 3D→2D 两点透视数学引擎。从取景框出发，一步步完成定位、割圆法圆柱、十字穿插体与相贯交线。可拖动滑块或画布实时改变视角。',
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
          tip: '动笔前先用取景框确立画面范围，并标出与眼睛等高的视平线 HL。两点透视下所有水平边分别收向左右两个灭点 VP1 与 VP2，所有竖边严格垂直。',
        },
        {
          title: '控制位置与比例',
          short: '拉出大框与各几何体占位',
          tip: '先定整组几何体的最高、最低、最左、最右四点，再切分立柱、横梁与右侧圆柱各自的矩形占位框和竖向中轴，确保构图不偏不挤。',
        },
        {
          title: '割圆法画圆与椭圆',
          short: '方框 → 对角线 → 切角 → 椭圆',
          tip: '圆柱顶底面都在透视正方形里完成：连对角线定透视中心，过中心作透视中线标出 4 个切点，切掉四角得到八边形，再顺滑连接为椭圆（注意底面离视平线更远，更圆）。',
        },
        {
          title: '穿插体与两点透视',
          short: '射线收敛 + 内部线 + 相贯交线',
          tip: '所有棱边严格沿 VP1 / VP2 射线延伸。用虚线交代被遮挡的背面与柱内穿透段，并用红笔标出横梁出入立柱面的“穿插交线”，彻底厘清前后空间关系。',
        },
        {
          title: '主次虚实与轻排线',
          short: '加重近实棱线，统一暗面',
          tip: '辅助线退淡，把最前方的轮廓棱线加重加实（近实远虚）。最后按左上来光给右面与投影铺一层轻排线，几何穿插体的体量感就稳稳立住了。',
        },
      ],
      build: buildGeoComboOps,
    },
    'cut-circle': {
      id: 'cut-circle',
      title: '割圆法画圆与椭圆专题',
      desc: '放大演示“方中切圆”的标准步骤：为什么透视圆心比几何中心偏后？为什么椭圆两端不能画尖？拖动视平线高度可实时感受圆面扁平度变化。',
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
          short: '透视中心天然略偏后',
          tip: '连接两条对角线得到真实的透视圆心（注意它比前后中线略偏后，所以椭圆前半弧略饱满、后半弧略紧）。过圆心作透视中线得出 4 个切点。',
        },
        {
          title: '切角成八边形',
          short: '红色三角示意“切掉的角”',
          tip: '在四个角处按透视切去等比小三角（即切线割圆法），形成 8 个精确落在圆上的切点，为下一步画圆弧建立护栏。',
        },
        {
          title: '连接成顺滑椭圆',
          short: '两端圆转，切忌橄榄球尖角',
          tip: '用流畅弧线擦过八边形的 8 个切点。尤其注意左右两端必须呈饱满圆弧转折，画成尖角是初学者最常见的误区。',
        },
        {
          title: '视平线对比（上下两圆）',
          short: '离视平线越近，椭圆越扁',
          tip: '上方圆面与下方圆面在 3D 中完全等大，但因为上方圆更靠近视平线 HL，在画面上明显更扁。试着拖动右侧“视平线高度”滑块直接观察变化！',
        },
      ],
      build: buildCutCircleFocusOps,
    },
  };
})(window);
