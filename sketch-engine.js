/**
 * Procedural Graphite Sketch Engine
 * - Deterministic seeded wobble (zero flicker between frames)
 * - Cotton rag paper tooth background cached offscreen
 * - Exact arc-length progressive stroke reveal with pencil-tip indicator
 * - Supports Canvas2D rendering and clean vector SVG export
 */
(function (global) {
  'use strict';

  const WIDTH = 1120;
  const HEIGHT = 700;

  const PALETTE = {
    paper: '#f7f7f4',
    graphite: '#262a2e',
    graphiteMid: '#4c545c',
    graphiteSoft: '#7f878f',
    graphiteGhost: '#b2b8be',
    blue: '#3270a3',
    blueSoft: 'rgba(50, 112, 163, 0.55)',
    teal: '#277876',
    tealSoft: 'rgba(39, 120, 118, 0.52)',
    red: '#b6403b',
    redSoft: 'rgba(182, 64, 59, 0.72)',
    refTint: '#9aa3aa',
    hatch: 'rgba(38, 42, 46, 0.24)',
    shade: 'rgba(38, 42, 46, 0.075)',
  };

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function easeInOutQuad(t) {
    t = clamp01(t);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function easeOutCubic(t) {
    t = clamp01(t);
    return 1 - Math.pow(1 - t, 3);
  }

  // Build cotton-rag paper texture once onto an offscreen canvas
  let cachedPaper = null;
  function getPaperCanvas() {
    if (cachedPaper) return cachedPaper;
    const c = document.createElement('canvas');
    c.width = WIDTH;
    c.height = HEIGHT;
    const ctx = c.getContext('2d');

    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Gentle warm/cool vignette like natural daylight across a drawing board
    const vig = ctx.createRadialGradient(
      WIDTH * 0.48,
      HEIGHT * 0.42,
      WIDTH * 0.12,
      WIDTH * 0.5,
      HEIGHT * 0.5,
      WIDTH * 0.68
    );
    vig.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
    vig.addColorStop(1, 'rgba(182, 190, 194, 0.18)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Fine cold-pressed paper tooth speckle
    const rng = mulberry32(4099);
    const img = ctx.getImageData(0, 0, WIDTH, HEIGHT);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng() - 0.5) * 9.5;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - 0.6));
    }
    ctx.putImageData(img, 0, 0);

    // Very subtle cotton fibers
    ctx.save();
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 190; i++) {
      const x = rng() * WIDTH;
      const y = rng() * HEIGHT;
      const len = 6 + rng() * 16;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle =
        rng() > 0.5 ? 'rgba(140, 148, 152, 0.08)' : 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();

    cachedPaper = c;
    return c;
  }

  // Subdivide and perturb a polyline into a natural hand-drawn graphite stroke
  function buildWobblyPoints(points, seed, roughness, closed, overshoot) {
    const rng = mulberry32(seed);
    if (points.length < 2) return points.slice();

    const out = [];
    const totalSegs = closed ? points.length : points.length - 1;

    for (let i = 0; i < totalSegs; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.001) continue;

      const nx = -dy / len;
      const ny = dx / len;

      // Tiny start/end extension for authentic drafting feel
      let sx = a.x;
      let sy = a.y;
      let ex = b.x;
      let ey = b.y;
      if (!closed && overshoot > 0) {
        if (i === 0) {
          sx -= (dx / len) * overshoot * (0.4 + rng() * 0.6);
          sy -= (dy / len) * overshoot * (0.4 + rng() * 0.6);
        }
        if (i === totalSegs - 1) {
          ex += (dx / len) * overshoot * (0.4 + rng() * 0.6);
          ey += (dy / len) * overshoot * (0.4 + rng() * 0.6);
        }
      }

      const stepSize = roughness > 0.2 ? 12 : 28;
      const steps = Math.max(2, Math.min(28, Math.ceil(len / stepSize)));

      // Gentle overall bow for longer lines (like freehand wrist arc)
      const bow = roughness > 0 ? (rng() - 0.5) * Math.min(2.6, len * 0.014) * roughness : 0;

      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const arch = Math.sin(t * Math.PI) * bow;
        const jitter =
          roughness > 0
            ? (rng() - 0.5) * roughness * 1.15 * (s === 0 && i === 0 ? 0.35 : 1)
            : 0;
        out.push({
          x: sx + (ex - sx) * t + nx * (arch + jitter),
          y: sy + (ey - sy) * t + ny * (arch + jitter),
        });
      }

      if (i === totalSegs - 1) {
        const endJit = roughness > 0 ? (rng() - 0.5) * roughness * 0.5 : 0;
        out.push({
          x: ex + nx * endJit,
          y: ey + ny * endJit,
        });
      }
    }

    if (closed && out.length > 1) {
      out.push({ x: out[0].x, y: out[0].y });
    }
    return out;
  }

  // Convert cubic Bezier chain into sampled polyline points
  function sampleCubic(p0, p1, p2, p3, steps) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      pts.push({
        x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
        y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
      });
    }
    return pts;
  }

  function sampleSmoothCurve(anchors, closed, tension, perSeg) {
    const pts = [];
    const n = anchors.length;
    if (n < 2) return anchors.slice();
    const k = tension == null ? 0.25 : tension;
    const steps = perSeg || 12;
    const count = closed ? n : n - 1;

    for (let i = 0; i < count; i++) {
      const p0 = anchors[(i - 1 + n) % n];
      const p1 = anchors[i];
      const p2 = anchors[(i + 1) % n];
      const p3 = anchors[(i + 2) % n];

      const cp1 = !closed && i === 0
        ? { x: p1.x + (p2.x - p1.x) * k, y: p1.y + (p2.y - p1.y) * k }
        : { x: p1.x + (p2.x - p0.x) * k, y: p1.y + (p2.y - p0.y) * k };
      const cp2 = !closed && i === n - 2
        ? { x: p2.x - (p2.x - p1.x) * k, y: p2.y - (p2.y - p1.y) * k }
        : { x: p2.x - (p3.x - p1.x) * k, y: p2.y - (p3.y - p1.y) * k };

      const seg = sampleCubic(p1, cp1, cp2, p2, steps);
      if (i > 0) seg.shift();
      for (let j = 0; j < seg.length; j++) pts.push(seg[j]);
    }
    return pts;
  }

  function sampleEllipse(cx, cy, rx, ry, rotRad, segments, startAngle, endAngle) {
    const segs = segments || 56;
    const a0 = startAngle == null ? 0 : startAngle;
    const a1 = endAngle == null ? Math.PI * 2 : endAngle;
    const rot = rotRad || 0;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      pts.push({
        x: cx + lx * cos - ly * sin,
        y: cy + lx * sin + ly * cos,
      });
    }
    return pts;
  }

  function sampleArc(cx, cy, r, startAngle, endAngle, segments) {
    return sampleEllipse(cx, cy, r, r, 0, segments || 36, startAngle, endAngle);
  }

  function polylineLength(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return total;
  }

  // Return truncated polyline up to fraction [0..1] of arc length, plus head tip
  function slicePolyline(pts, frac) {
    if (frac >= 0.999) return { pts, tip: pts[pts.length - 1] };
    if (frac <= 0 || pts.length < 2) return { pts: [], tip: pts[0] || null };

    const total = polylineLength(pts);
    const target = total * frac;
    let acc = 0;
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= target) {
        const t = seg > 0 ? (target - acc) / seg : 0;
        const tip = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        out.push(tip);
        return { pts: out, tip };
      }
      out.push(b);
      acc += seg;
    }
    return { pts: out, tip: out[out.length - 1] };
  }

  // Compute alpha fade factor if element declares fadeFromStep / fadeTo
  function computeOpacity(op, stepFloat) {
    const base = op.alpha == null ? 1 : op.alpha;
    if (op.fadeAfter != null && stepFloat > op.fadeAfter) {
      const fadeDur = op.fadeDur == null ? 0.55 : op.fadeDur;
      const t = clamp01((stepFloat - op.fadeAfter) / fadeDur);
      const target = op.fadeTo == null ? 0.16 : op.fadeTo;
      return base + (target - base) * easeInOutQuad(t);
    }
    return base;
  }

  // Draw a wobbly pencil stroke onto Canvas2D context
  function drawGraphitePath(ctx, rawPts, opts) {
    if (!rawPts || rawPts.length < 2) return;
    const stroke = opts.color || PALETTE.graphite;
    const width = opts.width || 1.6;
    const rough = opts.roughness == null ? 0.75 : opts.roughness;
    const doublePass = opts.doublePass !== false && width >= 1.15 && !opts.dash;
    const seed = opts.seed || 1;
    const alpha = opts.alpha == null ? 1 : opts.alpha;
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    if (opts.dash) ctx.setLineDash(opts.dash);

    // Primary stroke
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(rawPts[0].x, rawPts[0].y);
    for (let i = 1; i < rawPts.length; i++) {
      ctx.lineTo(rawPts[i].x, rawPts[i].y);
    }
    ctx.stroke();

    // Subtle secondary graphite pass for authentic hand-sketched density
    if (doublePass && rough > 0.15) {
      const rng = mulberry32(seed + 7919);
      const ox = (rng() - 0.5) * 1.15;
      const oy = (rng() - 0.5) * 1.15;
      ctx.globalAlpha = alpha * 0.34;
      ctx.lineWidth = Math.max(0.65, width * 0.62);
      ctx.beginPath();
      ctx.moveTo(rawPts[0].x + ox, rawPts[0].y + oy);
      for (let i = 1; i < rawPts.length; i++) {
        ctx.lineTo(rawPts[i].x + ox, rawPts[i].y + oy);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  // Convert primitive op to raw sample points
  function primitiveToPoints(op) {
    if (op.type === 'line') {
      return [
        { x: op.x1, y: op.y1 },
        { x: op.x2, y: op.y2 },
      ];
    }
    if (op.type === 'polyline') {
      return op.closed ? op.points.concat([op.points[0]]) : op.points.slice();
    }
    if (op.type === 'rect') {
      return [
        { x: op.x, y: op.y },
        { x: op.x + op.w, y: op.y },
        { x: op.x + op.w, y: op.y + op.h },
        { x: op.x, y: op.y + op.h },
        { x: op.x, y: op.y },
      ];
    }
    if (op.type === 'ellipse') {
      return sampleEllipse(
        op.cx,
        op.cy,
        op.rx,
        op.ry,
        op.rot || 0,
        op.segments || 52,
        op.startAngle,
        op.endAngle
      );
    }
    if (op.type === 'curve') {
      return sampleSmoothCurve(op.points, !!op.closed, op.tension, op.perSeg || 12);
    }
    if (op.type === 'arc') {
      return sampleArc(op.cx, op.cy, op.r, op.startAngle, op.endAngle, op.segments || 34);
    }
    return [];
  }

  // Render a single primitive op with reveal progress [0..1]
  function renderOpCanvas(ctx, op, progress, stepFloat) {
    if (progress <= 0) return null;
    const opacity = computeOpacity(op, stepFloat);
    if (opacity <= 0.01) return null;

    const seed = hashString(op.id || JSON.stringify(op).slice(0, 64));

    // Soft polygon fill (shading planes / reference silhouettes)
    if (op.type === 'fill') {
      const a = opacity * easeOutCubic(progress);
      if (a <= 0.005) return null;
      const pts = op.curve
        ? sampleSmoothCurve(op.points, true, op.tension, 10)
        : op.points;
      if (!pts || pts.length < 3) return null;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = op.color || PALETTE.shade;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return null;
    }

    // Parallel pencil hatching clipped to a polygon/smooth shape
    if (op.type === 'hatch') {
      const pts = op.curve
        ? sampleSmoothCurve(op.points, true, op.tension, 10)
        : op.points;
      if (!pts || pts.length < 3) return null;

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }

      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const diag = Math.hypot(maxX - minX, maxY - minY) * 0.65;
      const spacing = op.spacing || 7;
      const angle = ((op.angle == null ? -42 : op.angle) * Math.PI) / 180;
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const vx = -uy;
      const vy = ux;
      const count = Math.ceil((diag * 2) / spacing);
      const visibleCount = Math.ceil(count * easeOutCubic(progress));
      const rng = mulberry32(seed);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.clip();

      ctx.strokeStyle = op.color || PALETTE.hatch;
      ctx.lineWidth = op.width || 1.05;
      ctx.lineCap = 'round';
      ctx.globalAlpha = opacity;

      for (let i = 0; i < visibleCount; i++) {
        const offset = -diag + i * spacing + (rng() - 0.5) * 1.4;
        const j1 = (rng() - 0.5) * 2.2;
        const j2 = (rng() - 0.5) * 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + vx * offset - ux * (diag + j1), cy + vy * offset - uy * (diag + j1));
        ctx.lineTo(cx + vx * offset + ux * (diag + j2), cy + vy * offset + uy * (diag + j2));
        ctx.stroke();
      }
      ctx.restore();
      return null;
    }

    // Small focal dot (VP1, VP2, tangent point, center mark)
    if (op.type === 'dot') {
      const s = easeOutCubic(progress);
      ctx.save();
      ctx.globalAlpha = opacity * s;
      ctx.fillStyle = op.color || PALETTE.red;
      ctx.beginPath();
      ctx.arc(op.x, op.y, (op.r || 3.6) * (0.6 + 0.4 * s), 0, Math.PI * 2);
      ctx.fill();
      if (op.ring) {
        ctx.strokeStyle = op.color || PALETTE.red;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(op.x, op.y, (op.r || 3.6) + 3.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return null;
    }

    // Crisp Chinese annotation label
    if (op.type === 'label') {
      const a = opacity * easeOutCubic(progress);
      if (a <= 0.02) return null;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = op.font || '600 13px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif';
      ctx.textAlign = op.align || 'left';
      ctx.textBaseline = op.baseline || 'middle';
      if (op.halo !== false) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(247, 247, 244, 0.9)';
        ctx.lineJoin = 'round';
        ctx.strokeText(op.text, op.x, op.y);
      }
      ctx.fillStyle = op.color || PALETTE.graphiteMid;
      ctx.fillText(op.text, op.x, op.y);
      ctx.restore();
      return null;
    }

    // Stroke-based geometry
    const basePts = primitiveToPoints(op);
    if (basePts.length < 2) return null;

    const rough = op.roughness == null ? 0.65 : op.roughness;
    const overshoot = op.overshoot || 0;
    const isClosed =
      op.type === 'rect' ||
      op.type === 'ellipse' && op.startAngle == null ||
      !!op.closed;
    const wobbly = buildWobblyPoints(basePts, seed, rough, false, isClosed ? 0 : overshoot);
    const { pts, tip } = slicePolyline(wobbly, easeInOutQuad(progress));

    drawGraphitePath(ctx, pts, {
      color: op.color || PALETTE.graphite,
      width: op.width || 1.6,
      roughness: rough,
      dash: op.dash || null,
      doublePass: op.doublePass,
      seed,
      alpha: opacity,
    });

    return progress > 0.03 && progress < 0.985 && tip ? { x: tip.x, y: tip.y, color: op.color || PALETTE.graphite } : null;
  }

  // Subtle moving pencil nib indicator shown only while drawing in real time
  function drawPencilTip(ctx, tip) {
    if (!tip) return;
    ctx.save();
    ctx.translate(tip.x, tip.y);

    // Small contact dot
    ctx.fillStyle = tip.color || PALETTE.graphite;
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Tilted wooden pencil silhouette pointing right-up
    ctx.rotate(-0.68);
    ctx.globalAlpha = 0.88;
    // Tip cone
    ctx.fillStyle = '#e6d3b3';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -4.5);
    ctx.lineTo(14, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3b3d40';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Lead point
    ctx.fillStyle = tip.color || '#262a2e';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(5.2, -1.7);
    ctx.lineTo(5.2, 1.7);
    ctx.closePath();
    ctx.fill();

    // Barrel
    ctx.fillStyle = '#3e5463';
    ctx.fillRect(14, -4.5, 38, 9);
    ctx.fillStyle = '#2d3f4a';
    ctx.fillRect(14, 1.2, 38, 3.3);
    ctx.strokeStyle = '#253139';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(14, -4.5, 38, 9);

    ctx.restore();
  }

  // Render an entire frame of ops for a lesson at normalized stepFloat [0..numSteps]
  function renderFrame(ctx, ops, stepFloat, visibleLayers, options) {
    options = options || {};
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.drawImage(getPaperCanvas(), 0, 0);

    // Subtle sheet border & drafting corner marks
    ctx.save();
    ctx.strokeStyle = 'rgba(38, 42, 46, 0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(16.5, 16.5, WIDTH - 33, HEIGHT - 33);
    ctx.restore();

    let activeTip = null;
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.layer && visibleLayers && visibleLayers[op.layer] === false) continue;

      const s = op.step || 0;
      const t0 = op.t0 == null ? 0 : op.t0;
      const t1 = op.t1 == null ? 1 : op.t1;
      const localStep = stepFloat - s;
      if (localStep <= t0) continue;
      const prog = clamp01((localStep - t0) / Math.max(0.01, t1 - t0));

      const tip = renderOpCanvas(ctx, op, prog, stepFloat);
      if (tip && op.type !== 'label' && op.type !== 'dot' && op.layer !== 'ref') {
        activeTip = tip;
      }
    }

    if (options.showPencil && activeTip) {
      drawPencilTip(ctx, activeTip);
    }
  }

  // Export clean vector SVG string of the current rendered state
  function escXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function ptsToSvgD(pts, closed) {
    if (!pts || pts.length < 2) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
    }
    if (closed) d += ' Z';
    return d;
  }

  function exportSVG(ops, stepFloat, visibleLayers, title) {
    const parts = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">`,
      `<title>${escXml(title || '素描结构图')}</title>`,
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="${PALETTE.paper}" />`,
      `<rect x="16.5" y="16.5" width="${WIDTH - 33}" height="${HEIGHT - 33}" fill="none" stroke="rgba(38,42,46,0.14)" stroke-width="1" />`,
    ];

    let clipIdx = 0;
    for (const op of ops) {
      if (op.layer && visibleLayers && visibleLayers[op.layer] === false) continue;
      const s = op.step || 0;
      const t0 = op.t0 == null ? 0 : op.t0;
      const t1 = op.t1 == null ? 1 : op.t1;
      const localStep = stepFloat - s;
      if (localStep <= t0) continue;
      const prog = clamp01((localStep - t0) / Math.max(0.01, t1 - t0));
      const opacity = computeOpacity(op, stepFloat);
      if (opacity <= 0.01) continue;

      const seed = hashString(op.id || JSON.stringify(op).slice(0, 64));

      if (op.type === 'fill') {
        const pts = op.curve ? sampleSmoothCurve(op.points, true, op.tension, 10) : op.points;
        parts.push(`<path d="${ptsToSvgD(pts, true)}" fill="${op.color || PALETTE.shade}" opacity="${(opacity * easeOutCubic(prog)).toFixed(3)}" />`);
      } else if (op.type === 'hatch') {
        const pts = op.curve ? sampleSmoothCurve(op.points, true, op.tension, 10) : op.points;
        const cid = `hc_${clipIdx++}`;
        parts.push(`<defs><clipPath id="${cid}"><path d="${ptsToSvgD(pts, true)}" /></clipPath></defs>`);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const p of pts) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const diag = Math.hypot(maxX - minX, maxY - minY) * 0.65;
        const spacing = op.spacing || 7;
        const ang = ((op.angle == null ? -42 : op.angle) * Math.PI) / 180;
        const ux = Math.cos(ang), uy = Math.sin(ang);
        const vx = -uy, vy = ux;
        const count = Math.ceil((diag * 2) / spacing);
        const visibleCount = Math.ceil(count * easeOutCubic(prog));
        const lines = [];
        for (let i = 0; i < visibleCount; i++) {
          const offset = -diag + i * spacing;
          lines.push(
            `<line x1="${(cx + vx * offset - ux * diag).toFixed(1)}" y1="${(cy + vy * offset - uy * diag).toFixed(1)}" x2="${(cx + vx * offset + ux * diag).toFixed(1)}" y2="${(cy + vy * offset + uy * diag).toFixed(1)}" />`
          );
        }
        parts.push(`<g clip-path="url(#${cid})" stroke="${op.color || PALETTE.hatch}" stroke-width="${op.width || 1.05}" stroke-linecap="round" opacity="${opacity.toFixed(3)}">${lines.join('')}</g>`);
      } else if (op.type === 'dot') {
        parts.push(`<circle cx="${op.x.toFixed(1)}" cy="${op.y.toFixed(1)}" r="${(op.r || 3.6).toFixed(1)}" fill="${op.color || PALETTE.red}" opacity="${opacity.toFixed(3)}" />`);
        if (op.ring) {
          parts.push(`<circle cx="${op.x.toFixed(1)}" cy="${op.y.toFixed(1)}" r="${((op.r || 3.6) + 3.2).toFixed(1)}" fill="none" stroke="${op.color || PALETTE.red}" stroke-width="1.25" opacity="${opacity.toFixed(3)}" />`);
        }
      } else if (op.type === 'label') {
        const anchor = op.align === 'center' ? 'middle' : op.align === 'right' ? 'end' : 'start';
        parts.push(`<text x="${op.x.toFixed(1)}" y="${(op.y + 4).toFixed(1)}" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="13" font-weight="600" text-anchor="${anchor}" fill="${op.color || PALETTE.graphiteMid}" opacity="${(opacity * easeOutCubic(prog)).toFixed(3)}">${escXml(op.text)}</text>`);
      } else {
        const basePts = primitiveToPoints(op);
        if (basePts.length < 2) continue;
        const rough = op.roughness == null ? 0.65 : op.roughness;
        const isClosed = op.type === 'rect' || (op.type === 'ellipse' && op.startAngle == null) || !!op.closed;
        const wobbly = buildWobblyPoints(basePts, seed, rough, false, isClosed ? 0 : op.overshoot || 0);
        const { pts } = slicePolyline(wobbly, easeInOutQuad(prog));
        if (pts.length < 2) continue;
        const dashAttr = op.dash ? ` stroke-dasharray="${op.dash.join(' ')}"` : '';
        parts.push(`<path d="${ptsToSvgD(pts, false)}" fill="none" stroke="${op.color || PALETTE.graphite}" stroke-width="${(op.width || 1.6).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} opacity="${opacity.toFixed(3)}" />`);
      }
    }

    parts.push('</svg>');
    return parts.join('\n');
  }

  global.SketchEngine = {
    WIDTH,
    HEIGHT,
    PALETTE,
    hashString,
    mulberry32,
    clamp01,
    easeInOutQuad,
    easeOutCubic,
    sampleEllipse,
    sampleSmoothCurve,
    renderFrame,
    exportSVG,
  };
})(window);
