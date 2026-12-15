// Pure canvas renderer shared by the live preview, PNG/JPG export and GIF frames.
// Everything is drawn in a 1080x1080 design space and scaled to the target canvas.
export const BASE = 1080;
export const CREAM = '#FFF8E7';

export const SHAPES = {
  blob: { label: 'Blob', path: 'M100 14c40 0 78 28 82 70 4 40-18 62-30 80-14 20-50 28-76 22C42 180 18 150 16 108 14 60 52 14 100 14z', eyes: [[72, 94], [128, 94]], er: 13, mouth: 'M72 128q28 26 56 0z' },
  star: { label: 'Star', path: 'M100 10L123 72L190 76L138 118L156 184L100 148L44 184L62 118L10 76L77 72Z', eyes: [[84, 98], [116, 98]], er: 10, mouth: 'M86 122q14 14 28 0z' },
  cloud: { label: 'Cloud', path: 'M60 150C36 150 24 132 28 114c4-18 22-24 36-20 2-24 24-40 46-36 20 4 32 18 34 34 20-4 38 8 38 28 0 20-14 30-34 30z', eyes: [[92, 112], [128, 112]], er: 11, mouth: 'M96 130q16 14 32 0z' },
  circle: { label: 'Circle', path: 'M10 100a90 90 0 1 0 180 0a90 90 0 1 0 -180 0z', eyes: [[72, 90], [128, 90]], er: 13, mouth: 'M72 124q28 26 56 0z' },
};

export const COLORS = [
  { name: 'Orange', hex: '#FB923C' }, { name: 'Yellow', hex: '#FACC15' }, { name: 'Pink', hex: '#F472B6' },
  { name: 'Blue', hex: '#3B82F6' }, { name: 'Green', hex: '#4ADE80' }, { name: 'Black', hex: '#111827' }, { name: 'White', hex: '#FFFFFF' },
];

export const FONTS = {
  meme: { label: 'Meme Bold', family: "Anton, Impact, 'Arial Black', sans-serif", upper: true, weight: 400 },
  rounded: { label: 'Rounded', family: "'Baloo 2', Nunito, system-ui, sans-serif", upper: false, weight: 800 },
  hand: { label: 'Handwritten', family: "Caveat, 'Comic Sans MS', cursive", upper: false, weight: 700 },
};

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all(
    ["400 60px Anton", "800 60px 'Baloo 2'", '700 60px Caveat', '800 30px Nunito'].map((f) => document.fonts.load(f).catch(() => {}))
  );
}

export const DEFAULTS = {
  mode: 'sticker', image: null, cutout: false, shape: 'blob', color: '#3B82F6',
  caption: 'LOL', top: '', bottom: '', textSize: 90, font: 'rounded',
  outline: true, thickness: 18, motion: 'bounce', speed: 1, zoom: 1, pan: { x: 0, y: 0 },
};

// GIF timing: Loop Preview "Looping - 2.0s" at 1x.
export const loopSeconds = (speed, maxLoop) => Math.min(2 / speed, maxLoop);

const pool = {};
function scratch(name, w) {
  let c = pool[name];
  if (!c) c = pool[name] = document.createElement('canvas');
  if (c.width !== w || c.height !== w) {
    c.width = w;
    c.height = w;
  }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, w, w);
  return [c, x];
}

const pathCache = {};
const shapePath = (k) => (pathCache[k] ||= new Path2D(SHAPES[k].path));
const faceInk = (hex) => (hex.toUpperCase() === '#111827' ? '#FFFFFF' : '#111827');

function drawCharacter(ctx, shape, color, x, y, size) {
  const sh = SHAPES[shape] || SHAPES.blob;
  const k = size / 200;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.fillStyle = color;
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 6;
  const p = shapePath(shape);
  ctx.fill(p);
  ctx.stroke(p);
  sh.eyes.forEach(([ex, ey]) => {
    ctx.beginPath();
    ctx.arc(ex, ey, sh.er, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#111827';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex + 3, ey + 3, sh.er * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
  });
  const m = new Path2D(sh.mouth);
  ctx.fillStyle = faceInk(color) === '#FFFFFF' ? '#FFFFFF' : '#111827';
  ctx.fill(m);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 4;
  ctx.stroke(m);
  ctx.restore();
}

// Images report width/height; <video> elements report videoWidth/videoHeight (their width attribute is 0).
export const srcSize = (el) => (el.videoWidth ? [el.videoWidth, el.videoHeight] : [el.naturalWidth || el.width, el.naturalHeight || el.height]);

function drawImageFit(ctx, img, x, y, box, s, mode) {
  const [iw, ih] = srcSize(img);
  if (!iw || !ih) return;
  const fit = mode === 'cover' ? Math.max(box / iw, box / ih) : Math.min(box / iw, box / ih);
  const sc = fit * s.zoom;
  const w = iw * sc;
  const h = ih * sc;
  ctx.drawImage(img, x + (box - w) / 2 + s.pan.x, y + (box - h) / 2 + s.pan.y, w, h);
}

function drawSubject(ctx, s, box, x, y) {
  if (s.image && s.cutout) return drawImageFit(ctx, s.image, x, y, box, s, 'contain');
  if (s.image) {
    // Clip to the chosen shape (scaled into the box), then draw the photo cover-fit inside it.
    const clip = new Path2D();
    clip.addPath(shapePath(s.shape), new DOMMatrix([box / 200, 0, 0, box / 200, x, y]));
    ctx.save();
    ctx.clip(clip);
    drawImageFit(ctx, s.image, x, y, box, s, 'cover');
    ctx.restore();
    return undefined;
  }
  return drawCharacter(ctx, s.shape, s.color, x, y, box);
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function drawText(ctx, text, s, { y, anchor, meme }) {
  if (!text) return;
  const f = FONTS[s.font] || FONTS.rounded;
  const size = s.textSize;
  const t = meme || f.upper ? String(text).toUpperCase() : String(text);
  ctx.save();
  ctx.font = `${f.weight} ${size}px ${f.family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const lines = wrap(ctx, t, 980);
  const lh = size * 1.08;
  const startY = anchor === 'bottom' ? y - lines.length * lh : y;
  lines.forEach((ln, i) => {
    const ly = startY + i * lh;
    ctx.lineWidth = Math.max(4, size * (meme ? 0.2 : 0.16));
    ctx.strokeStyle = meme ? '#000' : '#fff';
    ctx.strokeText(ln, 540, ly);
    ctx.fillStyle = meme ? '#fff' : '#111827';
    ctx.fillText(ln, 540, ly);
  });
  ctx.restore();
}

function motion(kind, phase) {
  const a = phase * Math.PI * 2;
  if (kind === 'bounce') return { dy: -Math.abs(Math.sin(a / 2)) * 70, rot: 0 };
  if (kind === 'wiggle') return { dy: 0, rot: Math.sin(a) * 0.16 };
  if (kind === 'spin') return { dy: 0, rot: a };
  return { dy: 0, rot: 0 };
}

function watermark(ctx, text) {
  ctx.save();
  ctx.font = "800 34px Nunito, system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#fff';
  ctx.strokeText(text, 540, 1052);
  ctx.fillStyle = '#111827';
  ctx.fillText(text, 540, 1052);
  ctx.restore();
}

/**
 * Draw one frame into `target`.
 * phase: 0..1 position in the GIF loop. opts.watermark: string|null. opts.bg: fill colour or null (transparent).
 */
export function renderFrame(target, s, phase = 0, opts = {}) {
  const W = target.width;
  const k = W / BASE;
  const ctx = target.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, W);
  ctx.scale(k, k);

  if (s.mode === 'meme') {
    ctx.fillStyle = s.image ? '#fff' : CREAM;
    ctx.fillRect(0, 0, BASE, BASE);
    if (s.image) drawImageFit(ctx, s.image, 0, 0, BASE, s, 'cover');
    else drawCharacter(ctx, s.shape, s.color, 190, 190, 700);
    drawText(ctx, s.top, s, { y: 28, anchor: 'top', meme: true });
    // Bottom caption sits above the watermark line so the two never collide.
    drawText(ctx, s.bottom, s, { y: opts.watermark ? 1000 : 1052, anchor: 'bottom', meme: true });
    if (opts.watermark) watermark(ctx, opts.watermark);
    return target;
  }

  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, BASE, BASE);
  }

  const [layer, lctx] = scratch('layer', W);
  lctx.scale(k, k);
  const BOX = 700;
  const cx = 540;
  const cy = 440;
  const m = motion(s.mode === 'gif' ? s.motion : 'none', phase);
  lctx.save();
  lctx.translate(cx, cy + m.dy);
  lctx.rotate(m.rot);
  lctx.translate(-cx, -cy);
  drawSubject(lctx, s, BOX, cx - BOX / 2, cy - BOX / 2);
  lctx.restore();
  drawText(lctx, s.caption, s, { y: 960, anchor: 'bottom', meme: false });

  if (s.outline && s.thickness > 0) {
    const [sil, sctx] = scratch('sil', W);
    sctx.drawImage(layer, 0, 0);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#fff';
    sctx.fillRect(0, 0, W, W);
    sctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const ring of [1, 0.55]) {
      const r = s.thickness * k * ring;
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        ctx.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r);
      }
    }
    ctx.restore();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  if (opts.watermark) watermark(ctx, opts.watermark);
  return target;
}

export function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

export const toBlob = (canvas, type = 'image/png', q = 0.92) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, q));

// JPG has no alpha: flatten onto white.
export function flatten(canvas, color = '#fff') {
  const c = makeCanvas(canvas.width);
  const x = c.getContext('2d');
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(canvas, 0, 0);
  return c;
}
