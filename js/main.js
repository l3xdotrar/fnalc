// Boot, main loop and screen state machine.
import * as ui from './ui.js';
import * as audio from './audio.js';
import * as save from './save.js';
import { initInput, pointer } from './input.js';
import { loadAll, problems, img } from './assets.js';
import { validateContent } from './ai/director.js';
import { Night } from './night.js';
import { TEXT, NIGHTS, SLOTS, IMAGES, TESTING } from './content.js';

const { W, H } = ui;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const TICK = 0.1;
const speed = Number(new URLSearchParams(location.search).get('speed')) || 1; // test aid: index.html?speed=10

let dpr = 1, scale = 1, offX = 0, offY = 0;
function resize() {
  dpr = devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  scale = Math.min(innerWidth / W, innerHeight / H);
  offX = (innerWidth - W * scale) / 2;
  offY = (innerHeight - H * scale) / 2;
}
addEventListener('resize', resize);
resize();

let state = null;
function go(next, ...args) {
  state?.exit?.();
  state = next;
  state.enter?.(...args);
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen()
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => {});
}

// --- screens ---
const boot = {
  draw(ctx) {
    ui.darkBg(ctx);
    ui.heading(ctx, TEXT.short, W / 2, 220, { size: 80, ow: 5, shadow: 3 });
    ui.text(ctx, 'Click or tap to start', W / 2, 360, { size: 28 });
    ui.text(ctx, TEXT.warning, W / 2, 520, { size: 18, color: ui.THEME.border });
    ui.text(ctx, 'Best played in landscape, with sound on.', W / 2, 556, { size: 16, color: '#999' });
    ui.button(ctx, 'start', 0, 0, W, H, '', { invisible: true });
  },
  press() { audio.unlock(); go(loading); },
  key() { audio.unlock(); go(loading); },
};

const loading = {
  enter() {
    this.p = 0;
    loadAll(p => { this.p = p; }).then(() => {
      problems.push(...validateContent());
      problems.forEach(p => console.warn(p));
      go(title);
    });
  },
  draw(ctx) {
    ui.darkBg(ctx);
    ui.heading(ctx, 'Loading', W / 2, 320, { size: 30, ow: 3 });
    ui.bar(ctx, W / 2 - 200, 360, 400, 12, this.p, ui.THEME.pink);
  },
};

// DDLC-style menu panel on the left, dark: its right edge bows outward, with a pink rim.
function menuPanel(ctx) {
  const edge = 400, bow = 70;
  const shape = (e) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(e, 0);
    ctx.quadraticCurveTo(e + bow * 2, H / 2, e, H);
    ctx.lineTo(0, H);
    ctx.closePath();
  };
  shape(edge + 14);
  ctx.fillStyle = ui.THEME.pink;
  ctx.fill();
  shape(edge);
  ctx.fillStyle = 'rgba(30,12,26,.96)';
  ctx.fill();
}

const title = {
  enter() {
    this.music = audio.loop('titleMusic', { volume: 0.6 });
    this.save = save.load();
  },
  exit() { this.music.stop(); },
  draw(ctx) {
    const bg = img(IMAGES.title);
    if (bg) {
      ctx.drawImage(bg, 0, 0, W, H);
      ctx.fillStyle = 'rgba(20,10,18,.72)'; // keep the theme dark
      ctx.fillRect(0, 0, W, H);
      ui.dots(ctx, 0, 0, W, H);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1b1426');
      g.addColorStop(1, '#050308');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    menuPanel(ctx);
    ui.heading(ctx, TEXT.title, 230, 110, { size: 40, wrap: 330 });
    const nav = { style: 'nav', align: 'left', size: 32 };
    ui.button(ctx, 'new', 80, 300, 300, 48, 'New Game', nav);
    const c = this.save.night;
    if (c > 1 && c <= NIGHTS.length) ui.button(ctx, 'continue', 80, 356, 300, 48, `Continue: Night ${c}`, nav);
    if (document.fullscreenEnabled) ui.button(ctx, 'fullscreen', 80, 412, 300, 48, document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen', nav);
    if (TESTING.nightSelect) {
      ui.text(ctx, 'TEST: start at night', 80, 520, { size: 16, align: 'left', color: ui.THEME.border });
      NIGHTS.forEach((_, i) => ui.button(ctx, `night:${i + 1}`, 80 + i * 56, 540, 48, 40, `${i + 1}`, { size: 18 }));
    }
    ui.text(ctx, TEXT.disclaimer, W - 16, 700, { size: 14, align: 'right' });
    problems.slice(0, 6).forEach((p, i) => ui.text(ctx, p, 16, 20 + i * 20, { size: 14, align: 'left', color: '#ff6b6b' }));
  },
  press(id) {
    if (id === 'new') go(intro, 1);
    else if (id === 'continue') go(intro, this.save.night);
    else if (id === 'fullscreen') toggleFullscreen();
    else if (id.startsWith('night:')) go(intro, Number(id.slice(6)));
  },
};

const intro = {
  enter(n) { this.n = n; this.t = 0; ui.clearCaptions(); },
  update(dt) { this.t += dt; if (this.t > 5) this.start(); },
  start() { go(nightState, this.n); },
  draw(ctx) {
    ui.darkBg(ctx);
    ctx.globalAlpha = Math.min(1, this.t);
    ui.heading(ctx, '12:00 AM', W / 2, 260, { size: 60 });
    ui.heading(ctx, `Night ${this.n}`, W / 2, 335, { size: 32, ow: 3 });
    ui.text(ctx, NIGHTS[this.n - 1].intro || '', W / 2, 440, { size: 20, color: '#eee' });
    ctx.globalAlpha = 1;
    if (this.t > 0.8) {
      ui.button(ctx, 'skip', 0, 0, W, H, '', { invisible: true });
      ui.text(ctx, 'Tap to skip', W / 2, 680, { size: 14, color: '#666' });
    }
  },
  press(id) { if (id === 'skip') this.start(); },
};

const nightState = {
  enter(n) {
    this.night = new Night(n, NIGHTS[n - 1], {
      onCaught: id => go(jumpscare, id, n),
      onWin: () => go(win, n),
    });
    window.fnalc.night = this.night;
  },
  exit() { this.night.end(); },
  tick(dt) { this.night.tick(dt); },
  update(dt) { this.night.update(dt); },
  draw(ctx) { this.night.draw(ctx); },
  press(id) { this.night.press(id); },
  key(c) { this.night.key(c); },
};

const jumpscare = {
  enter(id, n) {
    this.id = id;
    this.n = n;
    this.t = 0;
    audio.play('jumpscare', { path: SLOTS[id].sounds?.jumpscare });
  },
  update(dt) { this.t += dt; if (this.t > 1.3) go(gameover, this.id, this.n); },
  draw(ctx) {
    const k = this.t / 1.3, slot = SLOTS[this.id];
    const shake = (1 - k) * 24;
    ctx.save();
    ctx.translate(W / 2 + (Math.random() - 0.5) * shake, H / 2 + (Math.random() - 0.5) * shake);
    ctx.scale(0.7 + k * 0.9, 0.7 + k * 0.9);
    const full = img(slot.images?.jumpscare), found = img(slot.sprites?.found);
    if (full) ctx.drawImage(full, -W / 2, -H / 2, W, H);
    else if (found) {
      const w = found.width * H / found.height; // keep the sprite's shape, fill the screen height
      ctx.drawImage(found, -w / 2, -H / 2, w, H);
    } else ui.drawFigure(ctx, 0, 420, 900, slot.color, this.id);
    ctx.restore();
    if (Math.sin(this.t * 40) > 0) {
      ctx.fillStyle = 'rgba(200,0,30,.22)';
      ctx.fillRect(0, 0, W, H);
    }
  },
};

const gameover = {
  enter(id, n) {
    this.id = id;
    this.n = n;
    this.music = audio.loop('gameOver');
  },
  exit() { this.music.stop(); },
  draw(ctx) {
    ui.darkBg(ctx);
    ui.heading(ctx, 'GAME OVER', W / 2, 230, { size: 60, outline: '#9b1035' });
    ui.text(ctx, TEXT.found.replace('{name}', SLOTS[this.id].name), W / 2, 310, { size: 24 });
    ui.button(ctx, 'retry', W / 2 - 160, 400, 320, 52, `Retry Night ${this.n}`, { style: 'nav' });
    ui.button(ctx, 'title', W / 2 - 160, 470, 320, 52, 'Title Screen', { style: 'nav' });
  },
  press(id) {
    if (id === 'retry') go(intro, this.n);
    else if (id === 'title') go(title);
  },
};

const win = {
  enter(n) {
    this.n = n;
    this.t = 0;
    audio.play('chime');
    const s = save.load();
    s.night = Math.max(s.night, n + 1);
    save.store(s);
  },
  update(dt) { this.t += dt; if (this.t > 5) this.next(); },
  next() { if (this.n < NIGHTS.length) go(intro, this.n + 1); else go(theEnd); },
  draw(ctx) {
    ui.darkBg(ctx);
    ctx.globalAlpha = Math.min(1, this.t);
    ui.heading(ctx, '6 AM', W / 2, 320, { size: 100, ow: 5, shadow: 3 });
    ui.heading(ctx, `Night ${this.n} survived`, W / 2, 415, { size: 28, ow: 3 });
    ctx.globalAlpha = 1;
    if (this.t > 1) ui.button(ctx, 'skip', 0, 0, W, H, '', { invisible: true });
  },
  press(id) { if (id === 'skip') this.next(); },
};

const theEnd = {
  draw(ctx) {
    ui.darkBg(ctx);
    ui.heading(ctx, TEXT.end, W / 2, 330, { size: 30, ow: 3 });
    ui.text(ctx, 'Tap to return to the title screen', W / 2, 420, { size: 16, color: '#888' });
    ui.button(ctx, 'title', 0, 0, W, H, '', { invisible: true });
  },
  press() { go(title); },
};

// --- input ---
const holds = new Map(); // pointerId -> held button id
let hovered = null;      // button under the mouse, for the hover sound
initInput(canvas, e => ({ x: (e.clientX - offX) / scale, y: (e.clientY - offY) / scale }), {
  down(p, pid) {
    audio.resume();
    const hit = ui.hitTest(p);
    if (hit) {
      if (!hit.quiet) audio.play('uiSelect');
      if (hit.hold) holds.set(pid, hit.id);
      state.press?.(hit.id);
    } else state.pointerDown?.(p, pid);
  },
  move(p, pid) {
    if (pointer.type === 'mouse') {
      const hit = ui.hitTest(p);
      const id = hit && !hit.quiet ? hit.id : null;
      if (id && id !== hovered) audio.play('uiHover');
      hovered = id;
      ui.setHover(id);
    }
    state.pointerMove?.(p, pid);
  },
  up(p, pid) {
    audio.resume(); // iOS unlocks audio on pointerup, not pointerdown
    if (holds.has(pid)) { state.release?.(holds.get(pid)); holds.delete(pid); }
    state.pointerUp?.(p, pid);
  },
  key(code) { state.key?.(code); },
  keyUp(code) { state.keyUp?.(code); },
  cancelAll() {
    for (const id of holds.values()) state.release?.(id);
    holds.clear();
    state.pointerUp?.();
  },
});

// --- main loop: fixed 10 Hz simulation, render every frame ---
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  acc += dt * speed;
  while (acc >= TICK) {
    acc -= TICK;
    state.tick?.(TICK);
  }
  state.update?.(dt);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ui.clearHits();
  state.draw(ctx);
  ctx.restore();
  requestAnimationFrame(frame);
}

window.fnalc = {}; // debug handle for the browser console
go(boot);
requestAnimationFrame(frame);
