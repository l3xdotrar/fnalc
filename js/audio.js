// Web Audio. Plays a loaded file when content.js gives a path, else a synthesized placeholder.
import { AUDIO } from './content.js';

let ctx = null, master = null, noiseBuf = null;
const buffers = {}; // path -> AudioBuffer

export function unlock() {
  if (!ctx) {
    // iPhone: play through the ringer/silent switch like a game, not like a web page (Safari 17+).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  resume();
}

// Silence everything (pause, hidden tab) until release(). Taps call resume(), which must not undo it.
let held = false;
export function hold() { held = true; ctx?.suspend().catch(() => {}); }
export function release() { held = false; resume(); }

export function resume() {
  if (held) return;
  // Safari uses 'interrupted' after a call, Siri or switching apps.
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
}

export async function loadBuffer(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  buffers[path] = await ctx.decodeAudioData(await res.arrayBuffer());
}

// Output chain: volume, then left/right pan; "behind" is muffled with a low-pass filter.
function out({ side, volume = 1 } = {}) {
  const g = ctx.createGain();
  g.gain.value = volume;
  const p = ctx.createStereoPanner();
  p.pan.value = side === 'right' ? 0.8 : side === 'left' ? -0.8 : 0;
  g.connect(p);
  if (side === 'behind') {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    p.connect(f).connect(master);
  } else p.connect(master);
  return g;
}

export function play(name, opts = {}) {
  if (!ctx) return;
  const d = out(opts), t = ctx.currentTime, path = opts.path || AUDIO[name];
  if (path && buffers[path]) {
    const s = ctx.createBufferSource();
    s.buffer = buffers[path];
    s.connect(d);
    s.start(t);
    return;
  }
  (SYNTH[name] || SYNTH.blip)(d, t);
}

export function loop(name, opts = {}) {
  if (!ctx) return { stop() {} };
  const path = opts.path || AUDIO[name], dest = out(opts);
  if (path && buffers[path]) {
    const s = ctx.createBufferSource();
    s.buffer = buffers[path];
    s.loop = true;
    s.connect(dest);
    s.start();
    return { stop: () => s.stop() };
  }
  if (name !== 'ambience') return { stop() {} };
  // Placeholder ambience: low drone plus rumble.
  const nodes = [];
  for (const f of [55, 55.6, 82.4]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.04;
    o.connect(g).connect(dest);
    o.start();
    nodes.push(o);
  }
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 180;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  n.connect(lp).connect(g).connect(dest);
  n.start();
  nodes.push(n);
  return { stop: () => nodes.forEach(x => x.stop()) };
}

// --- placeholder synth ---
function env(t, gain, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}
function tone(d, t, { type = 'sine', f = 440, f2, dur = 0.1, gain = 0.3 } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  o.connect(env(t, gain, dur)).connect(d);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(d, t, { dur = 0.1, gain = 0.3, type = 'bandpass', f = 1000, q = 1 } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const fl = ctx.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  s.connect(fl).connect(env(t, gain, dur)).connect(d);
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}

const SYNTH = {
  footsteps(d, t) {
    for (let i = 0; i < 4; i++) {
      noise(d, t + i * 0.4, { dur: 0.08, gain: 0.5, f: 260, q: 1.5 });
      tone(d, t + i * 0.4, { f: 75, f2: 45, dur: 0.09, gain: 0.35 });
    }
  },
  doorOpen(d, t) { noise(d, t, { dur: 0.35, gain: 0.18, f: 1400, q: 0.7 }); tone(d, t + 0.3, { f: 90, f2: 60, dur: 0.12, gain: 0.25 }); },
  playerStep(d, t) { for (let i = 0; i < 3; i++) noise(d, t + i * 0.45, { dur: 0.06, gain: 0.12, f: 300, q: 1.5 }); },
  closetOpen(d, t) { tone(d, t, { type: 'sawtooth', f: 180, f2: 240, dur: 0.35, gain: 0.07 }); noise(d, t, { dur: 0.3, gain: 0.2, f: 900, q: 4 }); },
  closetClose(d, t) { tone(d, t, { f: 110, f2: 60, dur: 0.2, gain: 0.35 }); noise(d, t, { dur: 0.1, gain: 0.2, f: 600 }); },
  gasp(d, t) { noise(d, t, { dur: 0.4, gain: 0.5, f: 1200, q: 0.8 }); tone(d, t, { type: 'sawtooth', f: 300, f2: 200, dur: 0.3, gain: 0.08 }); },
  laptopOpen(d, t) { tone(d, t, { f: 660, f2: 990, dur: 0.09, gain: 0.15 }); },
  laptopClose(d, t) { tone(d, t, { f: 990, f2: 660, dur: 0.09, gain: 0.15 }); },
  camSwitch(d, t) { noise(d, t, { dur: 0.08, gain: 0.25, type: 'highpass', f: 3000 }); },
  batteryDead(d, t) { tone(d, t, { type: 'square', f: 440, f2: 110, dur: 0.7, gain: 0.15 }); },
  chime(d, t) { [523, 659, 784, 1047].forEach((f, i) => tone(d, t + i * 0.35, { f, dur: 1.2, gain: 0.25 })); },
  jumpscare(d, t) {
    tone(d, t, { type: 'sawtooth', f: 900, f2: 280, dur: 1.3, gain: 0.45 });
    tone(d, t, { type: 'square', f: 160, f2: 80, dur: 1.3, gain: 0.3 });
    noise(d, t, { dur: 1.3, gain: 0.55, f: 1800, q: 0.5 });
  },
  blip(d, t) { tone(d, t, { f: 880, dur: 0.06, gain: 0.1 }); },
};
