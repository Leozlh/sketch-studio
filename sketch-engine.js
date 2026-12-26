/**
 * Procedural Graphite Sketch Engine
 * - Deterministic seeded wobble (zero flicker between frames)
 * - Cotton rag paper tooth background cached offscreen
 * - Exact arc-length progressive stroke reveal with pencil-tip indicator
 * - Supports Canvas2D rendering and clean vector SVG export
 */
(function (global) {
  'use strict';

  const LABEL_FONT = '600 13px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif';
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
  const paperCache = new Map();
  const toothCache = new Map();

  function getPaperCanvas(width, height, realistic) {
    const key = width + 'x' + height + (realistic ? ':real' : ':std');
    if (paperCache.has(key)) return paperCache.get(key);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');

    ctx.fillStyle = realistic ? '#f5f2ea' : PALETTE.paper;
    ctx.fillRect(0, 0, width, height);

    if (realistic) {
      // Natural diagonal window falloff across a cold-pressed 180g sketch sheet
      const sun = ctx.createLinearGradient(0, 0, width, height * 0.9);
      sun.addColorStop(0, 'rgba(255, 252, 244, 0.28)');
      sun.addColorStop(0.55, 'rgba(246, 241, 230, 0.04)');
      sun.addColorStop(1, 'rgba(196, 188, 174, 0.16)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, width, height);
    } else {
      // Gentle warm/cool vignette like natural daylight across a drawing board
      const vig = ctx.createRadialGradient(
        width * 0.48,
        height * 0.42,
        width * 0.12,
        width * 0.5,
        height * 0.5,
        width * 0.68,
      );
      vig.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
      vig.addColorStop(1, 'rgba(182, 190, 194, 0.18)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }

    // Fine cold-pressed paper tooth speckle (coarser dual-frequency tooth in realistic mode)
    const rng = mulberry32(4099);
    const img = ctx.getImageData(0, 0, width, height);
    const d = img.data;
    const amp = realistic ? 12.5 : 9.5;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const fine = (rng() - 0.5) * amp;
        const grain = realistic
          ? (Math.sin(x * 0.85 + Math.sin(y * 0.37) * 1.6) * Math.cos(y * 0.78 - x * 0.12)) * 2.4
          : 0;
        const n = fine + grain;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - (realistic ? 1.0 : 0.6)));
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle cotton fibers
    ctx.save();
    ctx.lineWidth = 0.6;
    const fiberCount = realistic ? 260 : 190;
    for (let i = 0; i < fiberCount; i++) {
      const x = rng() * width;
      const y = rng() * height;
      const len = 6 + rng() * 18;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(138, 132, 122, 0.075)' : 'rgba(255, 253, 248, 0.18)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();

    paperCache.set(key, c);
    return c;
  }

  // Cold-pressed paper valley overlay: lets microscopic paper grain breathe through
  // layered graphite hatching just like 2B/4B lead catching paper ridges.
  function getPaperToothCanvas(width, height) {
    const key = width + 'x' + height;
    if (toothCache.has(key)) return toothCache.get(key);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(width, height);
    const d = img.data;
    const rng = mulberry32(8191);
    // Low-frequency ridge field on a 3px grid interpolated subtly into pixel valleys
    const gw = Math.ceil(width / 3) + 2;
    const gh = Math.ceil(height / 3) + 2;
    const grid = new Float32Array(gw * gh);
    for (let i = 0; i < grid.length; i++) grid[i] = rng();
    for (let y = 0; y < height; y++) {
      const gy = y / 3;
      const y0 = Math.floor(gy), fy = gy - y0;
      const row0 = y0 * gw, row1 = (y0 + 1) * gw;
      for (let x = 0; x < width; x++) {
        const gx = x / 3;
        const x0 = Math.floor(gx), fx = gx - x0;
        const a = grid[row0 + x0] * (1 - fx) + grid[row0 + x0 + 1] * fx;
        const b = grid[row1 + x0] * (1 - fx) + grid[row1 + x0 + 1] * fx;
        const coarse = a * (1 - fy) + b * fy;
        const valley = coarse * 0.65 + rng() * 0.35;
        const idx = (y * width + x) * 4;
        if (valley > 0.56) {
          const strength = (valley - 0.56) / 0.44;
          d[idx] = 245;
          d[idx + 1] = 242;
          d[idx + 2] = 234;
          d[idx + 3] = Math.round(strength * strength * 96);
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    toothCache.set(key, c);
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
        const jitter = roughness > 0 ? (rng() - 0.5) * roughness * 1.15 * (s === 0 && i === 0 ? 0.35 : 1) : 0;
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

      const cp1 =
        !closed && i === 0
          ? { x: p1.x + (p2.x - p1.x) * k, y: p1.y + (p2.y - p1.y) * k }
          : { x: p1.x + (p2.x - p0.x) * k, y: p1.y + (p2.y - p0.y) * k };
      const cp2 =
        !closed && i === n - 2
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

  // Operations are immutable once a lesson has been constructed.
  const strokes = new WeakMap();
  function strokeData(op, seed, rough) {
    if (!strokes.has(op)) {
      const closed = op.type === 'rect' || (op.type === 'ellipse' && op.startAngle == null) || op.closed;
      const pts = buildWobblyPoints(
        primitiveToPoints(op),
        seed,
        rough,
        false,
        closed ? 0 : op.overshoot || 0,
      );
      const lengths = [0];
      for (let i = 1; i < pts.length; i++) {
        lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      }
      strokes.set(op, { pts, lengths });
    }
    return strokes.get(op);
  }

  function slicePolyline({ pts, lengths }, frac) {
    if (pts.length < 2) return { pts: [], tip: null };
    if (frac >= 1) return { pts, tip: pts[pts.length - 1] };
    const target = lengths[lengths.length - 1] * frac;
    let lo = 1,
      hi = pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const a = pts[lo - 1],
      b = pts[lo];
    const t = (target - lengths[lo - 1]) / (lengths[lo] - lengths[lo - 1] || 1);
    const tip = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    return { pts: pts.slice(0, lo).concat(tip), tip };
  }

  // Compute alpha fade factor if element declares fadeFromStep / fadeTo
  function computeOpacity(op, stepFloat) {
    const base = op.alpha == null ? 1 : op.alpha;
    if (op.cleanup) return base * computeOpacity(op.cleanup, stepFloat);
    if (op.fadeAfter != null && stepFloat > op.fadeAfter) {
      const fadeDur = op.fadeDur == null ? 0.55 : op.fadeDur;
      const t = clamp01((stepFloat - op.fadeAfter) / fadeDur);
      const target = op.fadeTo == null ? 0.16 : op.fadeTo;
      return base + (target - base) * easeInOutQuad(t);
    }
    return base;
  }

  // Draw a wobbly pencil stroke onto Canvas2D context
  function mapRealisticColor(color, layer, opts) {
    if (!opts || !opts.realistic) return color;
    // In seated classroom mode, translate digital drafting colors into authentic
    // graphite grades (2H silvery draft -> HB/2B structure -> subtle warm graphite accent)
    if (layer === 'final') return '#232220';
    if (layer === 'shade') return 'rgba(34, 33, 31, 0.34)';
    if (color === PALETTE.red) return layer === 'marks' ? '#5c3c34' : '#3a3431';
    if (color === PALETTE.blue || color === PALETTE.teal) return layer === 'marks' ? '#4f5150' : '#5e605f';
    if (color === PALETTE.graphiteMid) return '#484744';
    return color;
  }

  function drawTaperedGraphite(ctx, rawPts, opts) {
    const n = rawPts.length;
    if (n < 2) return;
    const stroke = opts.color || PALETTE.graphite;
    const width = opts.width || 1.6;
    const alpha = opts.alpha == null ? 1 : opts.alpha;
    const seed = opts.seed || 1;
    const rough = opts.roughness == null ? 0.65 : opts.roughness;
    const isDash = !!opts.dash;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    if (isDash) {
      ctx.setLineDash(opts.dash);
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(rawPts[0].x, rawPts[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(rawPts[i].x, rawPts[i].y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Divide into short pressure-modulated chunks for natural entry/exit taper & paper-tooth breakup
    const rng = mulberry32(seed + 1337);
    const chunkSize = Math.max(1, Math.min(4, Math.floor(n / 10) || 1));
    const totalLen = n - 1;
    for (let i = 0; i < totalLen; i += chunkSize) {
      const end = Math.min(totalLen, i + chunkSize);
      const u = (i + end) * 0.5 / totalLen;
      // Smooth wrist pressure envelope: soft touch-down, steady middle, wispy lift-off
      const entry = Math.min(1, u / 0.14);
      const exit = Math.min(1, (1 - u) / 0.16);
      const env = Math.sin(Math.min(entry, exit) * Math.PI * 0.5);
      const tooth = 0.78 + rng() * 0.34;
      const wScale = 0.38 + 0.68 * env + (rng() - 0.5) * 0.14 * Math.min(1, rough);
      const aScale = (0.34 + 0.66 * env) * tooth;

      ctx.globalAlpha = Math.min(1, alpha * aScale);
      ctx.lineWidth = Math.max(0.45, width * wScale);
      ctx.beginPath();
      ctx.moveTo(rawPts[i].x, rawPts[i].y);
      for (let k = i + 1; k <= end; k++) ctx.lineTo(rawPts[k].x, rawPts[k].y);
      ctx.stroke();
    }

    // Soft graphite tooth fiber pass (subtle dry pencil width / side-of-lead texture)
    if (width >= 0.9 && rough > 0.1) {
      const passes = width >= 2.0 ? 2 : 1;
      for (let p = 0; p < passes; p++) {
        const pr = mulberry32(seed + 7919 + p * 97);
        const ox = (pr() - 0.5) * (width * 0.55 + 0.7);
        const oy = (pr() - 0.5) * (width * 0.55 + 0.7);
        ctx.globalAlpha = alpha * (p === 0 ? 0.24 : 0.14);
        ctx.lineWidth = Math.max(0.45, width * (p === 0 ? 0.58 : 0.4));
        ctx.beginPath();
        let drawing = true;
        ctx.moveTo(rawPts[0].x + ox, rawPts[0].y + oy);
        for (let i = 1; i < n; i++) {
          // Tiny deterministic skip mimics cold-pressed cotton paper valleys
          if (pr() < 0.08 && i < n - 1) {
            drawing = false;
            ctx.moveTo(rawPts[i].x + ox, rawPts[i].y + oy);
          } else {
            if (!drawing) {
              ctx.moveTo(rawPts[i - 1].x + ox, rawPts[i - 1].y + oy);
              drawing = true;
            }
            const jx = (pr() - 0.5) * 0.45;
            const jy = (pr() - 0.5) * 0.45;
            ctx.lineTo(rawPts[i].x + ox + jx, rawPts[i].y + oy + jy);
          }
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Fast, organic hand-hatched graphite stroke: light entry, full mid-body, wispy flick exit
  // with subtle wrist bow and soft side-of-lead dry graze.
  function drawHatchStroke(ctx, rawPts, opts) {
    const n = rawPts.length;
    if (n < 2) return;
    const stroke = opts.color || '#282623';
    const width = opts.width || 1.6;
    const alpha = opts.alpha == null ? 0.6 : opts.alpha;
    const seed = opts.seed || 1;
    const rng = mulberry32(seed + 4211);

    const a = rawPts[0];
    const b = rawPts[n - 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return;
    const nx = -dy / len;
    const ny = dx / len;
    const bow = (rng() - 0.5) * Math.min(2.2, len * 0.022);

    const pt = (u) => {
      const arch = Math.sin(u * Math.PI) * bow;
      return {
        x: a.x + dx * u + nx * arch,
        y: a.y + dy * u + ny * arch,
      };
    };

    const p0 = pt(0),
      p1 = pt(0.2),
      p2 = pt(0.5),
      p3 = pt(0.8),
      p4 = pt(1);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;

    // 1) Soft tapered entry
    ctx.globalAlpha = alpha * 0.44;
    ctx.lineWidth = Math.max(0.45, width * 0.54);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    // 2) Core graphite body
    ctx.globalAlpha = alpha * 0.88;
    ctx.lineWidth = Math.max(0.65, width * 0.92);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.stroke();

    // 3) Wispy lifted exit
    ctx.globalAlpha = alpha * 0.36;
    ctx.lineWidth = Math.max(0.4, width * 0.48);
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.stroke();

    // 4) Side-of-lead soft dry fiber graze (gives authentic broad graphite tooth)
    const sideShift = (rng() - 0.5) * width * 0.72;
    ctx.globalAlpha = alpha * 0.24;
    ctx.lineWidth = Math.max(0.55, width * 1.18);
    ctx.beginPath();
    ctx.moveTo(p1.x + nx * sideShift, p1.y + ny * sideShift);
    ctx.lineTo(p2.x + nx * sideShift * 0.7, p2.y + ny * sideShift * 0.7);
    ctx.lineTo(p3.x + nx * sideShift, p3.y + ny * sideShift);
    ctx.stroke();

    ctx.restore();
  }

  function drawGraphitePath(ctx, rawPts, opts) {
    if (!rawPts || rawPts.length < 2) return;
    if (opts.realistic && !opts.isSvg) {
      if (opts.kind === 'hatching') {
        drawHatchStroke(ctx, rawPts, opts);
        return;
      }
      drawTaperedGraphite(ctx, rawPts, opts);
      return;
    }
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
        op.endAngle,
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

  const hatches = new WeakMap();
  function hatchData(op, seed) {
    if (!hatches.has(op)) {
      const pts = op.curve ? sampleSmoothCurve(op.points, true, op.tension, 10) : op.points;
      if (!pts || pts.length < 3) return null;

      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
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
      let angle = ((op.angle == null ? 132 : op.angle) * Math.PI) / 180;
      let ux = Math.cos(angle);
      let uy = Math.sin(angle);
      // Enforce ergonomic drawing pull: downward for vertical/diagonal strokes,
      // left-to-right for shallow horizontal strokes. Never push bottom-to-top.
      if (Math.abs(uy) >= Math.abs(ux) * 0.35 ? uy < 0 : ux < 0) {
        angle += Math.PI;
        ux = -ux;
        uy = -uy;
      }
      const vx = -uy;
      const vy = ux;
      const count = Math.ceil((diag * 2) / spacing);

      const rng = mulberry32(seed);

      const lines = [];
      for (let i = 0; i < count; i++) {
        const offset = -diag + i * spacing + (rng() - 0.5) * 1.65;
        const angJit = (rng() - 0.5) * (op.organic ? 0.065 : 0);
        const ux2 = Math.cos(angle + angJit);
        const uy2 = Math.sin(angle + angJit);
        const j1 = (rng() - 0.5) * (op.organic ? 7.5 : 2.2);
        const j2 = (rng() - 0.5) * (op.organic ? 7.5 : 2.2);
        const bow = op.organic ? (rng() - 0.5) * 3.8 : 0;

        const x1 = cx + vx * offset - ux2 * (diag + j1);
        const y1 = cy + vy * offset - uy2 * (diag + j1);
        const x2 = cx + vx * offset + ux2 * (diag + j2);
        const y2 = cy + vy * offset + uy2 * (diag + j2);
        const mx = (x1 + x2) * 0.5 + vx * bow;
        const my = (y1 + y2) * 0.5 + vy * bow;

        lines.push([x1, y1, x2, y2, mx, my, 0.72 + rng() * 0.45]);
      }
      hatches.set(op, { pts, lines, minX, maxX, minY, maxY });
    }
    return hatches.get(op);
  }

  // Render a single primitive op with reveal progress [0..1]
  function renderOpCanvas(ctx, op, progress, stepFloat, renderOpts) {
    renderOpts = renderOpts || {};
    if (progress <= 0) return null;
    const opacity = computeOpacity(op, stepFloat);
    if (opacity <= 0.01) return null;

    const seed = hashString(op.id || JSON.stringify(op).slice(0, 64));
    const realistic = !!renderOpts.realistic;
    const color = mapRealisticColor(op.color || PALETTE.graphite, op.layer, renderOpts);

    // Soft polygon fill (shading planes / graphite smudge gradients / reference silhouettes)
    if (op.type === 'fill') {
      const a = opacity * easeOutCubic(progress);
      if (a <= 0.005) return null;
      const pts = op.curve ? sampleSmoothCurve(op.points, true, op.tension, 10) : op.points;
      if (!pts || pts.length < 3) return null;
      ctx.save();
      ctx.globalAlpha = a;
      if (op.grad && typeof ctx.createLinearGradient === 'function') {
        const g = ctx.createLinearGradient(op.grad.x0, op.grad.y0, op.grad.x1, op.grad.y1);
        for (const [stop, col] of op.grad.stops) g.addColorStop(stop, col);
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = realistic && op.layer === 'shade' ? 'rgba(34, 33, 30, 0.16)' : (op.color || PALETTE.shade);
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      if (op.masks && op.masks.length) {
        ctx.save();
        for (const mask of op.masks) {
          ctx.beginPath();
          ctx.rect(0, 0, ctx.canvas.width / (renderOpts.scale || 1), ctx.canvas.height / (renderOpts.scale || 1));
          ctx.moveTo(mask[0].x, mask[0].y);
          for (const p of mask.slice(1)) ctx.lineTo(p.x, p.y);
          ctx.closePath();
          ctx.clip('evenodd');
        }
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fill();
      }
      ctx.restore();
      return null;
    }

    // Parallel pencil hatching clipped to a polygon/smooth shape
    if (op.type === 'hatch') {
      const data = hatchData(op, seed);
      if (!data) return null;
      const { pts, lines } = data;
      const visibleCount = Math.ceil(lines.length * easeOutCubic(progress));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.clip();
      if (op.within) {
        ctx.beginPath();
        ctx.moveTo(op.within[0].x, op.within[0].y);
        for (const p of op.within.slice(1)) ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.clip();
      }
      // Intersect successive complements so overlapping masks stay opaque.
      for (const mask of op.masks || []) {
        ctx.beginPath();
        ctx.rect(0, 0, ctx.canvas.width / (renderOpts.scale || 1), ctx.canvas.height / (renderOpts.scale || 1));
        ctx.moveTo(mask[0].x, mask[0].y);
        for (const p of mask.slice(1)) ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.clip('evenodd');
      }

      const strokeCol = realistic ? 'rgba(34, 32, 30, 0.72)' : (op.color || PALETTE.hatch);
      ctx.strokeStyle = strokeCol;
      ctx.lineCap = 'round';

      if (realistic && !renderOpts.isSvg && op.organic) {
        // Authentic overhand pencil strokes: soft light entry, firmer mid-body, wispy exit
        for (let i = 0; i < visibleCount; i++) {
          const [x1, y1, x2, y2, mx, my, tone] = lines[i];
          const w = (op.width || 1.05) * (0.72 + 0.56 * tone);
          const baseA = opacity * Math.min(1, 0.56 + 0.48 * tone);
          const q1x = x1 + (mx - x1) * 0.48, q1y = y1 + (my - y1) * 0.48;
          const q2x = mx + (x2 - mx) * 0.52, q2y = my + (y2 - my) * 0.52;
          // Tapered entry
          ctx.lineWidth = Math.max(0.45, w * 0.62);
          ctx.globalAlpha = baseA * 0.58;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(q1x, q1y); ctx.stroke();
          // Firmer mid-stroke
          ctx.lineWidth = w;
          ctx.globalAlpha = baseA;
          ctx.beginPath(); ctx.moveTo(q1x, q1y); ctx.lineTo(mx, my); ctx.lineTo(q2x, q2y); ctx.stroke();
          // Wispy exit
          ctx.lineWidth = Math.max(0.45, w * 0.58);
          ctx.globalAlpha = baseA * 0.52;
          ctx.beginPath(); ctx.moveTo(q2x, q2y); ctx.lineTo(x2, y2); ctx.stroke();
        }
      } else {
        ctx.lineWidth = op.width || 1.05;
        ctx.globalAlpha = opacity;
        for (let i = 0; i < visibleCount; i++) {
          const [x1, y1, x2, y2] = lines[i];
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
      ctx.restore();
      return null;
    }

    // Small focal dot (VP1, VP2, tangent point, center mark)
    if (op.type === 'dot') {
      const s = easeOutCubic(progress);
      ctx.save();
      ctx.globalAlpha = opacity * s;
      ctx.fillStyle = realistic ? mapRealisticColor(op.color || PALETTE.red, op.layer, renderOpts) : (op.color || PALETTE.red);
      ctx.beginPath();
      ctx.arc(op.x, op.y, (op.r || 3.6) * (0.6 + 0.4 * s), 0, Math.PI * 2);
      ctx.fill();
      if (op.ring) {
        ctx.strokeStyle = ctx.fillStyle;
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
      ctx.globalAlpha = a * (realistic ? 0.86 : 1);
      ctx.font = op.font || LABEL_FONT;
      ctx.textAlign = op.align || 'left';
      ctx.textBaseline = op.baseline || 'middle';
      if (op.halo !== false) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(247, 247, 244, 0.9)';
        ctx.lineJoin = 'round';
        ctx.strokeText(op.text, op.x, op.y);
      }
      ctx.fillStyle = realistic ? '#49453e' : (op.color || PALETTE.graphiteMid);
      ctx.fillText(op.text, op.x, op.y);
      ctx.restore();
      return null;
    }

    // Stroke-based geometry
    const rough = op.roughness == null ? (realistic ? 0.78 : 0.65) : (realistic ? Math.max(op.roughness, 0.42) : op.roughness);
    const { pts, tip } = slicePolyline(strokeData(op, seed, rough), easeInOutQuad(progress));

    if (pts.length < 2) return null;
    drawGraphitePath(ctx, pts, {
      color,
      width: op.width || 1.6,
      roughness: rough,
      dash: op.dash || null,
      doublePass: op.doublePass,
      kind: op.kind || null,
      seed,
      alpha: opacity,
      realistic,
      isSvg: !!renderOpts.isSvg,
    });

    return progress > 0 && progress < 1 && tip
      ? { x: tip.x, y: tip.y, color }
      : null;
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

  // Cache construction, contours, and shading on separate transparent layers so
  // underdrawing stays underneath graphite tones, contours soften naturally into
  // shaded forms, and cold-pressed paper tooth breathes uniformly across all lead.
  const dryFrames = new WeakMap();
  function renderStudy(ctx, ops, time, layers, options) {
    const scale = options.scale || 1;
    const width = ctx.canvas.width / scale, height = ctx.canvas.height / scale;
    const realistic = !!options.realistic;
    const key = JSON.stringify([realistic, layers, width, height, scale]);
    let cache = dryFrames.get(ctx);
    if (!cache || cache.ops !== ops || cache.key !== key || time < cache.time) {
      const makeLayer = () => {
        const c = document.createElement('canvas');
        c.width = ctx.canvas.width;
        c.height = ctx.canvas.height;
        const layer = c.getContext('2d');
        layer.scale(scale, scale);
        return layer;
      };
      const paper = getPaperCanvas(width, height, realistic);
      cache = {
        ops,
        key,
        paper,
        guides: makeLayer(),
        contours: makeLayer(),
        shade: makeLayer(),
        index: 0,
      };
      dryFrames.set(ctx, cache);
    }
    cache.time = time;
    while (cache.index < ops.length) {
      const op = ops[cache.index];
      if (op.step + op.t1 > time) break;
      if (layers?.[op.layer] !== false) {
        if (op.cleanup) renderOpCanvas(cache.guides, op, 1, 0, options);
        else if (op.layer === 'shade') renderOpCanvas(cache.shade, op, 1, time, options);
        else renderOpCanvas(cache.contours, op, 1, time, options);
      }
      cache.index++;
    }
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(cache.paper, 0, 0);
    if (!realistic) {
      ctx.save();
      ctx.strokeStyle = 'rgba(38, 42, 46, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(16.5, 16.5, width - 33, height - 33);
      ctx.restore();
    }
    // 1) Faded construction underdrawing sits right on the paper, below final ink & tones
    ctx.save();
    ctx.globalAlpha = computeOpacity(ops.cleanup, time);
    ctx.drawImage(cache.guides.canvas, 0, 0, width, height);
    ctx.restore();

    // 2) Structural contours softly integrate into tonal modeling during the shading pass
    const shadeStep = ops.cleanup ? Math.ceil(ops.cleanup.fadeAfter) + 1 : Infinity;
    const contourAlpha =
      realistic && time > shadeStep
        ? 1 - 0.22 * easeInOutQuad(clamp01((time - shadeStep) / 0.35))
        : 1;
    ctx.save();
    ctx.globalAlpha = contourAlpha;
    ctx.drawImage(cache.contours.canvas, 0, 0, width, height);
    ctx.restore();

    // 3) Layered physical graphite hatching
    ctx.drawImage(cache.shade.canvas, 0, 0, width, height);

    // 4) Currently active stroke in flight
    const op = ops[cache.index];
    let tip = null;
    if (op && layers?.[op.layer] !== false && time > op.step + op.t0) {
      const progress = clamp01((time - op.step - op.t0) / (op.t1 - op.t0));
      tip = renderOpCanvas(ctx, op, progress, time, options);
    }

    // 5) Microscopic cold-pressed paper tooth breathing through graphite strokes
    if (realistic) {
      ctx.drawImage(getPaperToothCanvas(width, height), 0, 0);
    }

    if (tip && options.showPencil) drawPencilTip(ctx, tip);
    return tip;
  }

  // Render an entire frame of ops for a lesson at normalized stepFloat [0..numSteps]
  function renderFrame(ctx, ops, stepFloat, visibleLayers, options = {}) {
    const scale = options.scale || 1;
    if (scale === 1) return renderSheet(ctx, ops, stepFloat, visibleLayers, options);
    // Redraw the strokes into the target pixels, including each graphite
    // layer. Keep the paper grain and all measurements in lesson coordinates.
    ctx.save();
    ctx.scale(scale, scale);
    try {
      return renderSheet(ctx, ops, stepFloat, visibleLayers, options);
    } finally {
      ctx.restore();
    }
  }

  function renderSheet(ctx, ops, stepFloat, visibleLayers, options) {
    if (ops.shadeSeconds && ctx.canvas.getContext && !options.isSvg)
      return renderStudy(ctx, ops, stepFloat, visibleLayers, options);
    const scale = options.scale || 1;
    const width = ctx.canvas.width / scale, height = ctx.canvas.height / scale;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(getPaperCanvas(width, height, !!options.realistic), 0, 0);

    // Subtle sheet border & drafting corner marks (drafting sheet mode only)
    if (!options.realistic) {
      ctx.save();
      ctx.strokeStyle = 'rgba(38, 42, 46, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(16.5, 16.5, width - 33, height - 33);
      ctx.restore();
    }

    let activeTip = null;
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.layer && visibleLayers && visibleLayers[op.layer] === false) continue;

      const s = op.step || 0;
      const t0 = op.t0 == null ? 0 : op.t0;
      const t1 = op.t1 == null ? 1 : op.t1;
      const localStep = stepFloat - s;
      if (localStep <= t0) continue;
      const prog = clamp01((localStep - t0) / Math.max(Number.EPSILON, t1 - t0));

      const tip = renderOpCanvas(ctx, op, prog, stepFloat, options);
      if (tip && op.type !== 'label' && op.type !== 'dot' && op.layer !== 'ref') {
        activeTip = tip;
      }
    }

    if (options.showPencil && activeTip) {
      drawPencilTip(ctx, activeTip);
    }
    return activeTip;
  }

  // Export clean vector SVG string of the current rendered state
  function escXml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // A small write-only Canvas2D adapter keeps vector export on the same
  // drawing path as playback. Only the paper texture is a raster image.
  function exportSVG(ops, stepFloat, visibleLayers, title, options) {
    options = Object.assign({}, options, { showPencil: false, isSvg: true });
    const { width, height } = ops.paper || { width: WIDTH, height: HEIGHT };
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
      `<title>${escXml(title || '素描结构图')}</title>`,
    ];
    const metrics = document.createElement('canvas').getContext('2d');
    let d = '',
      clipId = 0;
    const stack = [];
    const num = (x) => +x.toFixed(3);
    const ctx = {
      canvas: { width, height },
      globalAlpha: 1,
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      dash: [],
      groups: 0,
      save() {
        stack.push({ ...this });
      },
      restore() {
        const prev = stack.pop();
        parts.push('</g>'.repeat(this.groups - prev.groups));
        Object.assign(this, prev);
      },
      clearRect() {},
      drawImage(paper) {
        parts.push(`<image width="${width}" height="${height}" href="${paper.toDataURL()}"/>`);
      },
      beginPath() {
        d = '';
      },
      moveTo(x, y) {
        d += 'M' + num(x) + ' ' + num(y);
      },
      lineTo(x, y) {
        d += 'L' + num(x) + ' ' + num(y);
      },
      closePath() {
        d += 'Z';
      },
      rect(x, y, w, h) {
        d += `M${x} ${y}h${w}v${h}h${-w}Z`;
      },
      strokeRect(x, y, w, h) {
        this.beginPath();
        this.rect(x, y, w, h);
        this.stroke();
      },
      // All arcs in the op renderer are full circular point markers.
      arc(x, y, r) {
        d = `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
      },
      clip(rule = 'nonzero') {
        const id = 'clip' + clipId++;
        parts.push(
          `<defs><clipPath id="${id}"><path clip-rule="${rule}" d="${d}"/></clipPath></defs><g clip-path="url(#${id})">`,
        );
        this.groups++;
      },
      setLineDash(dash) {
        this.dash = dash;
      },
      paint(stroke) {
        const attr = stroke
          ? `fill="none" stroke="${this.strokeStyle}" stroke-width="${this.lineWidth}" stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"`
          : `fill="${this.fillStyle}"`;
        const dash = stroke && this.dash.length ? ` stroke-dasharray="${this.dash.join(' ')}"` : '';
        return attr + dash + ` opacity="${this.globalAlpha}"`;
      },
      stroke() {
        parts.push(`<path d="${d}" ${this.paint(true)}/>`);
      },
      fill() {
        parts.push(`<path d="${d}" ${this.paint(false)}/>`);
      },
      text(str, x, y, stroke) {
        metrics.font = this.font;
        metrics.textBaseline = this.textBaseline;
        const baseline = metrics.measureText(str).alphabeticBaseline;
        const anchor = { center: 'middle', right: 'end' }[this.textAlign] || 'start';
        parts.push(
          `<text x="${x}" y="${y - (baseline ?? -4)}" style="font:${escXml(this.font)}" text-anchor="${anchor}" ${this.paint(stroke)}>${escXml(str)}</text>`,
        );
      },
      strokeText(str, x, y) {
        this.text(str, x, y, true);
      },
      fillText(str, x, y) {
        this.text(str, x, y, false);
      },
    };
    renderFrame(ctx, ops, stepFloat, visibleLayers, options);
    return parts.join('') + '</svg>';
  }

  global.SketchEngine = {
    LABEL_FONT,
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
