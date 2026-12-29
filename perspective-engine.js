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
    const subjectScale = params.subjectScale == null ? 155 : params.subjectScale;
    const f = subjectScale * dist; // scaled focal length
    const cx = params.cx == null ? 555 : params.cx;
    const target = params.target || { x: 0, z: 0 };
    // Screen horizon Y responds naturally to eyeY (higher eyeY raises HL on the sheet)
    const groundRefY = params.groundRefY == null ? 458 : params.groundRefY;
    const horizonY =
      params.horizonY != null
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
    const vpR = {
      x: sinY === 0 ? null : cx + f * (cosY / sinY),
      y: horizonY,
      label: 'VP2',
      parallel: sinY === 0,
    };
    const vpL = {
      x: cx - f * (sinY / Math.max(0.05, cosY)),
      y: horizonY,
      label: 'VP1',
    };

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
      {
        idx: [3, 2, 1, 0],
        n: { x: 0, y: -1, z: 0 },
        c: { x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 },
        key: 'bottom',
      },
      {
        idx: [4, 5, 6, 7],
        n: { x: 0, y: 1, z: 0 },
        c: { x: (x0 + x1) / 2, y: y1, z: (z0 + z1) / 2 },
        key: 'top',
      },
      {
        idx: [3, 7, 6, 2],
        n: { x: 0, y: 0, z: 1 },
        c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z1 },
        key: 'front',
      },
      {
        idx: [1, 5, 4, 0],
        n: { x: 0, y: 0, z: -1 },
        c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z0 },
        key: 'back',
      },
      {
        idx: [0, 4, 7, 3],
        n: { x: -1, y: 0, z: 0 },
        c: { x: x0, y: (y0 + y1) / 2, z: (z0 + z1) / 2 },
        key: 'left',
      },
      {
        idx: [2, 6, 5, 1],
        n: { x: 1, y: 0, z: 0 },
        c: { x: x1, y: (y0 + y1) / 2, z: (z0 + z1) / 2 },
        key: 'right',
      },
    ];

    const faceVis = {};
    for (const f of faces) {
      f.visible = dot(f.n, sub(cam.camPos, f.c)) > 0;
      faceVis[f.key] = f.visible;
    }

    const edgeDefs = [
      [0, 1, ['bottom', 'back'], 'x'],
      [1, 2, ['bottom', 'right'], 'z'],
      [3, 2, ['bottom', 'front'], 'x'],
      [0, 3, ['bottom', 'left'], 'z'],
      [4, 5, ['top', 'back'], 'x'],
      [5, 6, ['top', 'right'], 'z'],
      [7, 6, ['top', 'front'], 'x'],
      [4, 7, ['top', 'left'], 'z'],
      [4, 0, ['back', 'left'], 'y'],
      [5, 1, ['back', 'right'], 'y'],
      [6, 2, ['front', 'right'], 'y'],
      [7, 3, ['front', 'left'], 'y'],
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
      pt(-k, -1),
      pt(k, -1),
      pt(1, -k),
      pt(1, k),
      pt(k, 1),
      pt(-k, 1),
      pt(-1, k),
      pt(-1, -k),
    ];

    // Exact diagonal intersection points on the circle (distance 1/sqrt(2))
    const d = Math.SQRT1_2;
    const diagCirclePts3 = [pt(-d, -d), pt(d, -d), pt(d, d), pt(-d, d)];

    // Retain the eight construction contacts. On a horizontal ring, insert
    // exact side, near and far contacts between the regular stroke samples.
    // They depend only on the plan view, so both ends of a vertical cylinder
    // keep matching vertices, even as one passes through the horizon.
    const turn = 2 * Math.PI;
    const angles = Array.from({length:72},(_,i)=>i*turn/72);
    if (uAxis.y===0 && vAxis.y===0) {
      const eye = sub(cam.camPos,center);
      const x = dot(eye,uAxis), z = dot(eye,vAxis);
      const distance = Math.hypot(x,z);
      if (distance>r) {
        // At a tangent the radius is perpendicular to the sight line.
        const bearing = Math.atan2(z,x), offset = Math.acos(r/distance);
        const toward = { x:-Math.sin(cam.yaw), y:0, z:Math.cos(cam.yaw) };
        const nearest = Math.atan2(dot(toward,vAxis),dot(toward,uAxis));
        for (const angle of [bearing-offset,bearing+offset,nearest,nearest+Math.PI]) {
          const a = (angle+turn)%turn;
          if (!angles.some(b=>Math.min(Math.abs(a-b),turn-Math.abs(a-b))<1e-10)) angles.push(a);
        }
        angles.sort((a,b)=>a-b);
      }
    }
    const circle3 = angles.map(a=>pt(Math.cos(a),Math.sin(a)));

    const sqCorners = sqCorners3.map(cam.project);
    const midpoints = midpoints3.map(cam.project);
    const octCorners = octCorners3.map(cam.project);
    const diagCirclePts = diagCirclePts3.map(cam.project);
    const circle = circle3.map(cam.project);
    const center2 = cam.project(c3);

    // Left/right extrema anchor the vertical silhouette generators.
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
      circle3,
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
    const depth = (arc) => arc.reduce((sum, p) => sum + p.depth, 0) / arc.length;
    if (depth(pathA) < depth(pathB)) {
      return { front: pathA, back: pathB, left: circlePts[minIdx], right: circlePts[maxIdx] };
    }
    return { front: pathB, back: pathA, left: circlePts[minIdx], right: circlePts[maxIdx] };
  }

  // Project a 2D bounding box of a list of projected points
  function screenBounds(points) {
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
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
    if (vp.parallel) return { x: from.x + (distPx ?? 1120), y: from.y };
    const dx = vp.x - from.x;
    const dy = vp.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return from;
    if (distPx == null || distPx >= len) return { x: vp.x, y: vp.y };
    return { x: from.x + (dx / len) * distPx, y: from.y + (dy / len) * distPx };
  }

  // Convex silhouette in paper coordinates, counterclockwise in numeric x/y.
  function hull(points) {
    const sorted = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1 && side(out[out.length - 2], out[out.length - 1], p) <= 1e-8) out.pop();
        out.push(p);
      }
      return out.slice(0, -1);
    };
    return half(sorted).concat(half(sorted.reverse()));
  }

  function side(a, b, p) {
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  }

  function mix(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  // Split a stroke at the exact entry/exit parameters of a nearer convex mask.
  function splitStroke(a, b, masks) {
    let spans = [{ a, b, visible: true }];
    for (const mask of masks) {
      spans = spans.flatMap((span) => {
        if (!span.visible) return [span];
        const { a, b } = span;
        let lo = 0,
          hi = 1;
        for (let i = 0; i < mask.length; i++) {
          const u = mask[i],
            v = mask[(i + 1) % mask.length];
          const d = side(u, v, a),
            e = side(u, v, b);
          if (Math.max(d, e) <= 1e-7) return [span];
          if (d < 0) lo = Math.max(lo, d / (d - e));
          if (e < 0) hi = Math.min(hi, d / (d - e));
        }
        if (hi - lo < 1e-8) return [span];
        const start = mix(a, b, lo),
          end = mix(a, b, hi);
        const result = [{ a: start, b: end, visible: false }];
        if (lo > 1e-8) result.unshift({ a, b: start, visible: true });
        if (hi < 1 - 1e-8) result.push({ a: end, b, visible: true });
        return result;
      });
    }
    return spans;
  }

  // This lesson models a through joint only. Reject partial or flush joints.
  function requireThrough(v, h) {
    if (!(
      h.x0 < v.x0 &&
      v.x0 < v.x1 &&
      v.x1 < h.x1 &&
      v.y0 < h.y0 &&
      h.y0 < h.y1 &&
      h.y1 < v.y1 &&
      v.z0 < h.z0 &&
      h.z0 < h.z1 &&
      h.z1 < v.z1
    )) {
      throw new RangeError('Expected an X beam passing fully through the pillar');
    }
  }

  function computePiercingSeams(cam, vB, hB) {
    requireThrough(vB, hB);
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
    requireThrough(vB, hB);
    const makeSubBox = (xa, xb) =>
      buildBox(cam, { x0: xa, x1: xb, y0: hB.y0, y1: hB.y1, z0: hB.z0, z1: hB.z1 });
    return {
      leftPart: makeSubBox(hB.x0, vB.x0),
      innerPart: makeSubBox(vB.x0, vB.x1),
      rightPart: makeSubBox(vB.x1, hB.x1),
    };
  }

  global.PerspectiveEngine = {
    hull,
    splitStroke,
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
