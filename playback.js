// Paper positions are measured in source steps. One clock schedules both the
// moving pencil and the pauses to look up at the plaster model.
window.Playback = (() => {
  'use strict';
  const tones = [
    ['先分明暗', '找交界线和大投影', '先眯眼看大块明暗，轻轻标出背光面的边界和投影的形状。'],
    ['统一暗部', '留住反光，控制亮度', '用一层交叉线把暗面连起来，让反光仍留在暗部里。'],
    ['从暗部推向灰面', '排线顺着形体转折', '从交界线向亮面逐渐减轻笔压，保留纸白。'],
    ['刻画互投影', '观察落在曲面上的影子', '比较横柱和圆锥投下的影子，留意边缘的虚实。'],
    ['加深转折', '强化交界线与前棱', '只加重最实的一段，向两边轻轻散开。'],
    ['收好桌面投影', '压实底脚，远处放松', '从接触处向外减轻笔压，检查静物是否稳稳落在桌面上。']
  ];
  const presets = { quick: 150, guided: 600, full: null };

  function chaptersFor(lesson, ops) {
    const chapters = lesson.steps.map((step, i) => ({ ...step, source: i, from: i, to: i + 1 }));
    if (!ops.shadeSeconds) return chapters;
    // A phase ends at a real pen lift. The next phase owns the travel to
    // its first stroke. Never split a line or invent strokes for hidden faces.
    const last = chapters.pop().source;
    for (const op of ops) {
      if (op.kind !== 'hatching') continue;
      if (chapters.at(-1).phase !== op.phase) {
        const [title, short, tip] = tones[op.phase];
        chapters.push({ title, short, tip, source: last, phase: op.phase, from: chapters.at(-1).to });
      }
      chapters.at(-1).to = last + op.t1;
    }
    chapters.at(-1).to = last + 1;
    return chapters;
  }

  function plan(lesson, ops, preset = 'full', looks = []) {
    const chapters = chaptersFor(lesson, ops);
    const timed = !!ops.shadeSeconds;
    const target = timed ? presets[preset] : null;
    const cues = looks.filter(c => preset === 'full' || (preset === 'guided' && Number.isInteger(c.at)))
      .map(c => ({ ...c, rise: c.at === 0 ? 0 : .56, fall: .66 }));
    const looking = cues.reduce((sum, c) => sum + c.hold + c.rise + c.fall, 0);
    // Retiming leaves the stroke positions, pressures and rehearsal paths alone.
    const weights = chapters.map(ch => {
      const seconds = ch.phase != null ? ops.shadeSeconds : ops.motionSeconds?.[ch.source];
      return (ch.to - ch.from) * (seconds || ch.seconds || lesson.seconds || 2.65);
    });
    const scale = target ? (target - looking) / weights.reduce((sum, value) => sum + value, 0) : 1;
    const segments = [];
    let elapsed = 0, cue = 0;
    for (const [index, chapter] of chapters.entries()) {
      const { from, to } = chapter;
      const rate = scale * weights[index] / (to - from);
      chapter.start = elapsed;
      let at = from;
      function drawUntil(position) {
        if (position <= at) return;
        const end = elapsed + (position - at) * rate;
        segments.push({ from: at, to: position, start: elapsed, end, index });
        elapsed = end;
        at = position;
      }
      while (cue < cues.length && cues[cue].at < to) {
        const gaze = cues[cue++];
        drawUntil(gaze.at);
        const end = elapsed + gaze.rise + gaze.hold + gaze.fall;
        segments.push({ from: at, to: at, start: elapsed, end, gaze, index });
        elapsed = end;
      }
      drawUntil(to);
      chapter.end = elapsed;
    }
    const total = elapsed;
    function sample(seconds) {
      const t = Math.min(total, Math.max(0, seconds));
      // At an exact boundary show the completed sheet, before the next look.
      const s = segments.find(item => t <= item.end);
      const fraction = (t - s.start) / (s.end - s.start);
      const position = t === s.end ? s.to : s.from + (s.to - s.from) * fraction;
      const glance = s.gaze && t > s.start && t < s.end ? { ...s.gaze, elapsed: t - s.start } : null;
      return { position, glance, index: s.index };
    }
    function timeAt(position) {
      if (position <= 0) return 0;
      const s = segments.find(item => !item.gaze && position <= item.to);
      if (!s || position === s.to) return s?.end ?? total;
      return s.start + (s.end - s.start) * (position - s.from) / (s.to - s.from);
    }
    // A camera change can give a shading phase a new duration or hide it.
    function bookmark(seconds) {
      const { index, position } = sample(seconds);
      const { from, to, source, phase } = chapters[index];
      return { source, phase, fraction: (position - from) / (to - from) };
    }
    function restore(mark) {
      const ch = chapters.find(c => c.source === mark?.source && c.phase === mark.phase);
      if (!ch) return chapters.find(c => c.phase > mark?.phase)?.start ?? 0;
      if (mark.fraction >= 1) return ch.end;
      if (!(mark.fraction > 0)) return ch.start;
      return timeAt(ch.from + (ch.to - ch.from) * mark.fraction);
    }
    return { chapters, total, sample, timeAt, bookmark, restore };
  }

  function clock(seconds) {
    const value = Math.floor(seconds + 1e-6);
    const pair = n => String(n).padStart(2, '0');
    const h = Math.floor(value / 3600);
    return (h ? h + ':' : '') + pair(Math.floor(value / 60) % 60) + ':' + pair(value % 60);
  }
  return { plan, clock };
})();
