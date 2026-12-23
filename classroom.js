// Seated drawing mode for the final lesson. The room and board move independently, while
// the plaster study and the strokes use exactly the same camera projection.
window.Classroom = (() => {
  // Test light from several points on the window against the other solids.
  function windowLight(p, t, solid) {
    const { upright, cross, obscures } = StillLife;
    const light = Math.min(1, t) - .08 * Math.exp(-p.y * 5);
    if (p.y < upright.base.y - .001 || p.x > 2 || p.y > 4.8) return light;
    let shade = 0;
    for (const z of [.6, 2.6, 4.6]) {
      const source = { x: p.x - 6, y: p.y + 8, z: p.z + z };
      if ((solid !== upright && obscures(upright, p, source)) ||
          (solid !== cross && obscures(cross, p, source))) shade++;
    }
    return light * (1 - .116 * shade);
  }

  function placeModel(canvas, params, detailed) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const scene = StillLife.scene(params, true);
    const bounds = PerspectiveEngine.screenBounds(scene.groups.flat().map(scene.cam.project));
    const scale = Math.min(608 / bounds.w, 570 / bounds.h);
    const project = p => {
      const q = scene.cam.project(p);
      return { x: 430 + scale * (q.x - bounds.minX - bounds.w / 2),
        y: 655 + scale * (q.y - bounds.maxY), depth: q.depth };
    };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // The broad penumbra and the short contact shadow both start at y=0.
    for (const [offset, blur, alpha] of [[.55, 14, .32], [.1, 6, .4], [.012, 2, .63]]) {
      ctx.save();
      ctx.filter = 'blur(' + blur + 'px)';
      ctx.fillStyle = 'rgba(36,21,17,' + alpha + ')';
      for (const group of [scene.groups[0], scene.groups[2]]) {
        const hull = PerspectiveEngine.hull(group.map(p => project({
          x: p.x + offset * p.y, y: 0, z: p.z - .25 * offset * p.y
        })));
        ctx.beginPath();
        for (const p of hull) ctx.lineTo(p.x, p.y);
        ctx.fill();
      }
      ctx.restore();
    }
    const mesh = ModelView.mesh(scene);
    for (const tri of mesh) for (const p of tri) {
      // Warm left window, dim fill from the cloth at the base.
      p.t = Math.min(1, .47 + (p.t - .63) * 1.52 + .04 * Math.min(1, p.y));
    }
    ModelView.raster(ctx, mesh, project, true, detailed ? windowLight : null);
    return scene.groups.map(group => PerspectiveEngine.screenBounds(group.map(project)));
  }

  function setup(board, redraw) {
    const model = document.getElementById('plaster');
    const hand = document.getElementById('drawing-hand');
    const toggle = document.getElementById('classroom-toggle');
    let enabled = true, gestures = [], lightingTimer;
    const durations = [];
    const active = () => !toggle.hidden && enabled;
    const room = board.querySelector('.studio-room');
    const measure = document.getElementById('measuring-hand');
    let extents;
    function compare(time) {
      const step = Math.floor(time);
      measure.hidden = !glance || !active() || step > 4;
      if (measure.hidden) return;
      const { elapsed, rise, hold } = glance;
      const t = (elapsed - rise) / hold;
      // Let the eye settle before raising the pencil, then lower it before drawing.
      const u = Math.max(0, Math.min(1, t * 4, (1 - t) * 4));
      if (!u) { measure.hidden = true; return; }
      const [box, cone, column, tube] = extents;
      const all = PerspectiveEngine.screenBounds(extents.flatMap(b =>
        [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }]));
      const vertical = step === 1 || step === 3 || (step === 4 && time < 4.4);
      const b = [all, box, box, cone, vertical ? column : tube][step];
      // Keep the arm extended. Slide one fixed pencil across longer spans.
      const slide = Math.max(0, Math.min(1, (t - .34) / .32));
      const shift = slide * slide * (3 - 2 * slide);
      const x = vertical ? b.maxX + 5 : b.minX + Math.max(0, b.w - 345) * shift;
      const y = vertical ? b.minY + Math.max(0, b.h - 345) * shift : (step === 2 && time < 2.4 ? b.minY : b.maxY) + 4;
      const lift = u * u * (3 - 2 * u);
      // The exposed lead-to-thumb length is 41% of the grip photograph.
      // Place it in the same local coordinates as the 900 × 850 plaster canvas.
      measure.style.width = '94%';
      measure.style.left = x / 9 + '%';
      measure.style.top = (y + (1 - lift) * 1150) / 8.5 + '%';
      measure.style.transform = `translate(-3.06%, -20.9%) rotate(${(vertical ? 83 : -7) + 14 * (1 - lift)}deg)`;
    }
    const easel = board.querySelector('.easel');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let cues = [], cueIndex = 0, glance = null;
    let lastView = null;

    // 0 looks down at the lap board, 1 looks up at the still-life platform.
    function look(up) {
      if (!active()) {
        easel.style.transform = '';
        lastView = null;
        return;
      }
      if (lastView === up) return;
      lastView = up;
      room.style.transform = `translateY(${-52 + 49.5 * up}%)`;
      easel.style.transform = `translateY(${up * 101}%) perspective(120cqw)
        rotateX(${5 + 33 * up}deg) rotateZ(${-1.1 + 1.8 * up}deg)`;
    }

    function resetGaze(time = 0) {
      glance = null;
      cueIndex = 0;
      while (cueIndex < cues.length && cues[cueIndex].at < time - 1e-7) cueIndex++;
      look(0);
    }

    // Camera time is separate from stroke time. Never add marks during a look.
    function advance(time, elapsed, duration) {
      const end = time + elapsed / duration;
      if (!active() || reduced.matches) {
        if (glance) resetGaze(time);
        return end;
      }
      if (!glance) {
        while (cueIndex < cues.length && cues[cueIndex].at < time - 1e-7) cueIndex++;
        const cue = cues[cueIndex];
        // Stop at whole steps first so "每步停笔" still shows the finished sheet.
        if (!cue || cue.at > end) return end;
        if (cue.at >= Math.floor(time) + 1) return cue.at;
        cueIndex++;
        glance = { elapsed: 0, hold: cue.hold, rise: cue.at === 0 ? 0 : .56 };
        time = cue.at;
      }
      glance.elapsed += elapsed;
      const { elapsed: t, rise, hold } = glance;
      const u = t < rise ? t / rise : Math.max(0, 1 - Math.max(0, t - rise - hold) / .66);
      look(u * u * (3 - 2 * u));
      if (u === 0 && t > rise) glance = null;
      return time;
    }

    function planLooks() {
      // Shape changes merit a longer look. Recheck long constructions at a
      // real pen lift, after the first set of corners or contacts is placed.
      cues = [];
      const steps = [0, 1, 2, 4, 6, 8, 9, 10, 11, 13, 14, 16, 17, 18];
      for (const step of steps) {
        cues.push({ at: step, hold: step === 0 ? 2.2 : [4, 8, 13, 16].includes(step) ? 1.25 : .78 });
        if (![2, 4, 10, 11, 14, 16].includes(step)) continue;
        const stroke = gestures.find(g => g.end >= step + .45 && g.end < step + .72);
        if (stroke) cues.push({ at: stroke.end, hold: .72 });
      }
    }

    function sync() {
      board.classList.toggle('classroom', active());
      toggle.textContent = enabled ? '只看画纸' : '回到教室';
    }
    toggle.onclick = () => {
      enabled = !enabled;
      glance = null;
      sync();
      look(0);
      redraw();
    };

    function prepare(id, params, ops) {
      toggle.hidden = id !== 'cone-cross';
      sync();
      gestures = [];
      durations.length = 0;
      clearTimeout(lightingTimer);
      if (toggle.hidden) {
        cues = [];
        easel.style.transform = '';
        lastView = null;
        return;
      }
      if (lastView === null) look(0);
      extents = placeModel(model, params, false);
      lightingTimer = setTimeout(() => placeModel(model, params, true), 130);
      for (const op of ops) {
        const points = op.type === 'dot' ? [op] : op.points;
        if (!points?.length) continue;
        durations[op.step] = (durations[op.step] || 0) + .36;
        // A final hatch is one quick sweep along the exposed foot of the form.
        let edge = points;
        if (op.type === 'hatch') {
          const bottom = Math.max(...points.map(p => p.y));
          edge = points.filter(p => p.y >= bottom - 12).sort((a, b) => a.x - b.x);
        }
        gestures.push({ layer: op.layer, sweep: op.type === 'hatch', from: edge[0], to: edge.at(-1),
          start: op.step + op.t0, end: op.step + op.t1 });
      }
      planLooks();
      if (!cues.some(cue => cue.at === 3)) cues.push({ at: 3 });
      cues.sort((a, b) => a.at - b.at);
      for (const cue of cues) if (cue.at > 0 && cue.at < 5) cue.hold = 1.55;
    }

    function seconds(step) {
      return durations[step] || 0;
    }

    function move(playing, time, layers, tip) {
      compare(time);
      hand.hidden = !active() || !playing || !!glance;
      if (hand.hidden) return;
      let previous, next;
      for (const g of gestures) {
        if (layers[g.layer] === false) continue;
        if (g.end > time) { next = g; break; }
        previous = g;
      }
      let point = tip, lift = 0;
      if (!point && next && time >= next.start) {
        const t = (time - next.start) / (next.end - next.start);
        point = next.sweep ? {
          x: next.from.x + (next.to.x - next.from.x) * t,
          y: next.from.y + (next.to.y - next.from.y) * t + 3 * Math.sin(8 * Math.PI * t)
        } : t < .5 ? next.from : next.to;
      } else if (!point && next && previous) {
        const t = (time - previous.end) / (next.start - previous.end);
        const u = t * t * (3 - 2 * t);
        lift = Math.sin(Math.PI * t);
        point = { x: previous.to.x + u * (next.from.x - previous.to.x),
          y: previous.to.y + u * (next.from.y - previous.to.y) - 24 * lift };
      }
      if (!point && next) point = next.from;
      if (!point) { hand.hidden = true; return; }
      // Keep the same hold through each group of strokes. Change grip
      // during the lift before the small end faces and intersection details.
      const step = Math.floor(time);
      const detail = step === 14 || step === 16 || step === 17;
      hand.classList.toggle('overhand', !detail);
      const angle = (detail ? 8 : 12) - point.y * .018 + point.x * .009 + lift * 4;
      hand.style.left = point.x / 8 + '%';
      hand.style.top = point.y / 10.6 + '%';
      hand.style.transform = `translate(calc(-1 * var(--tip-x)), calc(-1 * var(--tip-y))) rotate(${angle}deg)`;
    }
    return { active, prepare, move, seconds, advance, resetGaze };
  }
  return { setup };
})();
