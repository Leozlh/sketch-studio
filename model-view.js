// Independent triangle rendering of the exact solids used by the drawing lesson.
// No WebGL context, network, OBJ loader or external texture is needed.
(function (global) {
  'use strict';
  const S = global.StillLife;
  const rad = Math.PI / 180;
  const sun = [-0.58, 0.76, 0.29];
  const dot = (n) => n.x * sun[0] + n.y * sun[1] + n.z * sun[2];
  const tone = (n) => 0.63 + 0.32 * Math.max(0, dot(n)) + 0.08 * n.y;

  // Preserve the signed incidence through interpolation. Clamping it at
  // the vertices would turn the entire unlit half into a single flat gray.
  const windowDirection = { x: -.60, y: .785, z: -.15 };
  function floorPoint(p, fraction) {
    const { x, y, z } = windowDirection;
    return { x: p.x - fraction * p.y * x / y, y: 0, z: p.z - fraction * p.y * z / y };
  }
  const incidence = n => n.x * windowDirection.x + n.y * windowDirection.y + n.z * windowDirection.z;
  const smooth = v => {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  };
  function formLight(p, cosine, solid) {
    const { box, upright, column } = S.classroom;
    const contact = Math.exp(-Math.max(0, p.y - (solid === upright ? box.y1 : 0)) * 7);
    if (solid === box) return .36 + .31 * smooth((cosine + .60) / .45) + .32 * smooth(cosine / .78) - .055 * contact;
    // Broad window on the light side, subdued reflected light beyond the
    // core. Keep the bounce below the halftones, especially near the base.
    const lit = .36 + .64 * Math.pow(smooth((cosine + .09) / (solid === column ? .60 : .68)), .52);
    const bounce = .19 * smooth((-cosine - .045) / (solid === column ? .49 : .38));
    return lit + bounce - .105 * contact;
  }

  function windowLight(p, cosine, solid, sample) {
    const { upright, cross, box, obscures } = S.classroom;
    const light = formLight(p, cosine, solid);
    if (sample) { sample.cast = 0; sample.form = light; }
    if (cosine < -.14 || p.y < box.y1 - .001 || p.x > 2 || p.y > cross.base.y + cross.r) return light;
    const L = windowDirection;
    let blocked = 0;
    for (let i = -5; i <= 5; i++) {
      const source = { x: p.x + L.x * 10, y: p.y + L.y * 10, z: p.z + L.z * 10 + i * .18 };
      if ((solid !== upright && obscures(upright, p, source)) ||
          (solid !== cross && obscures(cross, p, source))) blocked++;
    }
    const cast = blocked / 11 * smooth((cosine + .14) / .27);
    if (sample) sample.cast = cast;
    return light - cast * Math.max(.105, light - .24);
  }

  function mesh(scene, value = tone) {
    const triangles = [];
    let solid = scene.solids[0];
    const tri = (a, b, c, n, m = n, l = n) =>
      triangles.push([
        { ...a, solid, t: value(n) },
        { ...b, t: value(m) },
        { ...c, t: value(l) },
      ]);
    const box = PerspectiveEngine.buildBox(scene.cam, solid);
    for (const { idx, n } of box.faces) {
      const [a, b, c, d] = idx.map((i) => box.verts[i]);
      tri(a, b, c, n);
      tri(a, c, d, n);
    }
    for (const s of scene.solids.slice(1)) {
      solid = s;
      const bottom = S.ring(s),
        top = S.ring(s, true);
      const slope = (s.r - s.tip) / s.h;
      const normal = (p) =>
        Object.fromEntries(
          ['x', 'y', 'z'].map((k) => [
            k,
            ((p[k] - s.base[k]) / s.r + slope * s.axis[k]) / Math.hypot(1, slope),
          ]),
        );
      const up = s.axis,
        down = { x: -up.x, y: -up.y, z: -up.z };
      for (let i = 1; i < bottom.length; i++) {
        const a = bottom[i - 1],
          b = bottom[i],
          c = top[i],
          d = top[i - 1],
          n = normal(a),
          m = normal(b);
        tri(a, b, c, n, m, m);
        if (s.tip) {
          tri(a, c, d, n, m, n);
          tri(top[0], c, d, up);
        }
        tri(bottom[0], a, b, down);
      }
    }
    return triangles;
  }

  // Interpolate reciprocal depth for the two-point view and linear depth
  // for the orthographic views. A depth test resolves both saddle curves.
  function raster(ctx, triangles, project, perspective, shade) {
    const { width: w, height: h } = ctx.canvas;
    const image = ctx.getImageData(0, 0, w, h),
      data = image.data;
    rasterize(triangles, project, perspective, w, h, shade, (index, t) => {
      data[4 * index + 3] = 255;
      data[4 * index] = 256 * t;
      data[4 * index + 1] = 247 * t + 6;
      data[4 * index + 2] = 232 * t + 16;
    });
    ctx.putImageData(image, 0, 0);
  }

  function rasterize(triangles, project, perspective, w, h, shade, write) {
    const sample = { cast: 0 };
    const z = new Float32Array(w * h).fill(-Infinity);
    for (const vertices of triangles) {
      const [a, b, c] = vertices.map((p) => {
        const q = project(p);
        return { ...q, z: perspective ? 1 / q.depth : -q.depth, t: p.t };
      });
      const ux = b.x - a.x,
        uy = b.y - a.y,
        vx = c.x - a.x,
        vy = c.y - a.y,
        det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-7) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
        y1 = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - a.x,
            dy = y + 0.5 - a.y;
          const u = (dx * vy - dy * vx) / det,
            v = (dy * ux - dx * uy) / det,
            r = 1 - u - v;
          if (Math.min(u, v, r) < -1e-7) continue;
          const index = y * w + x,
            depth = r * a.z + u * b.z + v * c.z;
          if (depth <= z[index]) continue;
          z[index] = depth;
          let t = perspective
            ? (r * a.t * a.z + u * b.t * b.z + v * c.t * c.z) / depth
            : r * a.t + u * b.t + v * c.t;
          if (shade && perspective) {
            const [A, B, C] = vertices;
            const i = r * a.z / depth, j = u * b.z / depth, k = v * c.z / depth;
            t = shade({
              x: A.x * i + B.x * j + C.x * k,
              y: A.y * i + B.y * j + C.y * k,
              z: A.z * i + B.z * j + C.z * k,
            }, t, A.solid, sample);
          }
          write(index, t, vertices[0].solid, sample.cast, sample.form);
        }
    }
  }

  function ortho(groups, yaw, pitch) {
    const u = Math.cos(yaw * rad),
      v = Math.sin(yaw * rad),
      a = Math.cos(pitch * rad),
      b = Math.sin(pitch * rad);
    const rotate = (p) => {
      const toward = -v * p.x + u * p.z;
      return { x: p.x * u + p.z * v, y: toward * b - p.y * a, depth: -toward * a - p.y * b };
    };
    const bounds = PerspectiveEngine.screenBounds(groups.flat().map(rotate));
    const k = Math.min(684 / bounds.w, 858 / bounds.h);
    return (p) => {
      const q = rotate(p);
      return {
        x: 400 + k * (q.x - (bounds.minX + bounds.maxX) / 2),
        y: 509 + k * (q.y - (bounds.minY + bounds.maxY) / 2),
        depth: q.depth,
      };
    };
  }

  function render(ctx, model, mode, yaw, pitch) {
    const { scene, triangles } = model,
      matched = mode === 'match';
    const classroom = matched && scene.solids[1] === S.classroom.upright;
    const project = matched ? scene.cam.project : ortho(scene.groups, yaw, pitch);
    const path = (ps, fill = false) => {
      ctx.beginPath();
      ps.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      if (fill) ctx.fill();
      else ctx.stroke();
    };
    const floor = (x, z) => project({ x, y: 0, z });
    const bg = ctx.createLinearGradient(0, 0, 0, 1060);
    bg.addColorStop(0, '#c0ced0');
    bg.addColorStop(1, '#edf1ed');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 800, 1060);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(45,78,81,.16)';
    if (matched || pitch > 0) {
      for (let i = -5; i <= 7; i++) {
        path([floor(i, -5), floor(i, 5)]);
        if (i <= 5) path([floor(-5, i), floor(7, i)]);
      }
      for (const g of [scene.groups[0], scene.groups[2]]) {
        ctx.fillStyle = 'rgba(40,61,67,.16)';
        path(PerspectiveEngine.hull(g.map((p) => classroom ? project(floorPoint(p, .72)) : floor(p.x + 0.32 * p.y, p.z - 0.18 * p.y))), true);
        ctx.fillStyle = 'rgba(17,43,46,.25)';
        path(PerspectiveEngine.hull(g.map((p) => classroom ? project(floorPoint(p, .13)) : floor(p.x + 0.045 * p.y, p.z - 0.025 * p.y))), true);
      }
    }
    ctx.strokeStyle = '#1f7876';
    ctx.lineWidth = 2.5;
    path([floor(-5, scene.solids[0].z1), floor(7, scene.solids[0].z1)]);
    if (classroom) raster(ctx, mesh(scene, incidence), project, true, windowLight);
    else raster(ctx, triangles, project, matched);
    if (mode === 'top') {
      const [b, cone] = scene.solids;
      const center = project({ x: (b.x0 + b.x1) / 2, y: b.y1, z: (b.z0 + b.z1) / 2 });
      const axis = project(cone.base);
      const side = project({ x: b.x1, y: b.y1, z: cone.base.z });
      ctx.strokeStyle = '#287973';
      ctx.setLineDash([7, 5]);
      path([floor(b.x0, b.z1), floor(b.x1, b.z1)]);
      path([side, axis]);
      ctx.setLineDash([]);
      ctx.strokeStyle = '#bb4936';
      path(S.ring(cone).map(project));
      for (const [p, color] of [
        [center, '#207670'],
        [axis, '#bb4936'],
      ]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.stroke();
      }
    }
  }

  function setup() {
    const dialog = document.getElementById('model-view'),
      canvas = dialog.querySelector('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const caption = dialog.querySelector('p');
    let model, mode, yaw, pitch, drag, frame;
    const draw = () => {
      frame = null;
      render(ctx, model, mode, yaw, pitch);
    };
    const describe = () => {
      for (const btn of dialog.querySelectorAll('[data-view]'))
        btn.setAttribute('aria-pressed', btn.dataset.view === mode);
      caption.textContent = {
        match: '与画纸共用相机。青线沿底座前沿，经过右侧圆柱的落地点。',
        front: '正视时，底座与圆柱底部都贴在同一条桌面线上。',
        top: '青点是底座中心，红点是锥心。红圈越过青色前沿的部分悬在外面。',
        orbit: '拖动旋转模型。网格是桌面，青线标出两个物体共同的前沿。',
      }[mode];
    };
    function select(view) {
      mode = view;
      [yaw, pitch] = { front: [0, 0], top: [0, 90], orbit: [-25, 24], match: [model.scene.cam.yawDeg, 20] }[
        mode
      ];
      describe();
      draw();
    }
    for (const btn of dialog.querySelectorAll('[data-view]')) btn.onclick = () => select(btn.dataset.view);
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    canvas.onpointerdown = (e) => {
      if (drag || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
    };
    canvas.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (mode !== 'orbit') {
        mode = 'orbit';
        describe();
      }
      yaw = drag.yaw + (e.clientX - drag.x) * 0.5;
      pitch = Math.max(0, Math.min(90, drag.pitch - (e.clientY - drag.y) * 0.4));
      frame ??= requestAnimationFrame(draw);
    };
    canvas.onlostpointercapture = () => {
      drag = null;
    };
    dialog.onclose = () => {
      drag = null;
      cancelAnimationFrame(frame);
      frame = null;
      model = null;
    };
    return (params, pierce) => {
      const scene = S.scene(params, pierce);
      model = { scene, triangles: mesh(scene) };
      dialog.showModal();
      select('match');
    };
  }
  global.ModelView = { mesh, raster, rasterize, windowLight, formLight, incidence, floorPoint, ortho, render, setup };
})(window);
