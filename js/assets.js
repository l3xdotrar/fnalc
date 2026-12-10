// Loads every asset path named in content.js. A missing file is reported, and its placeholder is used.
import { IMAGES, AUDIO, ROOMS, SLOTS, FONTS } from './content.js';
import { loadBuffer } from './audio.js';

const imgs = {};
export const problems = [];

export function img(path) { return path ? imgs[path] : null; }

function collect() {
  const im = new Set(), au = new Set();
  for (const p of Object.values(IMAGES)) if (p) im.add(p);
  for (const r of Object.values(ROOMS)) if (r.image) im.add(r.image);
  for (const s of Object.values(SLOTS)) {
    for (const p of Object.values(s.images || {})) if (p) im.add(p);
    for (const p of Object.values(s.sprites || {})) if (p) im.add(p);
    for (const p of Object.values(s.sounds || {})) if (p) au.add(p);
  }
  for (const p of Object.values(AUDIO)) if (p) au.add(p);
  return { im: [...im], au: [...au] };
}

function loadImage(p) {
  return new Promise(res => {
    const i = new Image();
    i.onload = () => { imgs[p] = i; res(); };
    i.onerror = () => { problems.push(`Image not found: ${p}`); res(); };
    i.src = p;
  });
}

function loadFont(family, path) {
  if (!path) return;
  return new FontFace(family, `url(${path})`).load()
    .then(f => document.fonts.add(f))
    .catch(() => problems.push(`Font not loaded: ${path}`));
}

// shortcut: loads every asset at boot; switch to per-night preloading if the download gets large.
export async function loadAll(onProgress) {
  const { im, au } = collect();
  const total = im.length + au.length;
  let done = 0;
  const step = () => onProgress(++done / total);
  await Promise.all([
    ...im.map(p => loadImage(p).then(step)),
    ...au.map(p => loadBuffer(p).catch(() => problems.push(`Sound not loaded: ${p}`)).then(step)),
    loadFont('FNALC-head', FONTS.heading),
    loadFont('FNALC-body', FONTS.body),
  ]);
}
