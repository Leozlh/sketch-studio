// The player owns the clock. Drawing, camera work and thumbnails consume
// a snapshot of that clock, never advance it independently.
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const lessons = { ...OrganicLessons, ...GeoLessons, ...StudioLessons };
  lessons['cone-cross'] = Sighting.lesson(lessons['cone-cross']);
  const desk = StudyDesk;
  const session = StudySession;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = byId('sketch-canvas');
  const ctx = canvas.getContext('2d');
  const board = canvas.closest('.board-area');
  const classroom = Classroom.setup(board, changeRoom);
  const showModel = ModelView.setup();
  const comparisons = StudyComparison.setup(() => {
    pause();
    return active + 1;
  }, (id, flat, step) => {
    loadLesson(id, { flat, step, carve: lesson.carve });
    desk.returnToPaper();
  });
  const btnPlay = byId('btn-play');
  const timeline = byId('timeline');
  const stopEach = byId('step-stop');
  const speedSelect = byId('speed-select');
  const steps = byId('step-list');
  const layerList = byId('layer-list');
  const mode = byId('switch-mode');
  const split = byId('split-balls');
  const plasterMode = byId('plaster-mode');
  const fields = { yawDeg: byId('ctrl-yaw'), eyeY: byId('ctrl-eye'), dist: byId('ctrl-dist') };
  const levelCamera = byId('btn-level-cam');
  const paceButtons = all('[data-pace]');

  let lesson, camera, ops, plan, layers, pace, speed;
  let playing = false, elapsed = 0, stopAt = Infinity, lastTime, animation;
  let active = -1, lastSave = 0, pending = false, initial;
  let drag, cameraFrame, settleTimer, previousHeight, previousTilt;

  function save() {
    if (!plan || initial) return;
    session.save(lesson, plan.bookmark(elapsed), camera, pace, speed, stopEach.checked);
    lastSave = performance.now();
  }

  function status(busy) {
    pending = busy;
    board.setAttribute('aria-busy', String(busy));
    byId('render-status').hidden = !busy || lesson.id !== 'cone-cross';
    for (const el of all('.transport button, #timeline, #speed-select, #repeat-step, #practice-open, #place-open, #btn-share, #btn-export, #open-model, [data-pace]'))
      el.disabled = busy;
    steps.inert = layerList.inert = busy;
  }

  function syncCamera() {
    for (const [key, input] of Object.entries(fields)) input.value = camera[key];
    byId('val-yaw').textContent = Math.round(camera.yawDeg) + '°';
    byId('val-eye').textContent = camera.eyeY.toFixed(2);
    byId('val-dist').textContent = camera.dist.toFixed(1);
    const delta = camera.eyeY - lesson.columnHeight;
    const height = Math.abs(delta)<.005 ? '不足 0.01' : Math.abs(delta).toFixed(2);
    byId('eye-relation').textContent = !delta ? '与柱顶等高' : (delta>0?'高于':'低于')+'柱顶 '+height;
    levelCamera.setAttribute('aria-pressed',String(!delta));
    levelCamera.title = !delta ? '恢复先前的视点高度' : '将视点调到圆柱顶面高度 '+lesson.columnHeight.toFixed(2);
  }

  function configureCamera() {
    const bounds = lesson.cameraLimits || {};
    previousHeight = lesson.defaultCam.eyeY;
    fields.yawDeg.min = bounds.minYaw ?? 15;
    fields.yawDeg.max = bounds.yaw ?? 75;
    fields.eyeY.min = bounds.minEye ?? 1.35;
    fields.eyeY.max = bounds.eye ?? 4.4;
    fields.dist.min = bounds.minDist ?? 7.2;
    fields.dist.max = bounds.dist ?? 18;
    syncCamera();
  }

  function syncDuration() {
    byId('duration').textContent = Playback.clock(Math.ceil(plan.total / speed - 1e-6));
    if (lesson.id !== 'cone-cross') return;
    for (const btn of paceButtons) {
      const preset = btn.dataset.pace;
      const seconds = Playback.plan(lesson, ops, preset, classroom.looks()).total;
      btn.setAttribute('aria-pressed', String(preset === pace));
      btn.querySelector('small').textContent = Playback.clock(Math.ceil(seconds / speed - 1e-6));
    }
  }

  function updatePlan(mark) {
    plan = Playback.plan(lesson, ops, pace, classroom.looks());
    elapsed = mark ? plan.restore(mark) : 0;
    stopAt = Infinity;
    active = -1;
    syncDuration();
    byId('timeline-ticks').replaceChildren(...plan.chapters.slice(1).map(ch => {
      const tick = document.createElement('span');
      tick.className = 'timeline-tick';
      tick.style.left = ch.start / plan.total * 100 + '%';
      return tick;
    }));
  }

  function renderList() {
    const items = plan.chapters.map((ch, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = 'step-item';
      btn.innerHTML = '<span class="step-num"></span><canvas width="144" height="144" aria-hidden="true"></canvas>' +
        '<span class="step-text"><span class="step-title"></span><span class="step-sub"></span></span>';
      btn.querySelector('.step-num').textContent = i + 1;
      btn.querySelector('.step-title').textContent = ch.title;
      btn.querySelector('.step-sub').textContent = ch.short;
      btn.onclick = () => {
        seek(plan.chapters[i].end);
        desk.returnToPaper();
      };
      li.append(btn);
      return li;
    });
    steps.replaceChildren(...items);
  }

  function layerControls() {
    layers = {};
    layerList.replaceChildren(...lesson.layers.map(layer => {
      const label = document.createElement('label');
      label.className = 'layer-toggle';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = layers[layer.id] = layer.defaultOn !== false;
      cb.onchange = () => {
        if (lesson.spheres) pause(false);
        layers[layer.id] = cb.checked;
        if (layer.id === 'section') syncModelTools();
        draw();
      };
      const dot = document.createElement('span');
      dot.className = 'layer-dot';
      dot.style.background = layer.color;
      label.append(cb, dot, document.createTextNode(layer.label));
      return label;
    }));
  }

  function showTime() {
    const now = elapsed === plan.total ? byId('duration').textContent : Playback.clock(elapsed / speed);
    const left = '剩余 ' + Playback.clock(Math.ceil((plan.total - elapsed) / speed - 1e-6));
    if (byId('elapsed').textContent !== now) byId('elapsed').textContent = now;
    if (byId('remaining').textContent !== left) byId('remaining').textContent = left;
    timeline.value = Math.round(elapsed / plan.total * timeline.max);
    timeline.style.setProperty('--played', elapsed / plan.total * 100 + '%');
    timeline.setAttribute('aria-valuetext', byId('step-readout').textContent + '，' + now + '，' + left);
  }

  function showStep({ index, position }) {
    const ch = plan.chapters[index];
    if (active !== index) {
      active = index;
      byId('step-readout').textContent = '步骤 ' + (index + 1) + ' / ' + plan.chapters.length;
      desk.ellipse(ops.ellipses?.[ch.source]);
      byId('tip-title').textContent = '第 ' + (index + 1) + ' 步 · ' + ch.title;
      [...steps.children].forEach((item, i) => {
        const btn = item.firstChild;
        if (i === index) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
        btn.classList.toggle('is-done', i < index);
      });
      const selected = steps.children[index];
      const dy = selected.getBoundingClientRect().top - steps.getBoundingClientRect().top;
      if (dy < 0 || dy + selected.offsetHeight > steps.clientHeight)
        steps.scrollTop += dy - steps.clientHeight / 3;
    }
    const note = ops.notes?.[ch.source]?.findLast(entry => entry.at >= ch.from && entry.at < ch.to && entry.at <= position);
    const text = note?.text || ch.tip;
    if (byId('tip-body').textContent !== text) byId('tip-body').textContent = text;
    showTime();
  }

  function draw() {
    if (pending || !plan) return;
    const frame = plan.sample(elapsed);
    if (lesson.spheres) {
      const caption=SphereStudies.draw(ctx, lesson, frame.position, layers);
      if (lesson.id==='face' && SphereStudies.pose.probe) {
        const readout=byId('head-readout');
        if (readout.textContent!==caption) readout.textContent=caption;
      }
    }
    else {
      const tip = SketchEngine.renderFrame(ctx, ops, frame.position, layers, {
        realistic: lesson.id === 'cone-cross',
        showPencil: !classroom.active() && playing && !reduced.matches && pace !== 'quick'
      });
      classroom.move(playing && pace !== 'quick', frame.position, layers, tip, frame.glance);
    }
    showStep(frame);
  }

  function syncPlay() {
    btnPlay.querySelector('.icon-play').toggleAttribute('hidden', playing);
    btnPlay.querySelector('.icon-pause').toggleAttribute('hidden', !playing);
    btnPlay.setAttribute('aria-label', playing ? '暂停' : '播放');
  }

  function pause(redraw = true) {
    playing = false;
    cancelAnimationFrame(animation);
    syncPlay();
    if (redraw) {
      draw();
      save();
    }
  }

  function loop(timestamp) {
    if (!playing) return;
    const dt = lastTime == null ? 0 : Math.min(.25, (timestamp - lastTime) / 1000);
    lastTime = timestamp;
    const next = stopEach.checked ? plan.chapters.find(c => c.end > elapsed)?.end : null;
    const boundary = Math.min(stopAt, next ?? plan.total);
    elapsed = Math.min(boundary, elapsed + dt * speed);
    if (elapsed >= boundary) {
      stopAt = Infinity;
      pause();
      return;
    }
    draw();
    if (timestamp - lastSave > 3000) save();
    animation = requestAnimationFrame(loop);
  }

  // A split model or hidden solid is a paused inspection. Resume with the
  // intact model so every phase of the sculpture remains visible.
  function resumeSculpture() {
    if (!lesson.spheres || lesson.carve) return;
    SphereStudies.pose.spread = 0;
    syncModelTools();
    layerList.querySelectorAll('input').forEach((input, i) => {
      input.checked = layers[lesson.layers[i].id] = true;
    });
  }

  function play() {
    if (pending) return;
    resumeSculpture();
    if (elapsed >= plan.total) elapsed = 0;
    playing = true;
    lastTime = null;
    syncPlay();
    cancelAnimationFrame(animation);
    animation = requestAnimationFrame(loop);
  }

  function seek(seconds) {
    if (pending) return;
    resumeSculpture();
    elapsed = Math.max(0, Math.min(seconds, plan.total));
    stopAt = Infinity;
    pause();
  }
  const togglePlay = () => playing ? pause() : play();
  const previous = () => seek(plan.chapters[active].start);
  const next = () => seek(plan.chapters.find(c => c.end > elapsed)?.end ?? plan.total);
  function replay() {
    stopAt = Infinity;
    elapsed = 0;
    play();
  }
  byId('repeat-step').onclick = () => {
    const ch = plan.chapters[active];
    elapsed = ch.start;
    stopAt = ch.end;
    play();
    desk.returnToPaper();
  };
  btnPlay.onclick = togglePlay;
  byId('btn-prev').onclick = previous;
  byId('btn-next').onclick = next;
  byId('btn-replay').onclick = replay;
  stopEach.onchange = save;
  timeline.oninput = () => {
    const value = Number(timeline.value);
    const tick = plan.chapters.find(ch => Math.round(ch.end / plan.total * timeline.max) === value);
    seek(tick?.end ?? value / timeline.max * plan.total);
  };
  speedSelect.onchange = () => {
    speed = Number(speedSelect.value);
    syncDuration();
    showTime();
    save();
  };
  paceButtons.forEach(btn => btn.onclick = () => {
    if (pace === btn.dataset.pace) return;
    pace = btn.dataset.pace;
    updatePlan(plan.bookmark(elapsed));
    draw();
    save();
  });

  // Commit the camera and its matching schedule, notes and classroom image
  // together. Preserve the learner's phase even if its stroke count changes.
  function prepare() {
    clearTimeout(settleTimer);
    cancelAnimationFrame(cameraFrame);
    cameraFrame = null;
    const mark = plan?.bookmark(elapsed);
    const count = plan?.chapters.length;
    status(true);
    StudyRenderer.prepare(lesson, camera, classroom.active(), (strokes, plaster) => {
      ops = strokes;
      classroom.prepare(ops, plaster);
      updatePlan(initial?.mark || mark);
      if (initial || count !== plan.chapters.length) renderList();
      const opening = initial;
      initial = null;
      status(false);
      if (opening?.step) elapsed = plan.chapters[Math.min(opening.step, plan.chapters.length) - 1].end;
      else if (opening && !opening.mark && reduced.matches) elapsed = plan.total;
      draw();
      desk.preview(lesson, ops, camera, plan.chapters);
      if (opening && !opening.step && !opening.mark && !reduced.matches && !document.hidden) play();
      save();
      if (opening?.shared && location.hash) {
        // Clear the shared hash only after the chapter is saved, so an
        // early reload does not drop the visitor back to the default lesson.
        try { history.replaceState(null, '', location.pathname + location.search); } catch {}
      }
    });
  }

  function changeRoom() {
    cancelGesture();
    pause(false);
    desk.zoom(0);
    prepare();
  }

  function loadLesson(id, options = {}) {
    if (byId('practice').open) byId('practice').close();
    if (byId('placement').open) byId('placement').close();
    const state = session.read(id, options.flat, options.carve);
    const lessonToLoad = state.carve ? (state.flat ? PepperCarving.drawing : PepperCarving.model)
      : (!state.flat && SphereStudies.models[id]) || lessons[id];
    if (!lessonToLoad) return;
    pause(false);
    save();
    StudyRenderer.cancel();
    clearTimeout(settleTimer);
    cancelAnimationFrame(cameraFrame);
    cameraFrame = null;
    cancelGesture();
    lesson = lessonToLoad;
    plan = ops = null;
    elapsed = 0;
    active = -1;
    pace = options.pace || state.pace;
    speed = state.speed;
    speedSelect.value = String(speed);
    stopEach.checked = state.stop;
    initial = { step: options.step, mark: options.shared ? null : state.mark, shared: !!options.shared };
    desk.select(id);
    classroom.select(id);
    mode.hidden = !SphereStudies.models[id];
    byId('pepper-view').hidden = !lesson.carve || !lesson.spheres;
    byId('head-tools').hidden = id !== 'face' || !lesson.spheres;
    previousTilt = .28;
    byId('pepper-method').hidden = id !== 'pepper';
    byId('place-open').hidden = id === 'pepper';
    for (const btn of all('[data-method]'))
      btn.setAttribute('aria-pressed', String((btn.dataset.method === 'subtract') === !!lesson.carve));
    comparisons.select(lesson);
    mode.textContent = lesson.spheres ? '二维画法' : lesson.carve ? '三维切形' : '三维拆解';
    document.querySelector('.sphere-tools').hidden = !lesson.spheres;
    document.querySelector('.presets').hidden = id !== 'cone-cross';
    board.classList.toggle('sphere-view', !!lesson.spheres);
    byId('open-model').hidden = !lesson.paper;
    byId('perspective-panel').hidden = !lesson.isPerspective;
    byId('drag-mode').hidden = byId('drag-hint').hidden = !lesson.isPerspective && !lesson.spheres;
    byId('drag-hint').textContent = lesson.spheres ? '拖动旋转模型' : '拖动画纸调整视角';
    canvas.classList.toggle('is-draggable', !!(lesson.isPerspective || lesson.spheres));
    canvas.setAttribute('aria-label', lesson.title + '，' +
      (lesson.isPerspective || lesson.spheres ? '方向键旋转，放大后平移' : '放大后用方向键平移'));
    if (lesson.spheres) {
      session.restorePose(lesson, options.shared ? options : state.pose);
      byId('slider-start').textContent = lesson.carve ? '截面低' : '合拢';
      byId('slider-end').textContent = lesson.carve ? '高' : '拆开';
      split.setAttribute('aria-label', lesson.carve ? '水平截面高度' : '拆开基本形体');
      plasterMode.checked = !!SphereStudies.pose.plaster;
    }
    camera = lesson.isPerspective ? session.cameraFor(lesson, options.shared ? options : state.camera) : null;
    if (camera) configureCamera();
    const paper = lesson.paper || { width: SketchEngine.WIDTH, height: SketchEngine.HEIGHT };
    canvas.width = paper.width;
    canvas.height = paper.height;
    board.style.setProperty('--paper-ratio', paper.width / paper.height);
    board.classList.toggle('portrait', paper.height > paper.width);
    document.querySelector('.inspector').scrollTop = 0;
    document.title = lesson.title + ' · 素描结构动画工坊';
    byId('lesson-title').textContent = lesson.title;
    byId('lesson-desc').textContent = lesson.desc;
    steps.replaceChildren();
    steps.scrollTop = 0;
    byId('tip-title').textContent = '准备画纸';
    desk.ellipse(null);
    byId('tip-body').textContent = '';
    layerControls();
    if (lesson.spheres) syncModelTools();
    prepare();
  }

  function openRoute() {
    const route = session.route(location.hash);
    if (route) {
      // A shared chapter takes precedence once. Subsequent reloads resume
      // practice rather than jumping back to the originally shared step.
      loadLesson(route.id, { ...route, shared: true });
    } else if (!lesson) {
      const last = session.last();
      loadLesson(last.id, last);
    }
  }

  const openPractice = Practice.setup();
  const openPlacement = PlacementView.setup();
  byId('place-open').onclick = () => {
    if (pending || !plan || lesson.id==='pepper') return;
    pause();
    cancelGesture();
    const chapter = plan.chapters[active];
    // The last drawing step can expand into several shading chapters.
    // Its final shadow is a useful time to revisit the contact plane.
    openPlacement(lesson,camera,chapter.phase === 5 ? 2 : chapter.source+1);
  };
  byId('practice-open').onclick = () => {
    if (pending || !plan) return;
    pause();
    cancelGesture();
    openPractice(lesson,ops,camera,plan.sample(elapsed).position,layers);
  };
  desk.bindTabs(loadLesson);
  for (const btn of all('[data-method]')) btn.onclick = () => {
    const carve = btn.dataset.method === 'subtract';
    if (carve === !!lesson.carve) return;
    loadLesson('pepper', { carve, flat: !lesson.spheres });
    desk.returnToPaper();
  };
  mode.onclick = () => {
    loadLesson(lesson.id, { flat: !!lesson.spheres, carve: lesson.carve });
    desk.returnToPaper();
  };
  byId('open-model').onclick = () => {
    pause();
    showModel(camera, lesson.id === 'cone-cross');
  };
  function inspectModel(change) {
    pause(false);
    change(SphereStudies.pose);
    syncModelTools();
    draw();
    save();
    desk.returnToPaper();
  }
  for (const btn of all('[data-projection]')) btn.onclick = () => inspectModel(pose => {
    pose.perspective = btn.dataset.projection === 'perspective';
  });
  byId('plane-marks').onclick = () => inspectModel(pose => { pose.marks = !pose.marks; });
  byId('level-slice').onclick = () => inspectModel(pose => { pose.pitch = PepperCarving.levelPitch(pose); });
  const headLevel=pose=>pose.probe && Math.abs(pose.pitch-FaceSection.levelPitch(pose))<.0001;
  function syncTilt(pose) {
    const btn=byId('head-level');
    btn.disabled=!pose.probe;
    btn.textContent=headLevel(pose)?'恢复俯仰':'平视截面';
    btn.title=btn.disabled?'先选眼部、鼻底或口部':headLevel(pose)?'恢复上一次俯仰角':'让视点与当前截面等高';
  }
  for (const btn of all('[data-probe], [data-head-project]')) btn.onclick = () => inspectModel(pose=>{
    const level=headLevel(pose);
    if (btn.hasAttribute('data-probe')) pose.probe=btn.dataset.probe;
    else pose.perspective=btn.dataset.headProject==='perspective';
    if (level && pose.probe) pose.pitch=FaceSection.levelPitch(pose);
  });
  byId('head-level').onclick=()=>inspectModel(pose=>{
    if (headLevel(pose)) pose.pitch=previousTilt;
    else { previousTilt=pose.pitch; pose.pitch=FaceSection.levelPitch(pose); }
  });
  function syncModelTools() {
    const pose = SphereStudies.pose;
    if (lesson.id==='face' && lesson.spheres) {
      syncTilt(pose);
      byId('head-readout').hidden=!pose.probe;
      for (const btn of all('[data-probe]'))
        btn.setAttribute('aria-pressed',String(btn.dataset.probe===pose.probe));
      for (const btn of all('[data-head-project]'))
        btn.setAttribute('aria-pressed',String((btn.dataset.headProject==='perspective')===pose.perspective));
      byId('lesson-desc').textContent=pose.probe?
        '绿线沿可见表面走。橙点取在正中，蓝点在两侧等距取样。上下拖动，再平视截面，比较三点的纸面高度。':lesson.desc;
    }
    if (lesson.carve) {
      byId('plane-marks').setAttribute('aria-pressed', String(pose.marks && layers.section));
      byId('plane-marks').disabled = byId('level-slice').disabled = !layers.section;
      for (const btn of all('[data-projection]'))
        btn.setAttribute('aria-pressed', String((btn.dataset.projection === 'perspective') === pose.perspective));
    }
    split.value = Math.round((lesson.carve ? pose.slice : pose.spread) * 100);
    split.disabled = !!lesson.carve && !layers.section;
  }
  split.oninput = () => {
    pause(false);
    SphereStudies.pose[lesson.carve ? 'slice' : 'spread'] = Number(split.value) / 100;
    draw();
    save();
  };
  plasterMode.onchange = () => {
    SphereStudies.pose.plaster = plasterMode.checked;
    draw();
  };
  byId('reset-view').onclick = () => {
    SphereStudies.reset(lesson);
    syncModelTools();
    draw();
    save();
  };

  function previewCamera() {
    cameraFrame = null;
    if (!camera) return draw();
    syncCamera();
    if (!plan) return;
    // During a gesture the light integrator, hand animation and previews
    // stay off the input path. Rebuild only the projected construction.
    const preview = lesson.build(camera, { preview: true });
    const position = plan.sample(elapsed).position;
    const source = plan.chapters[active].source;
    if (preview.ellipses?.[source]) {
      desk.ellipse(preview.ellipses[source]);
      byId('tip-body').textContent = preview.notes[source][0].text;
    }
    SketchEngine.renderFrame(ctx, preview, position, layers, { realistic: false });
  }

  function changeCamera(value) {
    if (!camera) return;
    if (!pending) {
      pause();
      desk.cancelPreview();
      status(true);
    }
    StudyRenderer.cancel();
    const next = session.cameraFor(lesson, value);
    if (next.eyeY===lesson.columnHeight && camera.eyeY!==next.eyeY) previousHeight = camera.eyeY;
    camera = next;
    cameraFrame ??= requestAnimationFrame(previewCamera);
    clearTimeout(settleTimer);
    if (!drag) settleTimer = setTimeout(prepare, 130);
  }
  for (const [key, input] of Object.entries(fields)) {
    input.oninput = () => changeCamera({ ...camera, [key]: Number(input.value) });
    input.onchange = () => {
      if (pending) {
        syncCamera();
        prepare();
      }
    };
  }
  byId('btn-reset-cam').onclick = () => {
    changeCamera(lesson.defaultCam);
    syncCamera();
    prepare();
  };
  levelCamera.onclick = () => {
    const eyeY = camera.eyeY===lesson.columnHeight ? previousHeight : lesson.columnHeight;
    changeCamera({ ...camera,eyeY });
    syncCamera();
    prepare();
  };

  function rotate(pose, dx, dy, width) {
    if (lesson.spheres) {
      SphereStudies.pose.yaw = pose.yaw + dx * 6 / width;
      SphereStudies.pose.pitch = Math.max(-1.45, Math.min(1.45, pose.pitch + dy * 4 / width));
      if (lesson.id==='face') syncTilt(SphereStudies.pose);
      cameraFrame ??= requestAnimationFrame(previewCamera);
    } else if (camera) {
      changeCamera({ ...pose, yawDeg: pose.yawDeg + dx * 100 / width, eyeY: pose.eyeY - dy * 5.6 / width });
    }
  }
  const pointers = new Map();
  let pinch = null;
  function pinchStats() {
    const [a, b] = [...pointers.values()];
    return {
      dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2
    };
  }
  function beginPinch() {
    const { dist, mx, my } = pinchStats();
    pinch = { dist, origin: desk.anchor(mx, my) };
  }
  function beginDrag(id, point, pan) {
    drag = {
      id, ...point, pan, width: canvas.getBoundingClientRect().width,
      pose: { ...(camera || SphereStudies.pose) }
    };
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0 || initial) return;
    const point = { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'touch' && !classroom.active()) {
      pointers.set(e.pointerId, point);
      canvas.setPointerCapture(e.pointerId);
      if (pointers.size === 2) {
        // Both contacts must stay captured when rotation gives way to zoom.
        finishDrag();
        beginPinch();
      }
      if (pointers.size > 1) return;
    }
    if (drag || pinch || !e.isPrimary || !(camera || lesson.spheres || desk.zoomed() || desk.measuring())) return;
    beginDrag(e.pointerId, point, desk.panning());
    drag.canMeasure = desk.measuring();
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch) {
        const { dist, mx, my } = pinchStats();
        desk.zoomTo(pinch.origin.scale * dist / pinch.dist, pinch.origin, mx, my);
        return;
      }
    }
    if (e.pointerId !== drag?.id) return;
    if (!(camera || lesson.spheres || drag.pan)) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 3) return;
      if (!desk.zoomed() && e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) return;
      drag.moved = true;
      canvas.classList.add('is-dragging');
      if (!drag.pan && lesson.spheres) pause(false);
    }
    if (drag.pan) {
      desk.pan(dx, dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
    } else rotate(drag.pose, dx, dy, drag.width);
  };
  function clearDrag() {
    drag = null;
    canvas.classList.remove('is-dragging');
  }
  function cancelGesture() {
    const ids = new Set(pointers.keys());
    if (drag) ids.add(drag.id);
    pointers.clear();
    pinch = null;
    clearDrag();
    for (const id of ids) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function finishDrag() {
    if (!drag) return;
    const changed = drag.moved && !drag.pan;
    clearDrag();
    if (!changed) return;
    if (pending) {
      syncCamera();
      prepare();
    } else save();
  }
  function endDrag(e) {
    if (pointers.delete(e.pointerId) && pinch) {
      if (pointers.size >= 2) return beginPinch();
      pinch = null;
      if (pointers.size && desk.zoomed()) {
        const [id, point] = pointers.entries().next().value;
        beginDrag(id, point, true);
      }
      return;
    }
    if (e.pointerId === drag?.id) {
      if (e.type==='pointerup' && drag.canMeasure && desk.measuring() && !drag.moved &&
          Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3) {
        desk.measureAt(e);
        if (playing) pause();
      }
      finishDrag();
    }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = endDrag;

  // Leave native keyboard behavior intact in controls, tabs and dialogs.
  document.addEventListener('keydown', e => {
    if (pending || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (document.querySelector('dialog[open]') || e.target.closest('input,select,textarea,button,[contenteditable]')) return;
    const key = e.key.toLowerCase();
    const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
    if (e.target===canvas && desk.measuring() && (key==='home' || (e.shiftKey && arrows[key]))) {
      e.preventDefault();
      if (playing) pause();
      desk.moveMeasure(...(arrows[key] || [0,0]));
      return;
    }
    if (e.target === canvas && arrows[key] && (desk.zoomed() || camera || lesson.spheres)) {
      e.preventDefault();
      const [x, y] = arrows[key];
      if (desk.panning()) desk.pan(x * 24, y * 24);
      else {
        if (lesson.spheres) pause(false);
        rotate(camera || { ...SphereStudies.pose }, x * 15, y * 15, 720);
        if (lesson.spheres) save();
      }
      return;
    }
    const shortcuts = {
      ' ': togglePlay, arrowleft: previous, arrowright: next, r: replay,
      f: () => document.querySelector('.study-focus').click(),
      g: () => desk.cycleGrid(), p: () => byId('practice-open').click(),
      l: () => byId('place-open').click(),
      '+': () => desk.zoom(1), '=': () => desk.zoom(1), '-': () => desk.zoom(-1), '0': () => desk.zoom(0)
    };
    if (!Object.hasOwn(shortcuts, key)) return;
    e.preventDefault();
    if (e.repeat && [' ', 'r', 'f', 'g'].includes(key)) return;
    shortcuts[key]();
  });

  all('dialog:not(#model-view) [data-close]').forEach(btn => btn.onclick = () => btn.closest('dialog').close());
  all('dialog').forEach(dialog => {
    let backdrop = false;
    dialog.addEventListener('pointerdown', e => { backdrop = e.target === dialog; });
    dialog.addEventListener('click', e => {
      if (backdrop && e.target === dialog) dialog.close();
      backdrop = false;
    });
  });
  byId('btn-help').onclick = () => {
    pause();
    byId('help').showModal();
  };
  byId('btn-share').onclick = () => {
    pause();
    byId('share-description').textContent = lesson.title + ' · 第 ' + (active + 1) + ' 步。' +
      (location.protocol === 'file:' ? '这是相对路径，对方需要同一份课程文件。' :
        ['localhost','127.0.0.1','[::1]'].includes(location.hostname) ? '这是本机预览地址，发布到网站后可分享给其他人。' :
          '打开链接将看到这一步的完成画面。');
    byId('share-link').value = session.link(lesson, active + 1, camera, pace);
    byId('copy-link').textContent = '复制链接';
    byId('share-dialog').showModal();
    byId('share-link').select();
  };
  byId('copy-link').onclick = async () => {
    const link = byId('share-link');
    try {
      await navigator.clipboard.writeText(link.value);
      byId('copy-link').textContent = '已复制';
    } catch {
      link.focus();
      link.select();
      byId('copy-link').textContent = '链接已选中，请手动复制';
    }
  };

  let noticeTimer;
  function notify(text) {
    clearTimeout(noticeTimer);
    const notice = byId('notice');
    notice.textContent = text;
    notice.hidden = !text;
    if (text) noticeTimer = setTimeout(() => { notice.hidden = true; }, 4000);
  }

  function download(blob, filename) {
    if (!blob) return notify('未能生成图片，请重试或选择其他格式。');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  byId('btn-export').onclick = () => {
    pause();
    const scale = lesson.spheres ? 1 : 2;
    byId('export-description').textContent = lesson.title + ' · 第 ' + (active + 1) + ' 步。保留可见图层，导出完整画纸。';
    byId('btn-export-png').lastElementChild.textContent = canvas.width * scale + ' × ' + canvas.height * scale +
      (lesson.spheres ? ' 像素，当前三维视图' : ' 像素，双倍尺寸画稿');
    byId('btn-export-svg').lastElementChild.textContent = lesson.spheres ?
      '内嵌 PNG 位图，无法单独编辑轮廓' : '可编辑的矢量笔触，内嵌纸纹位图';
    byId('export-dialog').showModal();
  };
  byId('btn-export-png').onclick = async () => {
    byId('export-dialog').close();
    const name = lesson.id + (lesson.carve ? '-subtract' : '') + '-step' + (active + 1) + '.png';
    const scale = lesson.spheres ? 1 : 2;
    const width = canvas.width * scale, height = canvas.height * scale;
    notify('正在生成 PNG…');
    try {
      // Keep a snapshot independent of the live canvas. Offscreen encoding
      // does not have to wait for an idle frame from a paused player.
      const sheet = typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob
        ? new OffscreenCanvas(width, height) : document.createElement('canvas');
      sheet.width = width;
      sheet.height = height;
      const out = sheet.getContext('2d');
      if (lesson.spheres) out.drawImage(canvas, 0, 0);
      else SketchEngine.renderFrame(out, ops, plan.sample(elapsed).position, layers,
        { scale, realistic: lesson.id === 'cone-cross' });
      const blob = sheet.convertToBlob ? await sheet.convertToBlob({ type: 'image/png' }) :
        await new Promise(resolve => sheet.toBlob(resolve, 'image/png'));
      notify('');
      download(blob, name);
    } catch {
      download(null);
    }
  };
  byId('btn-export-svg').onclick = () => {
    byId('export-dialog').close();
    const size = 'width="' + canvas.width + '" height="' + canvas.height + '"';
    const svg = lesson.spheres
      ? '<svg xmlns="http://www.w3.org/2000/svg" ' + size + '><image ' + size + ' href="' + canvas.toDataURL() + '"/></svg>'
      : SketchEngine.exportSVG(ops, plan.sample(elapsed).position, layers, lesson.title,
        { realistic: lesson.id === 'cone-cross' });
    download(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), lesson.id + (lesson.carve ? '-subtract' : '') + '-step' + (active + 1) + '.svg');
  };

  reduced.addEventListener('change', () => {
    if (pending) return;
    pause(false);
    updatePlan(plan.bookmark(elapsed));
    draw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', save);
  window.addEventListener('hashchange', openRoute);
  openRoute();
})();
