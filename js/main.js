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
  // Size the canvas to what is really visible: on iPhone, CSS 100vh reaches behind Safari's toolbars.
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  scale = Math.min(innerWidth / W, innerHeight / H);
  offX = (innerWidth - W * scale) / 2;
  offY = (innerHeight - H * scale) / 2;
}
addEventListener('resize', resize);
// iOS reports the new size late after rotating, and moves the page when the keyboard opens.
addEventListener('orientationchange', () => setTimeout(resize, 300));
window.visualViewport?.addEventListener('resize', resize);
resize();
// iOS ignores user-scalable=no; stop pinch zoom here.
document.addEventListener('gesturestart', e => e.preventDefault());

let state = null;
function go(next, ...args) {
  state?.exit?.(next);
  state = next;
  state.enter?.(...args);
}

// Fullscreen, with Safari's webkit names. iPhone Safari has no fullscreen for pages at all:
// there the button explains Add to Home Screen, which opens the game without browser bars (manifest).
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsAvailable = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const showFullscreenButton = () => fsAvailable() || (isIOS && !isStandalone());

function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (fsElement()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else if (fsAvailable()) {
    const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    Promise.resolve(p).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  } else ui.caption(TEXT.iosFullscreen, 8);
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

// Title music keeps playing between the title and Options screens.
let titleMusic = null;
function menuMusic(on) {
  if (on && !titleMusic) titleMusic = audio.loop('titleMusic', { volume: 0.6 });
  else if (!on && titleMusic) { titleMusic.stop(); titleMusic = null; }
}

// Options: rename the characters. Real <input> boxes sit over the canvas, so phone keyboards work.
const NAME_ROWS = { y: 250, gap: 70, labelX: 440, boxX: 500, boxW: 340, boxH: 50 };
const options = {
  enter() {
    menuMusic(true);
    this.boxes = Object.keys(SLOTS).map(id => {
      const el = document.createElement('input');
      el.type = 'text';
      el.maxLength = save.NAME_MAX;
      el.placeholder = SLOTS[id].name;
      el.value = save.slotName(id) === SLOTS[id].name ? '' : save.slotName(id);
      el.setAttribute('aria-label', `Name for character ${SLOTS[id].name}`);
      el.className = 'name-box';
      el.addEventListener('input', () => save.setName(id, el.value));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') el.blur(); });
      document.body.appendChild(el);
      return el;
    });
    this.place = () => this.boxes.forEach((el, i) => {
      const r = NAME_ROWS;
      Object.assign(el.style, {
        left: `${offX + r.boxX * scale}px`, top: `${offY + (r.y + i * r.gap) * scale}px`,
        width: `${r.boxW * scale}px`, height: `${r.boxH * scale}px`, fontSize: `${22 * scale}px`,
      });
    });
    this.place();
    addEventListener('resize', this.place);
    // iOS scrolls the page to show a focused box above the keyboard and doesn't scroll back.
    this.boxes.forEach(el => el.addEventListener('blur', () => scrollTo(0, 0)));
  },
  exit(next) {
    removeEventListener('resize', this.place);
    this.boxes.forEach(el => el.remove());
    if (next !== title) menuMusic(false);
  },
  draw(ctx) {
    ui.darkBg(ctx);
    ui.heading(ctx, 'Options', W / 2, 90, { size: 48 });
    ui.heading(ctx, 'Character names', W / 2, 180, { size: 26, ow: 3 });
    Object.keys(SLOTS).forEach((id, i) => {
      const r = NAME_ROWS, y = r.y + i * r.gap + r.boxH / 2;
      ui.heading(ctx, SLOTS[id].name, r.labelX, y, { size: 28, ow: 3, align: 'right' });
    });
    const bottom = NAME_ROWS.y + Object.keys(SLOTS).length * NAME_ROWS.gap;
    ui.text(ctx, 'Leave a box empty to use the default name.', W / 2, bottom + 10, { size: 16, color: ui.THEME.border });
    ui.button(ctx, 'reset', W / 2 - 230, bottom + 50, 220, 48, 'Reset names');
    ui.button(ctx, 'back', W / 2 + 10, bottom + 50, 220, 48, 'Back');
  },
  press(id) {
    if (id === 'back') go(title);
    else if (id === 'reset') { save.resetNames(); this.boxes.forEach(el => { el.value = ''; }); }
  },
  key(code) { if (code === 'Escape') go(title); },
};

const title = {
  enter() {
    menuMusic(true);
    this.save = save.load();
  },
  exit(next) { if (next !== options) menuMusic(false); },
  continueNight() { return Math.min(this.save.night, NIGHTS.length); }, // after the last night, offer it again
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
    let y = 356;
    const c = this.continueNight();
    if (c > 1) { ui.button(ctx, 'continue', 80, y, 300, 48, `Continue: Night ${c}`, nav); y += 56; }
    ui.button(ctx, 'options', 80, y, 300, 48, 'Options', nav); y += 56;
    if (showFullscreenButton()) ui.button(ctx, 'fullscreen', 80, y, 300, 48, fsElement() ? 'Exit Fullscreen' : 'Fullscreen', nav);
    if (TESTING.nightSelect) {
      ui.text(ctx, 'TEST: start at night', 80, 560, { size: 16, align: 'left', color: ui.THEME.border });
      NIGHTS.forEach((_, i) => ui.button(ctx, `night:${i + 1}`, 80 + i * 56, 580, 48, 40, `${i + 1}`, { size: 18 }));
    }
    ui.text(ctx, TEXT.disclaimer, W - 16, 700, { size: 14, align: 'right' });
    problems.slice(0, 6).forEach((p, i) => ui.text(ctx, p, 16, 20 + i * 20, { size: 14, align: 'left', color: '#ff6b6b' }));
    ui.drawCaptions(ctx); // the iPhone fullscreen hint
  },
  press(id) {
    if (id === 'new') go(intro, 1);
    else if (id === 'continue') go(intro, this.continueNight());
    else if (id === 'fullscreen') toggleFullscreen();
    else if (id === 'options') go(options);
    else if (id.startsWith('night:')) go(intro, Number(id.slice(6)));
  },
};

const intro = {
  enter(n) { this.n = n; this.t = 0; ui.clearCaptions(); },
  update(dt) { this.t += dt; }, // waits for a tap: players read at their own speed
  start() { go(nightState, this.n); },
  draw(ctx) {
    ui.darkBg(ctx);
    ctx.globalAlpha = Math.min(1, this.t);
    ui.heading(ctx, '12:00 AM', W / 2, 260, { size: 60 });
    ui.heading(ctx, `Night ${this.n}`, W / 2, 335, { size: 32, ow: 3 });
    ui.text(ctx, save.fillNames(NIGHTS[this.n - 1].intro || ''), W / 2, 440, { size: 20, color: '#eee' });
    ctx.globalAlpha = 1;
    if (this.t > 0.8) {
      ui.button(ctx, 'skip', 0, 0, W, H, '', { invisible: true });
      ui.text(ctx, 'Click or tap to begin', W / 2, 640, { size: 22, color: ui.THEME.border });
    }
  },
  press(id) { if (id === 'skip') this.start(); },
  key(code) { if (this.t > 0.8 && (code === 'Space' || code === 'Enter')) this.start(); },
};

const nightState = {
  enter(n) {
    this.paused = false;
    this.night = new Night(n, NIGHTS[n - 1], {
      onCaught: (id, why) => go(jumpscare, id, n, why),
      onWin: () => go(win, n),
      onLose: (got, need) => go(gameover, null, n, { got, need }),
    });
    window.fnalc.night = this.night;
  },
  exit() { this.night.end(); if (this.paused) this.resume(); },
  pause() { this.paused = true; audio.hold(); },
  resume() { this.paused = false; audio.release(); },
  tick(dt) {
    if (portrait.matches && !this.paused) this.pause(); // the "turn your device" screen covers the game
    if (!this.paused) this.night.tick(dt);
  },
  update(dt) { if (!this.paused) this.night.update(dt); },
  draw(ctx) {
    this.night.draw(ctx);
    if (!this.paused) return;
    ui.clearHits(); // nothing under the pause screen can be pressed
    ctx.fillStyle = 'rgba(10,4,9,.85)';
    ctx.fillRect(0, 0, W, H);
    ui.heading(ctx, 'Paused', W / 2, 250, { size: 60 });
    ui.button(ctx, 'resume', W / 2 - 160, 340, 320, 52, 'Resume', { style: 'nav' });
    ui.button(ctx, 'title', W / 2 - 160, 410, 320, 52, 'Title Screen', { style: 'nav' });
    ui.text(ctx, 'Leaving ends this night. You will start it again from 12 AM.', W / 2, 490, { size: 16, color: '#bbb' });
  },
  press(id) {
    if (id === 'pause') this.pause();
    else if (id === 'resume') this.resume();
    else if (id === 'title') go(title);
    else this.night.press(id);
  },
  key(c) {
    if (c === 'Escape') { if (this.paused) this.resume(); else this.pause(); }
    else if (!this.paused) this.night.key(c);
  },
};
const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)'); // same as #rotate in style.css

// A hidden tab goes silent, and a night in progress waits on the pause screen.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state === nightState && !nightState.paused) nightState.pause();
    audio.hold();
  } else if (!(state === nightState && nightState.paused)) audio.release();
});

const jumpscare = {
  enter(id, n, why) {
    this.id = id;
    this.n = n;
    this.why = why;
    this.t = 0;
    audio.play('jumpscare', { path: SLOTS[id].sounds?.jumpscare });
  },
  update(dt) { this.t += dt; if (this.t > 1.3) go(gameover, this.id, this.n, null, this.why); },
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
  enter(id, n, pages, why) {
    this.id = id;
    this.n = n;
    this.why = why;     // key of TEXT.why
    this.pages = pages; // set when the night ended without every page
    this.music = audio.loop('gameOver');
  },
  exit() { this.music.stop(); },
  draw(ctx) {
    ui.darkBg(ctx);
    ui.heading(ctx, 'GAME OVER', W / 2, 230, { size: 60, outline: '#9b1035' });
    const line = this.pages ? TEXT.pagesMissing.replace('{got}', this.pages.got).replace('{need}', this.pages.need)
      : TEXT.found.replace('{name}', save.slotName(this.id));
    ui.text(ctx, line, W / 2, 300, { size: 24 });
    if (this.why) ui.text(ctx, TEXT.why[this.why].replace('{name}', save.slotName(this.id)), W / 2, 338, { size: 18, color: ui.THEME.border });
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
