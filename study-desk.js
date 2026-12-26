// All exercises share one desk. Previews use the lesson geometry,
// independent of the playback clock and of the learner's layer selections.
window.StudyDesk = (() => {
  const root = document.querySelector('.studio-shell');
  const focus = root.querySelector('.study-focus');
  const reference = root.querySelector('.study-reference');
  const legend = [...root.querySelectorAll('.legend-item')].map(el => el.lastChild);
  const standard = legend.map(node => node.data);
  const keys = {
    pepper: ['取景与比例', '大小圆', '中轴与切角', '果瓣轮廓'],
    face: ['颅骨与下颌', '三庭比例', '中轴与五官', '头像轮廓'],
    'still-life': ['定位与外框', '透视方向', '中轴与切点', '可见轮廓']
  };
  const drawings = {
    pepper: 'M13 7C9 4 3 6 4 12c1 5 2 10 6 9 3 2 5-1 6-1 3 0 5-8 4-11-1-3-4-4-7-2Zm-3 1c-2 4 1 9 0 13m4-13c2 4 0 10 0 12M11 7l2-5 3 1-2 4',
    face: 'M7 21l1-4-3-3 1-4C2 0 20-2 19 9c0 4-4 5-2 12M6 10l-2 3 2 1m2 3 5-2 1-3c4-3 4 2 1 2M6 9l5-1m-4 2h2M6 4c7-1 9 2 9 6',
    'still-life': 'M3 12l6-2 6 2-6 2-6-2v7l6 2 6-2v-7M9 14v7M5 11l4-9 4 9M17 9c0-2 5-2 5 0s-5 2-5 0v10c0 2 5 2 5 0V9',
    'geo-combo': 'M8 4l5-2 4 2v5l5 2v4l-5 2v3l-5 2-4-2v-5l-6-2V9l6-2zM8 4l4 2 5-2m-5 2v5l5-2m-5 2L2 9m10 13v-6l5-2v3m-9-2 4 1m5-2 5-3',
    'cut-circle': 'M2 8l12-4 8 5-12 6zM2 8v7l8 5 12-5V9M10 15v5M4 9c0-4 15-5 15-1s-15 6-15 1ZM2 8l20 1M10 15l4-11',
    'cone-cross': 'M4 19 12 2l8 17c-2 3-14 3-16 0ZM2 9h20v5H2zM5 9v5m14-5v5'
  };
  for (const tab of root.querySelectorAll('.tab-btn')) {
    tab.insertAdjacentHTML('afterbegin', '<svg class="subject" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"><path d="' + drawings[tab.dataset.lesson] + '"/></svg>');
  }

  function setFocus(on) {
    root.classList.toggle('paper-only', on);
    focus.setAttribute('aria-pressed', String(on));
    focus.setAttribute('aria-label', on ? '显示步骤' : '专注画纸');
    focus.querySelector('span').textContent = on ? '显示步骤' : '专注画纸';
  }
  focus.onclick = () => setFocus(!root.classList.contains('paper-only'));
  reference.onclick = () => document.getElementById('open-model').click();

  const canvas = document.getElementById('sketch-canvas');
  const board = canvas.closest('.board-area');
  const header = root.querySelector('.topbar');
  const controls = [header, root.querySelector('.pencil-legend'), root.querySelector('.transport')];
  const observer = new ResizeObserver(() => {
    const height = controls.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
    board.style.setProperty('--controls-height', Math.ceil(height) + 'px');
    board.style.setProperty('--header-height', header.offsetHeight + 'px');
    transform();
  });
  controls.forEach(el => observer.observe(el, { box: 'border-box' }));
  observer.observe(canvas);

  function returnToPaper() {
    if (!matchMedia('(max-width:980px)').matches) return;
    board.focus({ preventScroll: true });
    board.scrollIntoView({ block: 'start' });
  }

  // Manual activation keeps an arrow key in the tablist from seeking the movie.
  const tabs = [...root.querySelectorAll('[role=tab]')];
  function bindTabs(activate) {
    tabs.forEach((tab, i) => {
      tab.onclick = () => {
        if (tab.getAttribute('aria-selected') !== 'true') activate(tab.dataset.lesson);
      };
      tab.onkeydown = e => {
        const offset = { ArrowLeft: -1, ArrowRight: 1, Home: -i, End: tabs.length - 1 - i }[e.key];
        if (offset == null) return;
        e.preventDefault();
        e.stopPropagation();
        tabs[(i + offset + tabs.length) % tabs.length].focus();
      };
    });
  }

  const zoomIn = document.getElementById('zoom-in');
  const zoomOut = document.getElementById('zoom-out');
  const zoomReset = document.getElementById('zoom-reset');
  const levels = [1, 1.25, 1.5, 2, 2.5, 3];
  let level = 0, x = 0, y = 0;
  const zoomed = () => level > 0;
  function transform() {
    const scale = levels[level];
    const limit = (offset, size) => {
      const edge = size * (scale - 1) / 2;
      return Math.max(-edge, Math.min(edge, offset));
    };
    x = limit(x, canvas.clientWidth);
    y = limit(y, canvas.clientHeight);
    canvas.style.transform = level ? 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' : '';
    canvas.classList.toggle('is-zoomed', zoomed());
    zoomReset.textContent = Math.round(scale * 100) + '%';
    zoomOut.disabled = !level;
    zoomIn.disabled = level === levels.length - 1;
  }
  function zoom(delta) {
    if (board.classList.contains('classroom')) delta = 0;
    const old = levels[level];
    level = delta ? Math.max(0, Math.min(levels.length - 1, level + delta)) : 0;
    x *= levels[level] / old;
    y *= levels[level] / old;
    transform();
  }
  function pan(dx, dy) {
    x += dx;
    y += dy;
    transform();
  }
  zoomIn.onclick = () => zoom(1);
  zoomOut.onclick = () => zoom(-1);
  zoomReset.onclick = () => zoom(0);

  let timer;
  function cancelPreview() {
    clearTimeout(timer);
  }
  function select(id) {
    cancelPreview();
    setFocus(false);
    root.dataset.study = id;
    legend.forEach((node, i) => node.data = (keys[id] || standard)[i]);
    for (const tab of tabs) {
      const active = tab.dataset.lesson === id;
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      if (active) root.querySelector('.workspace').setAttribute('aria-labelledby', tab.id);
    }
    zoom(0);
  }

  // Render one thumbnail per task. A camera change can cancel the queue
  // before any obsolete thumbnail reaches a new lesson.
  function preview(lesson, ops, camera, chapters) {
    cancelPreview();
    const thumbs = [...root.querySelectorAll('.step-item canvas')];
    const sheet = document.createElement('canvas');
    const scale = .25;
    sheet.width = (lesson.paper?.width || SketchEngine.WIDTH) * scale;
    sheet.height = (lesson.paper?.height || SketchEngine.HEIGHT) * scale;
    const ctx = sheet.getContext('2d');
    let index = 0, lines;
    function next() {
      if (!thumbs[index]) return;
      const target = thumbs[index].getContext('2d');
      if (lesson.spheres) {
        SphereStudies.thumb(target, lesson, index);
      } else {
        if (!lines) {
          lines = ops.filter(o => o.type !== 'label').map(o => ({
            ...o, width: Math.max(6, (o.width || 1) * 3.8),
            alpha: Math.min(1, (o.alpha ?? 1) * (o.layer === 'shade' ? .85 : 2.2)),
            r: Math.max(o.r || 0, 10), doublePass: false
          }));
          lines.cleanup = ops.cleanup;
          lines.shadeSeconds = ops.shadeSeconds;
        }
        SketchEngine.renderFrame(ctx, lines, chapters[index].to, {}, { scale });
        const comparison = keys[lesson.id] && !lesson.paper && index === chapters.length - 1;
        const fit = 144 / (comparison ? sheet.width : sheet.height);
        const w = fit * sheet.width, h = fit * sheet.height;
        target.imageSmoothingQuality = 'high';
        target.fillStyle = SketchEngine.PALETTE.paper;
        target.fillRect(0, 0, 144, 144);
        target.drawImage(sheet, (144 - w) / 2, (144 - h) / 2, w, h);
      }
      if (++index < thumbs.length) timer = setTimeout(next, 10);
    }
    timer = setTimeout(() => {
      if (lesson.id === 'still-life') {
        const scene = StillLife.scene(camera, false);
        ModelView.render(reference.querySelector('canvas').getContext('2d', { willReadFrequently: true }),
          { scene, triangles: ModelView.mesh(scene) }, 'match');
      }
      timer = setTimeout(next, 0);
    }, lesson.isPerspective ? 90 : 0);
  }
  // Magnify the measured construction without changing either axis scale.
  // The frame diagonals and the principal axes almost coincide in some views.
  function ellipse(shape) {
    const proof = document.getElementById('ellipse-guide');
    proof.hidden = !shape;
    if (!shape) return;
    const ctx = proof.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 300, 108);
    const { rect, center, circle, axes, cuts } = shape;
    const scale = Math.min(166 / (rect[1].x - rect[0].x), 88 / (rect[2].y - rect[0].y));
    const at = p => [94 + (p.x - center.x) * scale, 54 + (p.y - center.y) * scale];
    function stroke(points, color, width, dash = []) {
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.stroke();
    }
    function dot(x, y) {
      ctx.beginPath();
      ctx.arc(x, y, 2.3, 0, 2 * Math.PI);
      ctx.fillStyle = '#b4432b';
      ctx.fill();
    }
    const major = '#086952', ink = '#243431', gray = '#8c948d';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = ink;
    if (!circle) {
      stroke(rect.slice(0, 2).map(at), ink, 2);
      rect.slice(0, 2).forEach(p => dot(...at(p)));
      ctx.fillText('平视柱顶', 214, 58);
      return;
    }
    stroke([...rect, rect[0]].map(at), gray, 1);
    for (let j = 0; j < 2; j++) stroke([rect[j], rect[j + 2]].map(at), gray, 1, [4, 3]);
    stroke([...circle, circle[0]].map(at), ink, 1.4);
    if (shape.angle !== null) stroke(axes[0].map(at), major, 2.4);
    cuts.forEach(cut => dot(...at(cut.contact)));
    for (const [i, label] of ['长轴', '框对角线', '斜切点'].entries()) {
      if (!i && shape.angle === null) continue;
      const y = 30 + i * 24;
      if (i === 2) dot(204, y);
      else stroke([[193, y], [215, y]], i ? gray : major, i ? 1 : 2.4, i ? [4, 3] : []);
      ctx.fillStyle = ink;
      ctx.fillText(label, 223, y + 4);
    }
  }

  return { select, ellipse, preview, cancelPreview, bindTabs, returnToPaper, zoom, zoomed, pan };
})();
