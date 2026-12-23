// The first three exercises share a desk. Previews use the lesson geometry,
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
    'cone-cross': 'M4 19 12 2l8 17c-2 3-14 3-16 0ZM2 9h20v5H2zM5 9v5m14-5v5'
  };
  for (const tab of root.querySelectorAll('.tab-btn')) {
    tab.insertAdjacentHTML('afterbegin', '<svg class="subject" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"><path d="' + drawings[tab.dataset.lesson] + '"/></svg>');
  }

  function setFocus(on) {
    root.classList.toggle('paper-only', on);
    focus.setAttribute('aria-pressed', String(on));
    focus.querySelector('span').textContent = on ? '显示步骤' : '专注画纸';
  }
  focus.onclick = () => setFocus(!root.classList.contains('paper-only'));
  reference.onclick = () => document.getElementById('open-model').click();

  root.querySelector('.step-list').addEventListener('click', event => {
    if (root.dataset.study && event.target.closest('.step-item') && matchMedia('(max-width:980px)').matches)
      root.querySelector('.board-area').scrollIntoView({block: 'start'});
  });

  let timer;
  function select(id) {
    clearTimeout(timer);
    setFocus(false);
    root.dataset.study = keys[id] ? id : '';
    root.classList.toggle('study-desk', !!keys[id]);
    legend.forEach((node, i) => node.data = (keys[id] || standard)[i]);
  }

  function preview(lesson, ops, camera) {
    if (!keys[lesson.id]) return;
    clearTimeout(timer);
    // Give pointer events priority while a perspective slider is moving.
    timer = setTimeout(() => {
      const portrait = lesson.id === 'still-life';
      if (portrait) {
        const scene = StillLife.scene(camera, false);
        ModelView.render(reference.querySelector('canvas').getContext('2d'),
          { scene, triangles: ModelView.mesh(scene) }, 'match');
      }
      const sheet = document.createElement('canvas');
      sheet.width = lesson.paper?.width || SketchEngine.WIDTH;
      sheet.height = lesson.paper?.height || SketchEngine.HEIGHT;
      const ctx = sheet.getContext('2d');
      // Optical sizing for the small proof. Leave the actual pen widths
      // and the original operations used for export untouched.
      const lines = ops.filter(o => o.type !== 'label').map(o => ({
        ...o, width: Math.max(6, (o.width || 1) * 3.8),
        alpha: Math.min(1, (o.alpha ?? 1) * 2.2),
        r: Math.max(o.r || 0, 10), doublePass: false
      }));
      root.querySelectorAll('.step-item').forEach((button, index) => {
        let thumb = button.querySelector('canvas');
        if (!thumb) {
          thumb = document.createElement('canvas');
          thumb.width = thumb.height = 144;
          thumb.setAttribute('aria-hidden', 'true');
          button.querySelector('.step-text').before(thumb);
        }
        if (lesson.spheres) {
          SphereStudies.thumb(thumb.getContext('2d'), lesson, index);
          return;
        }
        SketchEngine.renderFrame(ctx, lines, index + 1, {}, {});
        const showComparison = !portrait && index === lesson.steps.length - 1;
        const mini = thumb.getContext('2d');
        mini.imageSmoothingQuality = 'high';
        mini.fillStyle = SketchEngine.PALETTE.paper;
        mini.fillRect(0, 0, 144, 144);
        const scale = 144 / (showComparison ? sheet.width : sheet.height);
        const w = scale * sheet.width, h = scale * sheet.height;
        mini.drawImage(sheet, (144 - w) / 2, (144 - h) / 2, w, h);
      });
    }, lesson.isPerspective ? 115 : 0);
  }
  return { select, preview };
})();
