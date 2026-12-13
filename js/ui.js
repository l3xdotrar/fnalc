// Drawing helpers and immediate-mode buttons. Each frame, drawing a button registers its hit area.
export const W = 1280, H = 720;
// Fonts from FONTS in content.js load as "FNALC-head" / "FNALC-body"; until then the fallbacks show.
const HEAD = '"FNALC-head", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
const BODY = '"FNALC-body", "Segoe UI", "Trebuchet MS", sans-serif';

// Dark take on DDLC's menus: pink-bordered boxes, pink-outlined white headings, polka dots, small corner radii.
export const THEME = {
  bg: '#140a12',          // screen background
  dots: 'rgba(255,140,200,.06)',
  pink: '#bb5599',        // heading outline, active fills
  pinkHover: '#ffaacc',   // heading outline on hover
  border: '#f4a6cf',      // box borders
  boxFill: 'rgba(42,20,36,.94)',
  boxHover: 'rgba(92,38,74,.96)',
  boxActive: '#ffbde1',
  text: '#ffe6f4',        // text in boxes
  textActive: '#3a1530',
  speechOutline: '#523140',
  radius: 3,
};

// Id of the button under the mouse (set by main.js), for hover styles.
export let hover = null;
export function setHover(id) { hover = id; }

export const hits = [];
export function clearHits() { hits.length = 0; }
export function hitTest(p) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const b = hits[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b;
  }
  return null;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// o: { size, color, align, weight, font: 'head'|'body', outline: color|false, ow: outline px, shadow: px, wrap: max width }
// Text gets a thin dark outline by default so it reads on any background; pass outline:false for dark text.
export function text(ctx, str, x, y, o = {}) {
  const size = o.size || 20;
  const head = o.font === 'head';
  ctx.font = `${o.weight || (head ? 'bold' : '')} ${size}px ${head ? HEAD : BODY}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const outline = o.outline === undefined ? 'rgba(0,0,0,.67)' : o.outline;
  wrapLines(ctx, String(str), o.wrap).forEach((line, i) => {
    const ly = y + i * size * 1.3;
    if (outline) {
      ctx.strokeStyle = outline;
      if (o.shadow) { ctx.lineWidth = o.shadow * 2; ctx.strokeText(line, x + 2, ly + 2); }
      ctx.lineWidth = (o.ow ?? 2) * 2;
      ctx.strokeText(line, x, ly);
    }
    ctx.fillStyle = o.color || '#fff';
    ctx.fillText(line, x, ly);
  });
}

// Splits on \n, then on spaces so no line is wider than maxW (when given).
function wrapLines(ctx, str, maxW) {
  if (!maxW) return str.split('\n');
  const out = [];
  for (const para of str.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

// DDLC heading text: white with a thick pink outline and offset shadow.
export function heading(ctx, str, x, y, o = {}) {
  text(ctx, str, x, y, { font: 'head', outline: THEME.pink, ow: 4, shadow: 2, ...o });
}

// Box with a pink border (DDLC frames and choice buttons), dark fill by default.
export function panel(ctx, x, y, w, h, o = {}) {
  rr(ctx, x, y, w, h, o.r ?? THEME.radius);
  ctx.fillStyle = o.fill || THEME.boxFill;
  ctx.fill();
  ctx.strokeStyle = o.border || THEME.border;
  ctx.lineWidth = o.lw || 3;
  ctx.stroke();
}

// DDLC polka dots, staggered rows, clipped to a rectangle.
export function dots(ctx, x, y, w, h, o = {}) {
  const r = o.r ?? 44, gap = o.gap ?? 150;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = o.color || THEME.dots;
  for (let row = 0, cy = y + (o.oy ?? 40); cy < y + h + r; row++, cy += gap / 2)
    for (let cx = x + (o.ox ?? 40) + (row % 2) * gap / 2; cx < x + w + r; cx += gap) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  ctx.restore();
}

// Full-screen dark background with faint pink dots, for menu-type screens.
export function darkBg(ctx) {
  ctx.fillStyle = THEME.bg;
  ctx.fillRect(0, 0, W, H);
  dots(ctx, 0, 0, W, H);
}

// Registers a tap area without drawing anything. o: { hold, quiet } (quiet = no UI sounds).
export function hit(id, x, y, w, h, o = {}) {
  hits.push({ id, x, y, w, h, hold: !!o.hold, quiet: !!o.quiet });
}

// o: { hold, active, disabled, invisible, size, style: 'choice' (default) | 'nav', align }
// choice: dark box, pink border, light text (DDLC choice menu, dark). nav: bare outlined text (DDLC main menu).
export function button(ctx, id, x, y, w, h, label, o = {}) {
  if (!o.disabled) hit(id, x, y, w, h, { hold: o.hold, quiet: o.invisible }); // invisible areas make no UI sound
  if (o.invisible) return;
  const over = hover === id && !o.disabled;
  const size = o.size || 20;
  if (o.style === 'nav') {
    const left = o.align === 'left';
    heading(ctx, label, left ? x : x + w / 2, y + h / 2, {
      size: o.size || 30, align: left ? 'left' : 'center',
      outline: o.disabled ? '#ffccee' : over || o.active ? THEME.pinkHover : THEME.pink,
    });
    return;
  }
  ctx.globalAlpha = o.disabled ? 0.45 : 1;
  panel(ctx, x, y, w, h, { fill: o.active ? THEME.boxActive : over ? THEME.boxHover : THEME.boxFill });
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size, weight: 'bold', outline: false,
    color: o.active ? THEME.textActive : over ? '#fff' : THEME.text,
  });
  ctx.globalAlpha = 1;
}

// Meter: dark track with a pink border, square-cornered fill.
export function bar(ctx, x, y, w, h, frac, color, label) {
  panel(ctx, x - 3, y - 3, w + 6, h + 6, { r: 2, lw: 2 });
  const f = Math.max(0, Math.min(1, frac));
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * f, h);
  if (label) heading(ctx, label, x + w + 12, y + h / 2, { size: 15, align: 'left', ow: 3, shadow: 0 });
}

// Placeholder character: plain body and head with the slot letter.
export function drawFigure(ctx, cx, bottom, h, color, label) {
  ctx.fillStyle = color;
  rr(ctx, cx - h * 0.17, bottom - h * 0.74, h * 0.34, h * 0.74, h * 0.07);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, bottom - h * 0.86, h * 0.12, 0, Math.PI * 2);
  ctx.fill();
  if (label) text(ctx, label, cx, bottom - h * 0.45, { size: Math.round(h * 0.2), color: 'rgba(0,0,0,.55)', weight: 'bold' });
}

// Draws an image to fill a rectangle, keeping its aspect ratio (crops the overflow).
export function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}

// Camera static: 3 noise frames made once, then reused.
let noise = null;
export function noiseFrame() {
  if (!noise) {
    noise = [0, 1, 2].map(() => {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 180;
      const g = c.getContext('2d');
      const d = g.createImageData(320, 180);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
        d.data[i + 3] = 255;
      }
      g.putImageData(d, 0, 0);
      return c;
    });
  }
  return noise[(Math.random() * 3) | 0];
}

// Captions for sound cues.
const caps = [];
let listener = null;
export function onCaption(fn) { listener = fn; } // agent/play.mjs reads them as text
export function caption(t, dur = 3.5) {
  listener?.(t);
  const until = performance.now() / 1000 + dur;
  const old = caps.find(c => c.t === t);
  if (old) old.until = until;
  else caps.push({ t, until });
  while (caps.length > 3) caps.shift();
}
export function clearCaptions() { caps.length = 0; }
export function drawCaptions(ctx) {
  const now = performance.now() / 1000;
  for (let i = caps.length - 1; i >= 0; i--) if (caps[i].until < now) caps.splice(i, 1);
  caps.forEach((c, i) => {
    const y = 530 - (caps.length - 1 - i) * 40;
    ctx.font = `20px ${BODY}`;
    const w = ctx.measureText(c.t).width + 40;
    const bx = W / 2 - w / 2;
    panel(ctx, bx, y - 17, w, 34, { fill: 'rgba(120,40,95,.82)', border: '#ffd6ea', lw: 2 }); // DDLC textbox, darker
    dots(ctx, bx, y - 17, w, 34, { r: 9, gap: 34, ox: 10, oy: 6, color: 'rgba(255,170,215,.14)' });
    text(ctx, c.t, W / 2, y, { size: 20, outline: THEME.speechOutline, ow: 3 });
  });
}
