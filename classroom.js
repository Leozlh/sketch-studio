// Seated drawing mode for the final lesson. The room and board move independently, while
// the plaster study and the strokes use exactly the same camera projection.
window.Classroom = (() => {
  function placeModel(canvas, params) {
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
    for (const [offset, blur, alpha] of [[.76, 15, .28], [.15, 6, .36], [.014, 2, .56]]) {
      ctx.save();
      ctx.filter = 'blur(' + blur + 'px)';
      ctx.fillStyle = 'rgba(42,35,28,' + alpha + ')';
      for (const group of [scene.groups[0], scene.groups[2]]) {
        const hull = PerspectiveEngine.hull(group.map(p => project(ModelView.floorPoint(p, offset))));
        ctx.beginPath();
        for (const p of hull) ctx.lineTo(p.x, p.y);
        ctx.fill();
      }
      ctx.restore();
    }
    const mesh = ModelView.mesh(scene, ModelView.incidence);
    ModelView.raster(ctx, mesh, project, true, ModelView.windowLight);
    return scene.groups.map(group => PerspectiveEngine.screenBounds(group.map(project)));
  }

  function setup(board, redraw) {
    const model = document.getElementById('plaster');
    const hand = document.getElementById('drawing-hand');
    const toggle = document.getElementById('classroom-toggle');
    const compact = matchMedia('(max-width: 980px)');
    let preference, gestures = [];
    const durations = [];
    let detailSteps = new Set();
    let finishTime = 0;
    const active = () => !toggle.hidden && (preference ?? !compact.matches);
    const room = board.querySelector('.studio-room');
    const measure = document.getElementById('measuring-hand');
    let extents;
    function compare(time) {
      const step = Math.floor(time);
      measure.hidden = !glance || glance.review || !active() || step > 4;
      if (measure.hidden) return;
      const { elapsed, rise, hold } = glance;
      const t = (elapsed - rise) / hold;
      // Let the eye settle before raising the pencil, then lower it before drawing.
      const pose = Sighting.measure(extents, time, t);
      if (!pose) { measure.hidden = true; return; }
      measure.style.left = pose.x / 9 + '%';
      measure.style.top = pose.y / 8.5 + '%';
      measure.style.transform = 'rotate(' + pose.angle + 'deg)';
      // Each joint cancels its parent's rotation before taking its own bearing.
      measure.style.setProperty('--grip', (pose.wrist - pose.angle) + 'deg');
      measure.style.setProperty('--forearm', (pose.sleeve - pose.wrist) + 'deg');
      measure.firstElementChild.style.top = pose.span / 495 * 100 + '%';
    }
    const easel = board.querySelector('.easel');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let cues = [], glance = null;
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

    function showGaze(gaze) {
      glance = gaze;
      if (!glance) return look(0);
      const { elapsed, rise, hold, fall } = glance;
      const u = elapsed < rise ? elapsed / rise : 1 - Math.max(0, elapsed - rise - hold) / fall;
      look(u * u * (3 - 2 * u));
    }

    function planLooks() {
      // Shape changes merit a longer look. Recheck proportions after ALL points
      // are located (step 5 boundary), and at each new solid or shadow pass.
      cues = [];
      const steps = [0, 1, 2, 4, 5, 6, 8, 9, 12, 13, 15, 16, 17];
      for (const step of steps) {
        cues.push({ at: step, hold: step === 0 ? 2.1 : [5, 12, 15, 17].includes(step) ? 1.25 : 0.78 });
        if (![2, 4, 9, 10, 13, 15].includes(step)) continue;
        const stroke = gestures.find((g) => g.end >= step + 0.45 && g.end < step + 0.72);
        if (stroke) cues.push({ at: stroke.end, hold: 0.72 });
      }
    }

    let preloaded = false;
    function preloadHands() {
      if (preloaded) return;
      preloaded = true;
      for (const src of ['assets/grip.webp', 'assets/overhand.webp', 'assets/measure.webp', 'assets/right-hand.webp']) {
        const img = new Image();
        img.src = src;
      }
    }

    function select(id) {
      toggle.hidden = id !== 'cone-cross';
      board.classList.toggle('classroom', active());
      toggle.textContent = active() ? '只看画纸' : '进入画室';
      if (active()) preloadHands();
      showGaze(null);
      measure.hidden = hand.hidden = true;
    }
    function changeView() {
      if (toggle.hidden) return;
      select('cone-cross');
      redraw();
    }
    toggle.onclick = () => {
      preference = !active();
      changeView();
    };
    compact.addEventListener('change', () => {
      // A new lesson can already reflect this breakpoint before the
      // queued media event arrives. Keep its worker and camera intact.
      if (preference === undefined && board.classList.contains('classroom') !== active()) changeView();
    });

    function prepare(ops, plaster) {
      gestures = [];
      durations.length = 0;
      cues = [];
      if (!active()) return;
      extents = plaster.extents;
      const ctx = model.getContext('2d');
      ctx.clearRect(0, 0, model.width, model.height);
      ctx.drawImage(plaster.image, 0, 0);
      for (const op of ops) {
        const points = op.type === 'dot' ? [op] : op.points;
        if (!points?.length) continue;
        if (op.kind === 'hatching') durations[op.step] = ops.shadeSeconds;
        else durations[op.step] = (durations[op.step] || 0) + .36;
        if (op.rehearsal) {
          const from = op.rehearsal[0];
          gestures.push({ layer: op.layer, from, to: from, path: op.rehearsal, lengths: op.pathLengths,
            start: op.step + op.hoverStart, end: op.step + op.t0 });
          durations[op.step] += .85;
        }
        const from = points[0], to = points.at(-1);
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        const tilt = length > 4 ? (Math.abs(to.y - from.y) / length - .5) * 9 : 0;
        gestures.push({ layer: op.layer, from, to, tilt,
          start: op.step + op.t0, end: op.step + op.t1 });
      }
      for (const [i, seconds] of ops.motionSeconds.entries())
        durations[i] = Math.max(durations[i] || 0, seconds);
      // The end ellipses, intersection and reinforced contours need the
      // pencil point. Keep the broad grip for construction and shading.
      finishTime = ops.at(-1).step + 1;
      detailSteps = new Set([finishTime - 5, finishTime - 3, finishTime - 2]);
      planLooks();
      for (const step of [...detailSteps, finishTime - 4, finishTime - 1]) {
        if (!cues.some(c => c.at === step)) cues.push({ at: step, hold: .78 });
      }
      // Check the model between tonal passes, never in the middle of a stroke.
      let phase, lastLook = 0, penUp = 0;
      for (const op of ops) {
        if (op.kind !== 'hatching') continue;
        const since = (op.t0 - lastLook) * ops.shadeSeconds;
        const remaining = (1 - op.t0) * ops.shadeSeconds;
        if (phase && remaining > 5 && ((phase !== op.note && since > 10) || since > 20)) {
          cues.push({ at: op.step + penUp, hold: .78 });
          lastLook = op.t0;
        }
        phase = op.note;
        penUp = op.t1;
      }
      // Recheck longer construction sequences at a real pen lift. A brief
      // visual check does not require raising the measuring pencil again.
      for (const [step, seconds] of ops.motionSeconds.entries()) {
        let last = 0;
        for (const op of ops) {
          if (op.step !== step) continue;
          if ((op.t1 - last) * seconds < 17 || (1 - op.t1) * seconds < 7) continue;
          const at = step + op.t1;
          if (cues.some(c => Math.abs(c.at - at) * seconds < 9)) continue;
          cues.push({ at, review: true, hold: 1 });
          last = op.t1;
        }
      }
      if (!cues.some(cue => cue.at === 3)) cues.push({ at: 3 });
      cues.sort((a, b) => a.at - b.at);
      for (const cue of cues) if (!cue.review && cue.at < 5) cue.hold = cue.at === 0 ? 5.6 : 2.65;
    }

    function seconds(step) {
      return durations[step] || 0;
    }

    function move(playing, time, layers, tip, gaze) {
      if (!active()) return;
      showGaze(playing ? gaze : null);
      compare(time);
      // The drawing hand rides the board out of view. At the top of a
      // glance the same hand is free to measure, never in two places.
      hand.hidden = !playing || reduced.matches || (glance && lastView > .94);
      if (hand.hidden) return;
      let previous, next;
      for (const g of gestures) {
        if (layers[g.layer] === false) continue;
        if (g.end > time) { next = g; break; }
        previous = g;
      }
      let point = tip, lift = 0, strokeTilt = next?.tilt || 0;
      if (!point && next && time >= next.start) {
        const t = (time - next.start) / (next.end - next.start);
        if (next.path) {
          // Follow the same arc as the eventual mark. A straight chord
          // across an ellipse would rehearse a different hand movement.
          const d = next.lengths.at(-1) * Math.sin(Math.PI * t) ** 2;
          const k = Math.max(1, next.lengths.findIndex(len => len >= d));
          const a = next.path[k - 1], b = next.path[k];
          const f = (d - next.lengths[k - 1]) / (next.lengths[k] - next.lengths[k - 1] || 1);
          lift = Math.sin(Math.PI * t);
          point = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f - 5 * lift };
        } else {
          point = {
            x: next.from.x + (next.to.x - next.from.x) * t,
            y: next.from.y + (next.to.y - next.from.y) * t,
          };
        }
      } else if (!point && next && previous) {
        // A fractional step is not a unit of time. In particular the
        // shading chapter can last many times longer than a drawing step.
        const boundary = Math.floor(next.start);
        let t = (time - previous.end) / (next.start - previous.end);
        if (Math.floor(previous.end) === boundary - 1) {
          const before = (boundary - previous.end) * seconds(boundary - 1);
          const after = (next.start - boundary) * seconds(boundary);
          const elapsed = time < boundary ? (time - previous.end) * seconds(boundary - 1)
            : before + (time - boundary) * seconds(boundary);
          if (before + after > 0) t = elapsed / (before + after);
        }
        const u = t * t * (3 - 2 * t);
        const before = previous.tilt || 0;
        strokeTilt = before + (strokeTilt - before) * u;
        const gap = Math.hypot(next.from.x - previous.to.x, next.from.y - previous.to.y);
        lift = Math.sin(Math.PI * t) * Math.min(1, gap / 110);
        point = { x: previous.to.x + u * (next.from.x - previous.to.x),
          y: previous.to.y + u * (next.from.y - previous.to.y) - 24 * lift };
      }
      if (!point && next) point = next.from;
      if (!point && previous && time >= previous.end && previous.end > finishTime - 1) {
        // Lift off the last mark and withdraw toward the drawing arm.
        const t = Math.min(1, (time - previous.end) / (finishTime - previous.end));
        lift = Math.min(1, t * 5);
        const u = t * t * (3 - 2 * t);
        point = { x: previous.to.x + (960 - previous.to.x) * u,
          y: previous.to.y + 180 * u - 28 * lift };
        strokeTilt = (previous.tilt || 0) * (1 - u);
      }
      if (point && glance) {
        lift = Math.min(1, lastView * 3);
        point = { x: point.x + 26 * lift, y: point.y - 16 * lift };
      }
      if (!point) { hand.hidden = true; return; }
      // Keep the outgoing grip until the board is out of sight. During
      // descent the hand is already holding the pencil for the next task.
      const rising = Number.isInteger(time) && glance && glance.elapsed < glance.rise;
      const detail = detailSteps.has(Math.floor(time) - (rising ? 1 : 0));
      hand.classList.toggle('overhand', !detail);
      const angle = (detail ? 8 : 12) - point.y * 0.018 + point.x * 0.009 + lift * 4 + strokeTilt;
      hand.style.left = point.x / 8 + '%';
      hand.style.top = point.y / 10.6 + '%';
      hand.style.setProperty('--hand-lift', lift.toFixed(3));
      hand.style.transform = `translate(calc(-1 * var(--tip-x)), calc(-1 * var(--tip-y))) rotate(${angle}deg)`;
    }
    return { active, select, prepare, move, looks: () => active() && !reduced.matches ? cues : [] };
  }
  return { setup, placeModel };
})();
