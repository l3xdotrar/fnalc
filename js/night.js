// One night of hide and seek: clock, stamina, battery, moving, hiding, laptop, pick-ups (pages,
// snacks), staying too long in one room, and the director.
import { TUNING, ROOMS, TEXT, PLAYER_START } from './content.js';
import { Director } from './ai/director.js';
import * as audio from './audio.js';
import * as ui from './ui.js';
import { drawRoomView } from './room.js';
import { drawLaptop } from './laptop.js';

const { W, H } = ui;
const HOURS = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM'];
const CAM_KEYS = { Digit0: 10, Minus: 11 };
const pick = list => list[Math.floor(Math.random() * list.length)];

// Compass direction and stereo side of room `to` as heard from room `from`, from their map positions.
function direction(from, to) {
  const a = ROOMS[from].map, b = ROOMS[to].map;
  const dx = (b.x + b.w / 2) - (a.x + a.w / 2), dy = (b.y + b.h / 2) - (a.y + a.h / 2);
  const dir = Math.abs(dx) > 20 ? (dx < 0 ? 'west' : 'east') : (dy < 0 ? 'north' : 'south'); // halls are tall, so prefer sideways
  return { dir, side: dx < -20 ? 'left' : dx > 20 ? 'right' : undefined };
}

export class Night {
  constructor(n, cfg, hooks) {
    this.n = n;
    this.hooks = hooks;
    this.hourSeconds = cfg.hourSeconds ?? TUNING.hourSeconds;
    this.t = 0;
    this.hour = 0;
    this.stamina = TUNING.stamina.start;
    this.battery = TUNING.battery.start;
    this.room = PLAYER_START;
    this.hidden = false;
    this.laptop = false;
    this.cam = ROOMS[PLAYER_START].cam;
    this.transit = null;
    this.disrupt = 0;
    this.ended = false;
    this.director = new Director(this, cfg);
    this.amb = audio.loop('ambience');
    this.closetLoop = null;  // sound loop while hidden in a closet
    this.nearbyCooldown = 0;
    this.linger = 0;         // seconds in the current room (TUNING.stale)
    this.boost = 0;          // seconds of free, silent moves left (snack)
    this.pagesNeed = cfg.pages ?? 0;
    this.pagesGot = 0;
    this.items = {};         // room -> 'page' | 'snack'
    this.pagesOut = 0;       // pages placed so far
    this.releasePages();
    this.restock();
    this.director.emit('onNightStart');
  }

  // `why`: a key of TEXT.why, shown on the game-over screen.
  caught(a, why) {
    if (this.ended) return;
    this.end();
    this.hooks.onCaught(a.id, why);
  }

  end() {
    if (this.ended) return;
    this.ended = true;
    this.amb.stop();
    this.closetLoop?.stop();
    this.closetLoop = null;
  }

  // The closet sound loops exactly while the player is hidden.
  syncClosetLoop() {
    if (this.hidden && !this.closetLoop) this.closetLoop = audio.loop('closetLoop');
    else if (!this.hidden && this.closetLoop) { this.closetLoop.stop(); this.closetLoop = null; }
  }

  // Now and then, a movement sound while a seeker is in or next to the player's room.
  rollNearby(dt) {
    const e = TUNING.nearby;
    this.nearbyCooldown -= dt;
    if (this.nearbyCooldown > 0) return;
    const near = this.director.agents.some(a => a.wait <= 0 && (a.room === this.room || ROOMS[this.room].links.includes(a.room)));
    if (!near || Math.random() >= e.chancePerSecond * dt) return;
    this.nearbyCooldown = e.cooldown;
    audio.play('nearby');
    ui.caption(TEXT.captions.nearby);
  }

  // Fixed 10 Hz simulation step.
  tick(dt) {
    if (this.ended) return;
    this.t += dt;
    const h = Math.floor(this.t / this.hourSeconds);
    if (h !== this.hour) {
      this.hour = h;
      if (h >= 6) {
        this.end();
        return this.pagesGot >= this.pagesNeed ? this.hooks.onWin() : this.hooks.onLose(this.pagesGot, this.pagesNeed);
      }
      if (TUNING.aggressionBumpHours.includes(h)) this.director.bump();
      if (this.releasePages()) ui.caption(TEXT.captions.newPage, 6);
      this.restock();
    }

    if (this.transit) {
      this.transit.t += dt;
      if (this.transit.t >= TUNING.moveTime) {
        this.room = this.transit.to;
        this.transit = null;
        this.linger = 0;
        this.take();
        this.director.emit('onPlayerMove', this.room);
      }
    }

    this.boost = Math.max(0, this.boost - dt);
    if (!this.transit) this.stay(dt);

    const s = TUNING.stamina;
    if (!this.transit) this.stamina = Math.min(s.start, this.stamina + s.regen * dt);

    const b = TUNING.battery;
    this.battery = Math.max(0, this.battery - (this.laptop ? b.openDrain : b.idleDrain) * dt);
    if (this.battery <= 0 && this.laptop) {
      this.setLaptop(false);
      audio.play('batteryDead');
      ui.caption(TEXT.captions.batteryDead);
    }

    this.director.tick(dt);
    if (this.ended) return;
    this.syncClosetLoop();
    this.rollNearby(dt);
  }

  update(dt) { this.disrupt -= dt; }

  // Staying put: after TUNING.stale.grace seconds, seekers grow suspicious of this room. That waits while
  // a seeker stands behind every way out, so the player can always act on the warning.
  stay(dt) {
    const S = TUNING.stale, exits = ROOMS[this.room].links.filter(r => !ROOMS[r].noPlayer);
    if (this.linger + dt >= S.grace && exits.every(r => this.director.at(r).length)) return;
    this.linger += dt;
    if (this.linger < S.grace) return;
    if (this.linger - dt < S.grace) ui.caption(TEXT.captions.stale);
    this.director.stale(this.room, (this.hidden ? S.hiddenPerSecond : S.perSecond) * dt, S.cap);
  }

  // Hour at which page number `i` (from 0) appears: spread over the first 5 hours, leaving time for the last.
  pageHour(i) { return Math.floor(i * 5 / this.pagesNeed); }

  // Place every page that is due, in classrooms without an item and away from the player.
  releasePages() {
    const before = this.pagesOut;
    while (this.pagesOut < this.pagesNeed && this.hour >= this.pageHour(this.pagesOut)) {
      const free = Object.keys(ROOMS).filter(id => ROOMS[id].kind === 'class' && id !== this.room && !this.items[id]);
      this.items[pick(free)] = 'page';
      this.pagesOut++;
    }
    return this.pagesOut > before;
  }

  // One snack out at a time, in a room without an item and away from the player.
  restock() {
    if (Object.values(this.items).includes('snack')) return;
    this.items[pick(Object.keys(ROOMS).filter(id => !ROOMS[id].noPlayer && id !== this.room && !this.items[id]))] = 'snack';
  }

  // Pick up whatever lies in the player's room.
  take() {
    const kind = this.items[this.room];
    if (!kind) return;
    delete this.items[this.room];
    audio.play('pickup');
    const c = TEXT.captions;
    if (kind === 'page') {
      this.pagesGot++;
      const last = this.pagesGot >= this.pagesNeed, wait = this.pagesGot === this.pagesOut; // nothing left to find yet
      ui.caption((last ? c.allPages : wait ? c.pageNext : c.page).replace('{got}', this.pagesGot)
        .replace('{need}', this.pagesNeed).replace('{hour}', HOURS[this.pageHour(this.pagesOut)]));
    } else {
      this.boost = TUNING.snack.boost;
      this.stamina = TUNING.stamina.start;
      ui.caption(c.snack);
    }
  }

  makeNoise(sound, text) {
    audio.play(sound);
    ui.caption(text);
    this.director.noise(this.room);
  }

  // --- actions ---
  move(to) {
    const r = ROOMS[this.room];
    if (this.ended || this.transit || this.hidden || !r.links.includes(to) || ROOMS[to].noPlayer) return;
    const s = TUNING.stamina;
    const cost = this.boost > 0 ? 0 : s.moveCost;
    if (this.stamina < cost) return ui.caption(TEXT.captions.tooTired, 1.5);
    const winded = this.boost <= 0 && this.stamina < s.windedBelow; // only a winded move makes noise
    this.stamina -= cost;
    this.setLaptop(false);
    this.transit = { to, t: 0 };
    audio.play('playerStep');
    if (winded) this.makeNoise('gasp', TEXT.captions.noiseMove);
  }

  toggleHide() {
    if (this.ended || this.transit || !ROOMS[this.room].closet) return;
    if (this.stamina < TUNING.stamina.hideCost) return ui.caption(TEXT.captions.tooTired, 1.5);
    this.stamina -= TUNING.stamina.hideCost;
    this.hidden = !this.hidden;
    audio.play(this.hidden ? 'closetClose' : 'closetOpen');
    // Getting in is silent, so hiding when you hear the warning is never held against you.
    if (this.hidden) this.director.hid(this.room);
    else this.director.hear('closetDoor', this.room);
  }

  // Player toggling the laptop: opening costs stamina, closing is free so it can never trap you.
  toggleLaptop() {
    if (this.laptop) return this.setLaptop(false);
    const cost = TUNING.stamina.laptopCost;
    if (this.stamina < cost) return ui.caption(TEXT.captions.tooTired, 1.5);
    this.setLaptop(true);
    if (this.laptop) {
      this.stamina -= cost;
      this.director.hear('laptop', this.room);
    }
  }

  setLaptop(on) {
    if (on === this.laptop) return;
    if (on && (this.battery <= 0 || this.transit)) return;
    this.laptop = on;
    audio.play(on ? 'laptopOpen' : 'laptopClose');
    this.director.emit('onLaptopToggle', on);
    if (on) this.director.emit('onCameraView', this.cam);
  }

  setCam(n) {
    if (!this.laptop || n === this.cam || !Object.values(ROOMS).some(r => r.cam === n)) return;
    this.cam = n;
    this.disrupt = 0.25;
    audio.play('camSwitch');
    this.director.emit('onCameraView', n);
  }

  // --- director callbacks ---
  onMoved(a, from, to) {
    if (this.laptop && (ROOMS[from].cam === this.cam || ROOMS[to].cam === this.cam)) this.disrupt = 0.8;
    if (to === this.room) {
      audio.play('doorOpen');
      ui.caption(TEXT.captions.enter);
    } else if (ROOMS[to].links.includes(this.room) && ROOMS[to].map) {
      const { dir, side } = direction(this.room, to);
      audio.play('footsteps', { side, volume: 0.7 });
      ui.caption(TEXT.captions.footsteps.replace('{dir}', dir));
    }
  }

  // A seeker is about to step into the player's room, or the one the player is walking to
  // (TUNING.enterGrace seconds away).
  onApproach(a) {
    const { dir, side } = direction(a.path[0], a.room);
    audio.play('footsteps', { side });
    ui.caption(TEXT.captions.approach.replace('{dir}', dir));
  }

  // Tension peaked: some seekers were sent off on a break.
  onBreather() {
    ui.caption(TEXT.captions.breather);
  }

  onClosetApproach(a) {
    if (a.room !== this.room || !this.hidden) return;
    audio.play('footsteps', { volume: 0.5 });
    ui.caption(TEXT.captions.closetApproach);
  }

  onClosetCheck(a, on) {
    if (a.room !== this.room) return;
    audio.play(on ? 'closetOpen' : 'closetClose');
    ui.caption(on ? TEXT.captions.closetOpen : TEXT.captions.closetClose);
  }

  // --- input ---
  press(id) {
    if (id === 'laptop') this.toggleLaptop();
    else if (id === 'hide') this.toggleHide();
    else if (id.startsWith('go:')) this.move(id.slice(3));
    else if (id.startsWith('cam')) this.setCam(Number(id.slice(3)));
  }

  key(code) {
    if (code === 'Tab') this.toggleLaptop();
    else if (code === 'KeyH') this.toggleHide();
    else if (/^Digit[1-9]$/.test(code)) this.setCam(Number(code.slice(5)));
    else if (CAM_KEYS[code]) this.setCam(CAM_KEYS[code]);
  }

  // --- drawing ---
  draw(ctx) {
    if (this.laptop) drawLaptop(ctx, this);
    else drawRoomView(ctx, this);
    if (this.transit) {
      const k = this.transit.t / TUNING.moveTime;
      ctx.fillStyle = `rgba(0,0,0,${Math.min(1, k * 2)})`;
      ctx.fillRect(0, 0, W, H);
      ui.heading(ctx, `Moving to ${ROOMS[this.transit.to].name}…`, W / 2, H / 2, { size: 28, ow: 3 });
    }
    this.drawHud(ctx);
    ui.drawCaptions(ctx);
  }

  drawHud(ctx) {
    const s = TUNING.stamina;
    const color = this.stamina < s.windedBelow ? '#ffaa55' : ui.THEME.pinkHover;
    const label = this.stamina < s.windedBelow ? 'WINDED' : 'STAMINA';
    if (this.boost > 0) ui.bar(ctx, 20, 20, 240, 14, this.boost / TUNING.snack.boost, '#ffe27a', 'SECOND WIND');
    else ui.bar(ctx, 20, 20, 240, 14, this.stamina / s.start, color, label);
    ui.bar(ctx, 20, 52, 240, 14, this.battery / TUNING.battery.start, this.battery < 20 ? '#ffaa55' : '#99dd99', 'BATTERY');
    ui.heading(ctx, HOURS[Math.min(this.hour, 5)], W - 24, 36, { size: 36, align: 'right', ow: 3 });
    const pages = this.pagesNeed ? `  ·  Pages ${this.pagesGot}/${this.pagesNeed}` : '';
    ui.heading(ctx, `Night ${this.n}${pages}`, W - 24, 70, { size: 18, align: 'right', ow: 3, shadow: 0 });
    if (!this.laptop) ui.heading(ctx, ROOMS[this.room].name + (this.hidden ? ' · in the closet' : ''), W / 2, 36, { size: 26, ow: 3 });

    ui.button(ctx, 'pause', 1010, 12, 60, 46, 'II', { size: 20 });
    if (!this.transit) {
      const dead = !this.laptop && this.battery <= 0;
      ui.button(ctx, 'laptop', 430, 652, 420, 56, this.laptop ? '▼ CLOSE LAPTOP' : dead ? 'BATTERY DEAD' : '▲ LAPTOP', { disabled: dead });
    }
  }
}
