/**
 * True 3D -> 2D Two-Point Perspective Projection & Solid Geometry Engine
 * - Vertical world edges always remain strictly vertical (classic 2-point perspective)
 * - Exact VP1 / VP2 computation on the horizon line (HL)
 * - True 3D cutting-circle (割圆法) square -> diagonals -> midlines -> octagon -> ellipse
 * - Exact front/back face culling and box-through-box piercing seam computation
 */
(function (global) {
  'use strict';

  function createCamera(params) {
    const yawDeg = params.yawDeg == null ? 38 : params.yawDeg;
    const yaw = (yawDeg * Math.PI) / 180;
    const eyeY = params.eyeY == null ? 2.95 : params.eyeY;
    // Dolly-zoom coupling: changing dist moves VPs dramatically while keeping the hero subject size steady
    const dist = params.dist == null ? 11.0 : params.dist;
    const baseDist = params.baseDist == null ? 11.0 : params.baseDist;
    const subjectScale = params.subjectScale == null ? 155 : params.subjectScale;
    const f = subjectScale * (dist / 1.0); // scaled focal length
    const cx = params.cx == null ? 555 : params.cx;
    const target = params.target || { x: 0, y: 1.05, z: 0 };
    // Screen horizon Y responds naturally to eyeY (higher eyeY raises HL on the sheet)
    const groundRefY = params.groundRefY == null ? 458 : params.groundRefY;
    const horizonY = params.horizonY != null
      ? params.horizonY
      : Math.max(78, Math.min(430, groundRefY - (eyeY - 0.15) * (params.eyeToPx || 92)));

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    // Camera position in world space (inverse of Y-rotation + translation)
    // In rotated coords, camera is at (0, eyeY, dist) looking down -Z
    const camPos = {
      x: target.x - dist * sinY,
      y: eyeY,
      z: target.z + dist * cosY,
    };

    function toCameraSpace(p) {
      const dx = p.x - target.x;
      const dy = p.y - eyeY;
      const dz = p.z - target.z;
      const rx = dx * cosY + dz * sinY;
      const rz = -dx * sinY + dz * cosY - dist; // negative in front of camera
      return { x: rx, y: dy, z: rz, depth: -rz };
    }

    function project(p) {
      const c = toCameraSpace(p);
      const d = Math.max(0.2, c.depth);
      const s = f / d;
      return {
        x: cx + c.x * s,
        y: horizonY - c.y * s,
        depth: c.depth,
      };
    }

    // Exact vanishing points on the horizon line!
    // World -X direction goes left-up on the horizon; world +Z goes right-up
    const vpLeftDir = { x: -cosY, y: 0, z: sinY }; // world -X in rotated space
    const vpRightDir = { x: sinY, y: 0, z: cosY }; // world +Z in rotated space
    // Wait: let's double check with world basis vectors directly:
    // +X = (1,0,0): rx = cosY, rz = -sinY -> depth = sinY -> screenX = cx + f * (cosY / sinY)
    // -Z = (0,0,-1): rx = -sinY, rz = -cosY -> depth = cosY -> screenX = cx - f * (sinY / cosY)
    const vpR = {
      x: cx + f * (cosY / Math.max(0.05, sinY)),
      y: horizonY,
      label: 'VP2',
    };
    const vpL = {
      x: cx - f * (sinY / Math.max(0.05, cosY)),
      y: horizonY,
      label: 'VP1',
    };

    // Keep baseDist available in case UI wants normalized zoom readout
    void baseDist;
    void vpLeftDir;
    void vpRightDir;

    return {
      yawDeg,
      yaw,
      eyeY,
      dist,
      f,
      cx,
      horizonY,
      target,
      camPos,
      project,
      vpL,
      vpR,
    };
  }

  // Helper: dot product & 3D math
  function sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  }

  function add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
  }

  function scale(v, s) {
    return { x: v.x * s, y: v.y * s, z: v.z * s };
  }

  function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  // Construct an axis-aligned 3D box and classify every edge as visible or hidden
  function buildBox(cam, bounds) {
    const { x0, x1, y0, y1, z0, z1 } = bounds;
    const verts = [
      { x: x0, y: y0, z: z0 }, // 0: L-B-back
      { x: x1, y: y0, z: z0 }, // 1: R-B-back
      { x: x1, y: y0, z: z1 }, // 2: R-B-front
      { x: x0, y: y0, z: z1 }, // 3: L-B-front
      { x: x0, y: y1, z: z0 }, // 4: L-T-back
      { x: x1, y: y1, z: z0 }, // 5: R-T-back
      { x: x1, y: y1, z: z1 }, // 6: R-T-front
      { x: x0, y: y1, z: z1 }, // 7: L-T-front
    ];
    const p = verts.map(cam.project);

    const faces = [
      { idx: [3, 2, 1, 0], n: { x: 0, y: -1, z: 0 }, c: { x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 }, key: 'bottom' },
      { idx: [4, 5, 6, 7], n: { x: 0, y: 1, z: 0 }, c: { x: (x0 + x1) / 2, y: y1, z: (z0 + z1) / 2 }, key: 'top' },
      { idx: [3, 7, 6, 2], n: { x: 0, y: 0, z: 1 }, c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z1 }, key: 'front' },
      { idx: [1, 5, 4, 0], n: { x: 0, y: 0, z: -1 }, c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z0 }, key: 'back' },
      { idx: [0, 4, 7, 3], n: { x: -1, y: 0, z: 0 }, c: { x: x0, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }, key: 'left' },
      { idx: [2, 6, 5, 1], n: { x: 1, y: 0, z: 0 }, c: { x: x1, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }, key: 'right' },
    ];

    const faceVis = {};
    for (const f of faces) {
      f.visible = dot(f.n, sub(cam.camPos, f.c)) > 0;
      faceVis[f.key] = f.visible;
    }

    const edgeDefs = [
      [0, 1, ['bottom', 'back'], 'x'],
      [1, 2, ['bottom', 'right'], 'z'],
      [2, 3, ['bottom', 'front'], 'x'],
      [3, 0, ['bottom', 'left'], 'z'],
      [4, 5, ['top', 'back'], 'x'],
      [5, 6, ['top', 'right'], 'z'],
      [6, 7, ['top', 'front'], 'x'],
      [7, 4, ['top', 'left'], 'z'],
      [0, 4, ['back', 'left'], 'y'],
      [1, 5, ['back', 'right'], 'y'],
      [2, 6, ['front', 'right'], 'y'],
      [3, 7, ['front', 'left'], 'y'],
    ];

    const edges = edgeDefs.map(([a, b, fKeys, axis]) => {
      const visible = faceVis[fKeys[0]] || faceVis[fKeys[1]];
      const isSilhouette = faceVis[fKeys[0]] !== faceVis[fKeys[1]];
      return {
        a3: verts[a],
        b3: verts[b],
        a: p[a],
        b: p[b],
        visible,
        isSilhouette,
        axis,
        faces: fKeys,
      };
    });

    return { verts, p, faces, faceVis, edges };
  }

  // Build exact 3D cutting-circle construction on any square plane defined by (center, uAxis, vAxis, radius)
  function buildCuttingCircle(cam, center, uAxis, vAxis, r) {
    const pt = (u, v) => add(center, add(scale(uAxis, u * r), scale(vAxis, v * r)));

    const c3 = center;
    const sqCorners3 = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
    const midpoints3 = [pt(0, -1), pt(1, 0), pt(0, 1), pt(-1, 0)];

    // Classic tangent octagon (割圆法切角):
    // Tangent lines at 45° diagonal circle points cut each square corner at t = sqrt(2) - 1 ≈ 0.41421
    const k = Math.SQRT2 - 1;
    const octCorners3 = [
      pt(-k, -1), pt(k, -1),
      pt(1, -k), pt(1, k),
      pt(k, 1), pt(-k, 1),
      pt(-1, k), pt(-1, -k),
    ];

    // Exact diagonal intersection points on the circle (distance 1/sqrt(2))
    const d = Math.SQRT1_2;
    const diagCirclePts3 = [pt(-d, -d), pt(d, -d), pt(d, d), pt(-d, d)];

    // Smooth projected circle (72 points)
    const circle3 = [];
    const segs = 72;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      circle3.push(pt(Math.cos(a), Math.sin(a)));
    }

    const sqCorners = sqCorners3.map(cam.project);
    const midpoints = midpoints3.map(cam.project);
    const octCorners = octCorners3.map(cam.project);
    const diagCirclePts = diagCirclePts3.map(cam.project);
    const circle = circle3.map(cam.project);
    const center2 = cam.project(c3);

    // Determine screen-space leftmost & rightmost points of the ellipse for tangent vertical generators
    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < circle.length; i++) {
      if (circle[i].x < circle[minIdx].x) minIdx = i;
      if (circle[i].x > circle[maxIdx].x) maxIdx = i;
    }

    return {
      center3: c3,
      center: center2,
      sqCorners,
      midpoints,
      octCorners,
      diagCirclePts,
      circle,
      leftTangent: circle[minIdx],
      rightTangent: circle[maxIdx],
      leftIdx: minIdx,
      rightIdx: maxIdx,
    };
  }

  // Extract front arc & back arc of a horizontal circle based on screen-space tangent points
  function splitHorizontalCircleFrontBack(circlePts) {
    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < circlePts.length; i++) {
      if (circlePts[i].x < circlePts[minIdx].x) minIdx = i;
      if (circlePts[i].x > circlePts[maxIdx].x) maxIdx = i;
    }
    const n = circlePts.length;
    const walk = (from, to) => {
      const arr = [];
      let i = from;
      while (true) {
        arr.push(circlePts[i]);
        if (i === to) break;
        i = (i + 1) % n;
      }
      return arr;
    };
    const pathA = walk(minIdx, maxIdx);
    const pathB = walk(maxIdx, minIdx);
    const avgYA = pathA.reduce((s, p) => s + p.y, 0) / pathA.length;
    const avgYB = pathB.reduce((s, p) => s + p.y, 0) / pathB.length;
    // Lower on screen (larger Y) is the closer front rim when viewed from above
    if (avgYA >= avgYB) {
      return { front: pathA, back: pathB, left: circlePts[minIdx], right: circlePts[maxIdx] };
    }
    return { front: pathB, back: pathA, left: circlePts[minIdx], right: circlePts[maxIdx] };
  }

  // Project a 2D bounding box of a list of projected points
  function screenBounds(points) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  }

  // Extend a ray from point `from` toward target `vp` by drawing fraction `t` or clipping to paper
  function rayTowardVP(from, vp, distPx) {
    const dx = vp.x - from.x;
    const dy = vp.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return from;
    if (distPx == null || distPx >= len) return { x: vp.x, y: vp.y };
    return { x: from.x + (dx / len) * distPx, y: from.y + (dy / len) * distPx };
  }

  // Intersection of an axis-aligned piercing horizontal beam along X through a vertical pillar
  // vertical bounds: vB, beam bounds: hB (must overlap in Y and Z, extend past vB in X)
  function computePiercingSeams(cam, vB, hB) {
    // Entry face on vertical pillar: left (x = vB.x0) and right (x = vB.x1)
    const makeQuad = (xConst, faceVisible) => {
      const q3 = [
        { x: xConst, y: hB.y0, z: hB.z0 },
        { x: xConst, y: hB.y0, z: hB.z1 },
        { x: xConst, y: hB.y1, z: hB.z1 },
        { x: xConst, y: hB.y1, z: hB.z0 },
      ];
      return {
        q3,
        q2: q3.map(cam.project),
        visible: faceVisible,
      };
    };

    const vBox = buildBox(cam, vB);
    return {
      leftSeam: makeQuad(vB.x0, vBox.faceVis.left),
      rightSeam: makeQuad(vB.x1, vBox.faceVis.right),
    };
  }

  // Split a beam along X into left outer segment, hidden inner segment, right outer segment
  function splitBeamAlongX(cam, vB, hB) {
    const makeSubBox = (xa, xb) => buildBox(cam, { x0: xa, x1: xb, y0: hB.y0, y1: hB.y1, z0: hB.z0, z1: hB.z1 });
    return {
      leftPart: makeSubBox(hB.x0, vB.x0),
      innerPart: makeSubBox(vB.x0, vB.x1),
      rightPart: makeSubBox(vB.x1, hB.x1),
    };
  }

  global.PerspectiveEngine = {
    createCamera,
    buildBox,
    buildCuttingCircle,
    splitHorizontalCircleFrontBack,
    screenBounds,
    rayTowardVP,
    computePiercingSeams,
    splitBeamAlongX,
  };
})(window);
