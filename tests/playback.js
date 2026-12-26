// Run with node --test tests/playback.js.
const assert = require('node:assert/strict');
const { test } = require('node:test');
global.window = global;
for (const name of ['sketch-engine', 'perspective-engine', 'still-life', 'model-view', 'hatching', 'sighting', 'playback'])
  require('../' + name);
const lesson = Sighting.lesson(StudioLessons['cone-cross']);
const ops = lesson.build(lesson.defaultCam);
const looks = [{ at: 0, hold: 5.6 }, { at: 1, hold: 1 }, { at: 1.5, hold: 1, review: true }];
const close = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b);

test('Projected axes follow the tilted ellipse and remain perpendicular', () => {
  const ellipse = StillLife.measuredEllipse({x: -10}, {x: 10, y: 2}, {y: -5}, {y: 5});
  const [[, a], [, b]] = ellipse.axes;
  assert(a.x > 0 && a.y > 0);
  close(a.x * b.x + a.y * b.y, 0);
  for (const p of [...ellipse.axes.flat(), ...ellipse.circle]) {
    const x = p.x / 10, y = p.y / 5;
    close(x * x - .8 * x * y + y * y, .84);
  }
  const circle = StillLife.measuredEllipse({x: -5}, {x: 5, y: 0}, {y: -5}, {y: 5});
  assert.equal(circle.angle, null);
  assert.match(ops.notes[9][0].text, /向右下倾 3.7°/);
  assert.match(ops.notes[10][0].text, /向右下倾 1.8°/);
  const preview = camera => lesson.build({ ...lesson.defaultCam, ...camera }, { preview: true });
  const near = preview({ dist: 12 });
  assert.match(near.notes[9][0].text, /向右下倾 35.5°/);
  assert.match(near.notes[10][0].text, /向右下倾 8.3°/);
  const level = preview({ eyeY: StillLife.classroom.column.h });
  assert.match(level.notes[10][0].text, /一条线/);
  assert(!level.some(op => op.kind === 'hatching'));
  assert.match(preview({ eyeY: 3.2 }).notes[10][0].text, /向右上倾.*顶面被挡住/);
});

test('All presets reach the same ink at each chapter and stop before the next look', () => {
  const quick = Playback.plan(lesson, ops, 'quick', looks);
  const guided = Playback.plan(lesson, ops, 'guided', looks);
  const full = Playback.plan(lesson, ops, 'full', looks);
  close(quick.total, 150);
  close(guided.total, 600);
  close(full.total, ops.motionSeconds.reduce((sum, n) => sum + n, ops.shadeSeconds) + 6.26 + 2 * 2.22);
  assert.equal(quick.sample(1).glance, null);
  assert.equal(guided.sample(1).position, 0);
  assert.equal(full.sample(full.timeAt(1)).glance, null);
  assert.equal(full.sample(full.timeAt(1) + 1).glance.elapsed, 1);
  assert.equal(full.sample(full.timeAt(1.5) + .4).glance.review, true);
  assert.equal(guided.sample(guided.timeAt(1.5) + .4).glance, null);
  for (const plan of [quick, guided, full]) {
    assert.equal(plan.chapters.length, 23);
    for (const [index, ch] of plan.chapters.entries()) {
      assert(ch.start < ch.end && ch.from < ch.to);
      close(plan.timeAt(ch.from), ch.start);
      close(plan.timeAt(ch.to), ch.end);
      close(plan.sample(ch.end).position, ch.to);
      assert.equal(plan.sample(ch.end).index, index);
      if (ch.phase != null) {
        const strokes = ops.filter(op => op.phase === ch.phase);
        assert(strokes.length > 0);
        assert(strokes.every(op => op.step + op.t0 >= ch.from && op.step + op.t1 <= ch.to));
      }
    }
    for (let i = 0; i <= 2000; i++) {
      const t = plan.total * i / 2000;
      const frame = plan.sample(t);
      close(plan.sample(plan.timeAt(frame.position)).position, frame.position);
      close(full.sample(full.restore(plan.bookmark(t))).position, frame.position);
    }
  }
  assert.equal(Playback.clock(guided.total), '10:00');
  assert.equal(Playback.clock(3601), '1:00:01');
});

test('A different camera preserves the phase and progress within that phase', () => {
  const near = lesson.build({ ...lesson.defaultCam, dist: 12 });
  const a = Playback.plan(lesson, ops);
  const b = Playback.plan(lesson, near, 'guided');
  for (const chapter of a.chapters) {
    const mark = a.bookmark((chapter.start + chapter.end) / 2);
    const restored = b.bookmark(b.restore(mark));
    assert.equal(restored.source, mark.source);
    assert.equal(restored.phase, mark.phase);
    close(restored.fraction, mark.fraction);
  }
});

test('Short exercises keep their authored step lengths', () => {
  const short = Playback.plan({ steps: [{ seconds: 4 }, {}], seconds: 2 }, []);
  close(short.total, 6);
  close(short.sample(5).position, 1.5);
  assert.equal(short.sample(4).index, 0);
  assert.equal(short.sample(4.01).index, 1);
});
