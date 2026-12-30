// Each row pairs two independent teaching milestones. The 2D drawing is
// constructed from the original lesson, never traced from the rendered model.
window.StudyComparison = (() => {
  const pairs = {
    pepper: [
      ['定比例', 2, 2, '用圆柱的宽度比果身的高度。落到纸上，先框住最高点、最低点和左右最宽处。'],
      ['找果瓣', 4, 3, '看每组球的球心怎样向果底靠拢。画面上只取能说明果瓣起伏的几组大小圆。'],
      ['切外形', 7, 4, '先把视线沿外缘走一圈。用短直线切掉球与球之间多余的角，注意果肩和果底的宽窄。'],
      ['连轮廓', 11, 5, '果肩圆，果底略收。沿相邻圆的外缘把直线接成弧，在前后果瓣交叠处加重一笔。']
    ],
    face: [
      ['定朝向', 1, 1, '量出颅球的直径，比较侧面椭圆的中心偏向哪一边，再看椭圆横向收窄了多少。'],
      ['接下颌', 3, 3, '下颌块从颅球前下方接出。对照耳前和下巴的位置，先用直线概括下颌的转折。'],
      ['排五官', 6, 4, '眼球、鼻锥和口部横柱都贴着面部转。画出面中线，再比较远近两侧五官的宽度。'],
      ['收轮廓', 12, 5, '从额角沿颧骨走到下巴，找轮廓改变方向的位置。画眉眼和嘴角时，记住它们包在曲面上。']
    ]
  };

  const carvingPairs = [
    ['定外框', 1, 1, '三维蓝框有深度，二维矩形量的是纸上的宽高。两边都把果柄留在果身范围以外。'],
    ['切肩部', 4, 2, '肩部的斜面转到侧面还看得见。落到纸上，先比较上方两角空白的形状。'],
    ['收果底', 3, 3, '降低水平截面，观察果底怎么收窄。纸上用两侧斜线控制底部宽度。'],
    ['刻瓣沟', 6, 5, '外切线只能找到凸出的部分。回到果蒂和果底的凹口，找瓣沟从哪里开始。']
  ];

  function setup(currentStep, openLesson) {
    const dialog = document.getElementById('comparison');
    const preview = document.getElementById('comparison-preview');
    const button = document.getElementById('compare-studies');
    const controls = dialog.querySelector('.model-switch');
    const [solid, flat] = [...dialog.querySelectorAll('canvas')].map(c => c.getContext('2d'));
    const openSolid = document.getElementById('open-solid');
    const openFlat = document.getElementById('open-flat');
    const sheet = document.createElement('canvas');
    sheet.width = SketchEngine.WIDTH;
    sheet.height = SketchEngine.HEIGHT;
    const ctx = sheet.getContext('2d');
    let lesson, strokes, previewStrokes, stages;

    function sketch(target, step, ops = strokes) {
      SketchEngine.renderFrame(ctx, ops, step, {}, {});
      const size = target.canvas.width;
      target.drawImage(sheet, (sheet.width - sheet.height) / 2, 0, sheet.height, sheet.height,
        0, 0, size, size);
    }

    function select(item) {
      lesson = item;
      stages = lesson.carve ? carvingPairs : pairs[lesson.id];
      const available = !!stages;
      preview.hidden = !lesson.spheres;
      button.hidden = !available || !!lesson.spheres;
      if (!available) return;
      // Long marginal captions belong to the full lesson, not the square proof.
      strokes = (lesson.carve ? PepperCarving.drawing : OrganicLessons[lesson.id]).build().filter(op => op.type !== 'label');
      previewStrokes = strokes.map(op => ({
        ...op,
        width: Math.max(2.6, (op.width || 1.4) * 1.8),
        alpha: Math.min(1, (op.alpha ?? 1) * 1.35)
      }));
      if (lesson.spheres) sketch(preview.querySelector('canvas').getContext('2d'), 5, previewStrokes);
    }

    function show(index) {
      const [, modelStep, paperStep, tip] = stages[index];
      [...controls.children].forEach((b, i) => b.setAttribute('aria-pressed', String(index === i)));
      SphereStudies.thumb(solid, lesson.carve ? PepperCarving.model : SphereStudies.models[lesson.id], modelStep - 1);
      sketch(flat, paperStep);
      dialog.querySelector('p').textContent = tip;
      openSolid.textContent = '看三维第 ' + modelStep + ' 步';
      openFlat.textContent = '看二维第 ' + paperStep + ' 步';
      openSolid.onclick = () => { dialog.close(); openLesson(lesson.id, false, modelStep); };
      openFlat.onclick = () => { dialog.close(); openLesson(lesson.id, true, paperStep); };
    }

    button.onclick = preview.onclick = () => {
      const step = currentStep();
      controls.replaceChildren(...stages.map(([title], i) => {
        const b = document.createElement('button');
        b.textContent = title;
        b.onclick = () => show(i);
        return b;
      }));
      const key = lesson.spheres ? 1 : 2;
      if (lesson.carve) {
        // The carving cuts the bottom before the shoulders. The flat
        // drawing does the opposite, so the two columns need not be sorted.
        const nearest = stages.reduce((a,b) => Math.abs(b[key]-step) < Math.abs(a[key]-step) ? b : a);
        show(stages.indexOf(nearest));
      } else {
        const index = stages.findIndex(pair => pair[key] >= step);
        show(index < 0 ? stages.length - 1 : index);
      }
      dialog.showModal();
    };
    return { select };
  }
  return { setup };
})();
