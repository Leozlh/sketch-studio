/**
 * Sketch Animation Studio Controller
 * - Smooth rAF timeline playback with step ticks & speed control
 * - Direct canvas drag for live 2-point perspective rotation & horizon height
 * - Layer visibility toggles, keyboard shortcuts, PNG & SVG export
 */
(function () {
  'use strict';

  const SE = window.SketchEngine;
  const studio = window.SphereStudies;
  const mode = document.getElementById('switch-mode');
  const split = document.getElementById('split-balls');
  const resetView = document.getElementById('reset-view');
  const tools = document.querySelector('.sphere-tools');
  const ALL_LESSONS = Object.assign({}, window.OrganicLessons, window.GeoLessons, window.StudioLessons);

  ALL_LESSONS['cone-cross'] = Sighting.lesson(ALL_LESSONS['cone-cross']);

  // DOM refs
  const canvas = document.getElementById('sketch-canvas');
  const ctx = canvas.getContext('2d');
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const dragHint = document.getElementById('drag-hint');

  const btnPlay = document.getElementById('btn-play');
  const iconPlay = btnPlay.querySelector('.icon-play');
  const iconPause = btnPlay.querySelector('.icon-pause');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnReplay = document.getElementById('btn-replay');
  const timeline = document.getElementById('timeline');
  const timelineTicks = document.getElementById('timeline-ticks');
  const stepReadout = document.getElementById('step-readout');
  const speedSelect = document.getElementById('speed-select');

  const lessonTitle = document.getElementById('lesson-title');
  const lessonDesc = document.getElementById('lesson-desc');
  const stopEach = document.getElementById('step-stop');
  let stopAt = Infinity;
  const stepList = document.getElementById('step-list');
  const layerList = document.getElementById('layer-list');
  const perspPanel = document.getElementById('perspective-panel');
  const btnResetCam = document.getElementById('btn-reset-cam');
  const ctrlYaw = document.getElementById('ctrl-yaw');
  const ctrlEye = document.getElementById('ctrl-eye');
  const ctrlDist = document.getElementById('ctrl-dist');
  const valYaw = document.getElementById('val-yaw');
  const valEye = document.getElementById('val-eye');
  const valDist = document.getElementById('val-dist');
  const tipTitle = document.getElementById('tip-title');
  const tipBody = document.getElementById('tip-body');

  const btnExportPng = document.getElementById('btn-export-png');
  const btnExportSvg = document.getElementById('btn-export-svg');

  // Only scale the CSS box. Keep the drawing buffer and export coordinates intact.
  const board = canvas.closest('.board-area');
  const controls = ['.topbar', '.pencil-legend', '.transport'].map(selector => document.querySelector(selector));
  const controlObserver = new ResizeObserver(() => {
    const height = controls.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
    board.style.setProperty('--controls-height', Math.ceil(height) + 'px');
  });
  controls.forEach(el => controlObserver.observe(el, { box: 'border-box' }));

  // State
  let currentLesson = ALL_LESSONS.pepper;
  let camParams = { yawDeg: 40, eyeY: 3.15, dist: 11.4 };
  let ops = [];
  let visibleLayers = {};
  let stepFloat = 0; // continuous [0..numSteps]
  let playing = false;
  let speed = Number(speedSelect.value);
  let rafId = null;
  let lastTs = 0;
  let lastActiveStep = -1;
  const openModel = document.getElementById('open-model');
  const classroom = window.Classroom.setup(board, drawCurrentFrame);
  const showModel = window.ModelView.setup();
  openModel.addEventListener('click', () => {
    pause();
    showModel(camParams, currentLesson.id === 'cone-cross');
  });
  const SECONDS_PER_STEP = 2.65;

  function numSteps() {
    return currentLesson.steps.length;
  }

  // Allocate slider space by drawing time. Observations pause the drawing clock.
  let ticks = [];
  function durationAt(i) {
    return Math.max(currentLesson.steps[i]?.seconds || currentLesson.seconds || SECONDS_PER_STEP,
      classroom.seconds(i));
  }

  function sliderPosition(step) {
    const i = Math.min(Math.floor(step), numSteps() - 1);
    return ticks[i] + (ticks[i + 1] - ticks[i]) * (step - i);
  }

  function rebuildOps() {
    ops = currentLesson.isPerspective ? currentLesson.build(camParams) : currentLesson.build();
    classroom.prepare(currentLesson.id, camParams, ops);
    StudyDesk.preview(currentLesson, ops, camParams);
    ticks = [0];
    currentLesson.steps.forEach((_, i) => ticks.push(ticks[i] + (ops.shadeSeconds ? durationAt(i) : 1)));
    timeline.max = ops.shadeSeconds ? '100000' : '1000';
    ticks = ticks.map(t => t / ticks.at(-1) * Number(timeline.max));
    timelineTicks.innerHTML = '';
    for (const position of ticks.slice(1, -1)) {
      const tick = document.createElement('span');
      tick.className = 'timeline-tick';
      tick.style.left = position / Number(timeline.max) * 100 + '%';
      timelineTicks.appendChild(tick);
    }
  }

  function syncPlayButton() {
    iconPlay.toggleAttribute('hidden', playing);
    iconPause.toggleAttribute('hidden', !playing);
    btnPlay.setAttribute('aria-label', playing ? '暂停' : '播放');
  }

  function syncCamReadouts() {
    ctrlYaw.value = String(Math.round(camParams.yawDeg));
    ctrlEye.value = camParams.eyeY.toFixed(2);
    ctrlDist.value = camParams.dist.toFixed(1);
    valYaw.textContent = `${Math.round(camParams.yawDeg)}°`;
    valEye.textContent = camParams.eyeY.toFixed(2);
    valDist.textContent = camParams.dist.toFixed(1);
  }

  function activeStepIndex() {
    const n = numSteps();
    if (stepFloat >= n) return n - 1;
    return Math.max(0, Math.ceil(stepFloat) - 1);
  }

  function updateStepUI(force) {
    const n = numSteps();
    const idx = activeStepIndex();
    timeline.value = String(Math.round(sliderPosition(stepFloat)));
    timeline.style.setProperty('--played', (100 * timeline.value / timeline.max) + '%');
    stepReadout.textContent = `步骤 ${idx + 1} / ${n}`;

    const note = ops.notes?.[idx]?.findLast(entry => entry.at <= stepFloat);
    if (note && tipBody.textContent !== note.text) tipBody.textContent = note.text;
    if (force || idx !== lastActiveStep || stepFloat === n) {
      lastActiveStep = idx;
      const items = stepList.querySelectorAll('.step-item');
      items.forEach((btn, i) => {
        btn.classList.toggle('is-active', i === idx);
        btn.classList.toggle('is-done', i < idx || stepFloat === n);
      });
      const selected = items[idx]?.parentElement;
      if (selected) {
        const dy = selected.getBoundingClientRect().top - stepList.getBoundingClientRect().top;
        if (dy < 0 || dy + selected.offsetHeight > stepList.clientHeight)
          stepList.scrollTop += dy - stepList.clientHeight / 3;
      }
      const stepMeta = currentLesson.steps[idx];
      if (stepMeta) {
        tipTitle.textContent = `第 ${idx + 1} 步 · ${stepMeta.title}`;
        tipBody.textContent = note?.text || stepMeta.tip;
      }
    }
  }

  function drawCurrentFrame() {
    const realistic = classroom.active();
    const legend = document.querySelector('.pencil-legend');
    if (legend) legend.classList.toggle('is-graphite', realistic);
    if (currentLesson.spheres) {
      classroom.move(false, 0, {}, null);
      studio.draw(ctx, currentLesson, stepFloat, visibleLayers);
      updateStepUI(false);
      return;
    }
    const tip = SE.renderFrame(ctx, ops, stepFloat, visibleLayers, {
      realistic,
      showPencil: !realistic && playing && stepFloat < numSteps() - 0.01,
    });
    classroom.move(playing, stepFloat, visibleLayers, tip);
    updateStepUI(false);
  }

  function buildSidebar() {
    lessonTitle.textContent = currentLesson.title;
    lessonDesc.textContent = currentLesson.desc;

    // Steps list
    stepList.scrollTop = 0;
    stepList.innerHTML = '';
    currentLesson.steps.forEach((st, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-item';
      btn.innerHTML = `<span class="step-num">${i + 1}</span><span class="step-text"><span class="step-title"></span><span class="step-sub"></span></span>`;
      btn.querySelector('.step-title').textContent = st.title;
      btn.querySelector('.step-sub').textContent = st.short;
      btn.addEventListener('click', () => jumpToStepEnd(i));
      li.appendChild(btn);
      stepList.appendChild(li);
    });

    // Layer toggles
    layerList.innerHTML = '';
    currentLesson.layers.forEach((layer) => {
      const label = document.createElement('label');
      label.className = 'layer-toggle';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = visibleLayers[layer.id] !== false;
      cb.addEventListener('change', () => {
        if (currentLesson.spheres) pause(false);
        visibleLayers[layer.id] = cb.checked;
        drawCurrentFrame();
      });
      const dot = document.createElement('span');
      dot.className = 'layer-dot';
      dot.style.background = layer.color;
      const text = document.createElement('span');
      text.textContent = layer.label;
      label.appendChild(cb);
      label.appendChild(dot);
      label.appendChild(text);
      layerList.appendChild(label);
    });

    // Perspective panel visibility
    perspPanel.hidden = !currentLesson.isPerspective;
    dragHint.hidden = !currentLesson.isPerspective;
    canvas.classList.toggle('is-draggable', !!(currentLesson.isPerspective || currentLesson.spheres));
  }

  function loadLesson(id, options) {
    options = options || {};
    const lesson = (!options.flat && studio.models[id]) || ALL_LESSONS[id];
    if (!lesson) return;
    if (dragging) endDrag({ pointerId: dragStart.id });
    currentLesson = lesson;
    StudyDesk.select(id);
    mode.hidden = !studio.models[id];
    mode.textContent = lesson.spheres ? '二维画法' : '三维拆解';
    btnExportSvg.title = lesson.spheres ? "导出当前三维视图（SVG 内嵌 PNG）" : "导出 SVG（矢量笔触与文字，内嵌纸纹）";
    tools.hidden = !lesson.spheres;
    board.classList.toggle('sphere-view', !!lesson.spheres);
    if (lesson.spheres) {
      studio.reset(lesson);
      split.value = '0';
    }
    classroom.resetGaze();
    openModel.hidden = !lesson.paper;
    const paper = lesson.paper || { width: SE.WIDTH, height: SE.HEIGHT };
    if (canvas.width !== paper.width || canvas.height !== paper.height) {
      canvas.width = paper.width;
      canvas.height = paper.height;
    }
    board.style.setProperty('--paper-ratio', paper.width / paper.height);
    board.classList.toggle('portrait', paper.height > paper.width);
    document.querySelector('.inspector').scrollTop = 0;
    stopAt = Infinity;

    tabBtns.forEach((b) => {
      const active = b.dataset.lesson === id;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (lesson.isPerspective && lesson.defaultCam) {
      ctrlYaw.min = String(lesson.cameraLimits?.minYaw ?? 15);
      ctrlYaw.max = String(lesson.cameraLimits?.yaw ?? 75);
      ctrlDist.min = String(lesson.cameraLimits?.minDist ?? 7.2);
      ctrlDist.max = String(lesson.cameraLimits?.dist ?? 18);
      ctrlEye.min = String(lesson.cameraLimits?.minEye ?? 1.35);
      ctrlEye.max = String(lesson.cameraLimits?.eye ?? 4.4);
      camParams = Object.assign({}, lesson.defaultCam);
      syncCamReadouts();
    }

    visibleLayers = {};
    lesson.layers.forEach((l) => {
      visibleLayers[l.id] = l.defaultOn !== false;
    });

    rebuildOps();
    buildSidebar();
    lastActiveStep = -1;

    if (options.showComplete) {
      stepFloat = numSteps();
      pause();
    } else {
      stepFloat = 0;
      play();
    }
    updateStepUI(true);
    drawCurrentFrame();
  }

  function loop(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.08, (ts - lastTs) / 1000);
    lastTs = ts;

    const boundary = Math.min(stopAt, stopEach.checked ? Math.floor(stepFloat) + 1 : Infinity);
    const duration = durationAt(Math.floor(stepFloat));
    stepFloat = classroom.advance(stepFloat, dt * speed, duration);
    if (stepFloat >= boundary) {
      stepFloat = boundary;
      stopAt = Infinity;
      pause();
      return;
    }
    if (stepFloat >= numSteps()) {
      stepFloat = numSteps();
      playing = false;
      syncPlayButton();
      drawCurrentFrame();
      rafId = null;
      return;
    }

    drawCurrentFrame();
    rafId = requestAnimationFrame(loop);
  }

  // A hidden component or an exploded view is a paused inspection.
  // Restore the intact form before advancing the sculpting clock.
  function resumeSculpture() {
    if (!currentLesson.spheres) return;
    studio.pose.spread = 0;
    split.value = '0';
    layerList.querySelectorAll('input').forEach((input, i) => {
      input.checked = true;
      visibleLayers[currentLesson.layers[i].id] = true;
    });
  }

  function play() {
    resumeSculpture();
    if (stepFloat >= numSteps()) {
      classroom.resetGaze();
      stepFloat = 0;
    }
    playing = true;
    lastTs = 0;
    syncPlayButton();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function pause(redraw = true) {
    playing = false;
    syncPlayButton();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (redraw) drawCurrentFrame();
  }

  function togglePlay() {
    if (playing) pause();
    else play();
  }

  function seek(value) {
    resumeSculpture();
    classroom.resetGaze(value);
    stopAt = Infinity;
    pause(false);
    stepFloat = Math.max(0, Math.min(value, numSteps()));
    lastActiveStep = -1;
    drawCurrentFrame();
  }

  function jumpToStepEnd(idx) {
    seek(idx + 1);
  }
  function prevStep() {
    seek(Math.ceil(stepFloat) - 1);
  }
  function nextStep() {
    seek(Math.floor(stepFloat) + 1);
  }

  function replay() {
    classroom.resetGaze();
    stopAt = Infinity;
    stepFloat = 0;
    lastActiveStep = -1;
    play();
  }

  // Wire controls
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => loadLesson(btn.dataset.lesson));
  });

  document.querySelectorAll('[data-practice]').forEach((btn) =>
    btn.addEventListener('click', () => {
      loadLesson(btn.dataset.practice);
      document.querySelector('.inspector').scrollTop = 0;
    }),
  );
  document.getElementById('repeat-step').addEventListener('click', () => {
    const idx = activeStepIndex();
    classroom.resetGaze(idx);
    stepFloat = idx + 1e-8;
    stopAt = idx + 1;
    play();
  });
  btnPlay.addEventListener('click', togglePlay);
  btnPrev.addEventListener('click', prevStep);
  btnNext.addEventListener('click', nextStep);
  btnReplay.addEventListener('click', replay);

  timeline.addEventListener('input', () => {
    const value = Number(timeline.value);
    const tick = ticks.findIndex(t => Math.round(t) === value);
    if (tick >= 0) return seek(tick);
    const i = ticks.findIndex(t => t > value) - 1;
    seek(i + (value - ticks[i]) / (ticks[i + 1] - ticks[i]));
  });

  speedSelect.addEventListener('change', () => {
    speed = Number(speedSelect.value) || 1.0;
  });

  // Perspective sliders
  function onCamInput() {
    camParams.yawDeg = Number(ctrlYaw.value);
    camParams.eyeY = Number(ctrlEye.value);
    camParams.dist = Number(ctrlDist.value);
    syncCamReadouts();
    rebuildOps();
    drawCurrentFrame();
  }
  ctrlYaw.addEventListener('input', onCamInput);
  ctrlEye.addEventListener('input', onCamInput);
  ctrlDist.addEventListener('input', onCamInput);

  btnResetCam.addEventListener('click', () => {
    if (!currentLesson.defaultCam) return;
    camParams = Object.assign({}, currentLesson.defaultCam);
    syncCamReadouts();
    rebuildOps();
    drawCurrentFrame();
  });

  mode.onclick = () => loadLesson(currentLesson.id, {flat: !!currentLesson.spheres});
  split.oninput = () => {
    pause(false);
    studio.pose.spread = Number(split.value) / 100;
    drawCurrentFrame();
  };
  resetView.onclick = () => {
    studio.reset(currentLesson);
    split.value = '0';
    drawCurrentFrame();
  };

  // Direct canvas dragging for perspective lessons
  let cameraFrame = null;
  function flushCamera() {
    if (cameraFrame === null) return;
    cancelAnimationFrame(cameraFrame);
    cameraFrame = null;
    if (!currentLesson.spheres) {
      syncCamReadouts();
      rebuildOps();
    }
    drawCurrentFrame();
  }
  let dragging = false;
  let dragStart = null;
  let dragCamStart = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (dragging || e.button !== 0 || !(currentLesson.isPerspective || currentLesson.spheres)) return;
    dragging = true;
    dragStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (currentLesson.spheres) pause(false);
    dragCamStart = Object.assign({}, currentLesson.spheres ? studio.pose : camParams);
    canvas.classList.add('is-dragging');
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== dragStart.id) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (currentLesson.spheres) {
      studio.pose.yaw = dragCamStart.yaw + dx * 6 / canvas.clientWidth;
      studio.pose.pitch = Math.max(-1.45, Math.min(1.45, dragCamStart.pitch + dy * 4 / canvas.clientWidth));
      cameraFrame ??= requestAnimationFrame(flushCamera);
      return;
    }
    camParams.yawDeg = Math.max(
      Number(ctrlYaw.min),
      Math.min(Number(ctrlYaw.max), dragCamStart.yawDeg + dx * 0.14),
    );
    camParams.eyeY = Math.max(
      Number(ctrlEye.min),
      Math.min(Number(ctrlEye.max), dragCamStart.eyeY - dy * 0.008),
    );
    cameraFrame ??= requestAnimationFrame(flushCamera);
  });

  function endDrag(e) {
    if (!dragging || e.pointerId !== dragStart.id) return;
    flushCamera();
    dragging = false;
    canvas.classList.remove('is-dragging');
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('model-view').open) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.target.closest('input,select,textarea,[contenteditable]')) return;
    if (e.code === 'Space' && e.target.closest('button')) return;
    if (e.repeat && (e.code === 'Space' || e.code === 'KeyR')) {
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      prevStep();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      nextStep();
    } else if (e.key === 'r' || e.key === 'R') {
      replay();
    }
  });

  // Export PNG / SVG
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  btnExportPng.addEventListener('click', () => {
    const name = `${currentLesson.id}-step${activeStepIndex() + 1}.png`;
    const snapshot = document.createElement('canvas');
    snapshot.width = canvas.width;
    snapshot.height = canvas.height;
    if (currentLesson.spheres) snapshot.getContext('2d').drawImage(canvas, 0, 0);
    else SE.renderFrame(snapshot.getContext('2d'), ops, stepFloat, visibleLayers, {
      realistic: classroom.active(),
      showPencil: false,
    });
    snapshot.toBlob((blob) => {
      if (blob) downloadBlob(blob, name);
    }, 'image/png');
  });

  btnExportSvg.addEventListener('click', () => {
    const svg = currentLesson.spheres
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="700"><image width="1120" height="700" href="${canvas.toDataURL()}"/></svg>`
      : SE.exportSVG(ops, stepFloat, visibleLayers, currentLesson.title, {
      realistic: classroom.active(),
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `${currentLesson.id}-step${activeStepIndex() + 1}.svg`);
  });

  // Respect prefers-reduced-motion: show completed initial composition unless user clicks play
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  loadLesson('pepper', { showComplete: prefersReduced });
})();
