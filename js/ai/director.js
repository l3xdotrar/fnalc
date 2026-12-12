// Runs every seeker: picks targets through its behavior, walks there one room per successful move roll,
// searches the room (and its closet, if suspicious enough), reacts to noise, sends seekers on breaks,
// and applies the rules for finding the player.
//
// Suspicion (TUNING.suspicion): each seeker keeps a 0-100 score per room. Sounds and sights the seeker
// perceives raise it (in the same room or one link away), and it fades over time. On entering a room
// with a closet, the chance to open it is slot bias + the room's suspicion + habit (how often the player
// hid there tonight, after the first time): nobody but a biased slot checks without a reason. Suspicion
// above `instant` makes a seeker open the closet right away, even mid-search. Seekers that meet share
// what they suspect, and walk to classrooms above `follow` first.
//
// Tension (TUNING.tension): rises while a seeker is in or next to the player's room. At 100, the
// nearest seekers that take breaks (slot.breakRoom) are sent there, giving the player a breather.
import { ROOMS, SLOTS, NIGHTS, TUNING, PLAYER_START } from '../content.js';
import { behaviors } from './behaviors/index.js';

// Shortest path from `from` to `to`, excluding `from`. Empty when already there or unreachable.
export function bfs(from, to) {
  if (from === to) return [];
  const prev = { [from]: null }, queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const l of ROOMS[cur].links) {
      if (l in prev) continue;
      prev[l] = cur;
      if (l === to) {
        const path = [];
        for (let r = to; r !== from; r = prev[r]) path.unshift(r);
        return path;
      }
      queue.push(l);
    }
  }
  return [];
}

const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
const near = (a, room) => a.room === room || ROOMS[room].links.includes(a.room);

export class Director {
  constructor(night, cfg) {
    this.night = night;
    this.time = 0;
    this.agents = [];
    this.hides = {};        // room -> times the player hid in its closet tonight
    this.tension = 0;
    this.calm = 0;          // seconds left before tension can rise again
    for (const [id, aggression] of Object.entries(cfg.aggression)) {
      const slot = SLOTS[id] && { ...SLOTS[id], ...cfg.slots?.[id] };
      const behavior = slot && behaviors[slot.behavior];
      if (!behavior) continue; // reported by validateContent()
      const a = {
        id, slot, behavior, aggression,
        room: slot.start, mode: 'idle', path: [], stayOverride: null,
        timer: slot.moveInterval, wait: cfg.startDelay?.[id] ?? 0,
        t: 0, stay: 0, closet: false, closetAt: 0, checking: false, seen: {}, sus: {},
      };
      behavior.init?.(a, this);
      this.agents.push(a);
    }
  }

  bump(n = 1) {
    for (const a of this.agents) a.aggression = Math.min(20, a.aggression + n);
  }

  emit(hook, ...args) {
    for (const a of this.agents) a.behavior[hook]?.(a, this, ...args);
  }

  at(room) { return this.agents.filter(a => a.room === room); }
  active() { return this.agents.filter(a => a.wait <= 0); }
  onBreak(a) { return !!a.slot.breakRoom && (a.room === a.slot.breakRoom || a.path[a.path.length - 1] === a.slot.breakRoom); }

  interval(a) {
    return a.slot.moveInterval * (ROOMS[a.room].kind === 'hall' ? a.slot.hallFactor ?? 1 : 1);
  }

  tick(dt) {
    this.time += dt;
    this.perceive(dt);
    for (const a of this.agents) {
      if (a.wait > 0) { a.wait -= dt; continue; }
      if (a.mode === 'idle') this.plan(a, a.behavior.next(a, this));
      if (a.mode === 'walk') {
        a.timer -= dt;
        if (a.timer <= 0) {
          if (1 + Math.floor(Math.random() * 20) <= a.aggression) this.step(a);
          a.timer = this.interval(a);
        }
      } else if (a.mode === 'entering') {
        a.t -= dt;
        if (a.t <= 0) this.step(a, true);
      } else if (a.mode === 'search') this.search(a, dt);
    }
    this.tense(dt);
    this.checkFound();
  }

  plan(a, choice) {
    if (!choice) return;
    a.stayOverride = choice.stay ?? null;
    a.path = bfs(a.room, choice.room);
    if (a.path.length) a.mode = 'walk';
    else this.arrive(a);
    if (choice.brk) this.joinBreak(a, choice.stay);
  }

  // Send a seeker somewhere else now, closing any closet it holds open.
  redirect(a, choice) {
    if (a.checking) this.night.onClosetCheck(a, false);
    a.checking = a.closet = false;
    this.plan(a, choice);
  }

  // Slots with breakWith = this seeker's id may come along on its break (slot.breakJoinChance).
  joinBreak(a, stay) {
    for (const b of this.active()) {
      if (b.slot.breakWith !== a.id || this.onBreak(b) || b.checking) continue;
      if (Math.random() < (b.slot.breakJoinChance ?? 0)) this.redirect(b, { room: b.slot.breakRoom, stay });
    }
  }

  // `graced`: the entry warning has already run. A step into the player's room, or the room the player is
  // walking to, first waits TUNING.enterGrace (hallGrace in a hall) seconds with approaching footsteps, so the
  // player can still hide or leave.
  step(a, graced = false) {
    const to = a.path[0], n = this.night;
    if (!graced && (to === n.room || to === n.transit?.to)) {
      a.mode = 'entering';
      a.t = ROOMS[to].kind === 'hall' ? TUNING.hallGrace : TUNING.enterGrace;
      this.tension += TUNING.tension.approach;
      this.night.onApproach(a);
      return;
    }
    const from = a.from = a.room;
    a.mode = 'walk';
    a.departing = false;
    a.room = a.path.shift();
    this.night.onMoved(a, from, a.room);
    if (!a.path.length) this.arrive(a);
  }

  arrive(a) {
    const r = ROOMS[a.room];
    a.mode = 'search';
    a.t = 0;
    a.seen[a.room] = this.time;
    a.stay = a.stayOverride ?? a.slot.roomTime;
    a.stayOverride = null;
    a.closet = a.checking = false;
    a.rareLeave = Math.random() < (a.slot.leavingRareChance ?? 0);
    // Seekers without checksClosets never open one, however suspicious.
    if (r.closet && a.slot.checksClosets && Math.random() * 100 < this.closetOdds(a, a.room)) this.openCloset(a);
  }

  // What makes seeker `a` want to open the closet in `room`, in percent points. Keys match TEXT.why.
  closetReasons(a, room) {
    const S = TUNING.suspicion, n = this.night, sus = a.sus[room] ?? 0;
    const stale = room === n.room && n.linger >= TUNING.stale.grace;
    return {
      stale: stale ? sus : 0,
      noise: stale ? 0 : sus,
      habit: Math.min(S.habitMax, Math.max(0, (this.hides[room] ?? 0) - 1) * S.habitPerHide),
      bias: a.slot.closetBias ?? 0,
    };
  }

  // Percent chance that seeker `a` opens the closet in `room` on arrival.
  closetOdds(a, room) {
    return Math.min(100, Object.values(this.closetReasons(a, room)).reduce((x, y) => x + y, 0));
  }

  // Walk over to the closet and open it `closetApproach` seconds from now.
  openCloset(a) {
    a.closet = true;
    a.why = Object.entries(this.closetReasons(a, a.room)).sort((x, y) => y[1] - x[1])[0][0]; // the main reason
    a.closetAt = a.t + (a.slot.closetApproach ?? TUNING.closetApproach);
    a.stay = Math.max(a.stay, a.closetAt + a.slot.closetTime);
    this.night.onClosetApproach(a);
  }

  search(a, dt) {
    a.t += dt;
    const r = ROOMS[a.room];
    if (!a.closet && r.closet && a.slot.checksClosets && (a.sus[a.room] ?? 0) >= TUNING.suspicion.instant) this.openCloset(a);
    if (a.closet) {
      const on = a.t >= a.closetAt && a.t < a.closetAt + a.slot.closetTime;
      if (on !== a.checking) {
        a.checking = on;
        this.night.onClosetCheck(a, on);
        if (!on) a.sus[a.room] = 0; // looked inside: nothing more to suspect here
      }
    }
    if (a.t >= a.stay) {
      if (a.checking) this.night.onClosetCheck(a, false);
      a.checking = a.closet = false;
      a.sus[a.room] = (a.sus[a.room] ?? 0) / 2; // searched it: half as suspicious
      a.mode = 'idle';
      // Leave right away, so the "leaving" sprite really is the last thing before the seeker goes.
      a.departing = true;
      this.plan(a, a.behavior.next(a, this));
      if (a.mode === 'walk') {
        this.step(a);
        a.timer = this.interval(a);
      }
    }
  }

  // --- suspicion ---

  // Seekers in `room` gain `here`, seekers one link away gain `far`, on `room`.
  alert(room, here, far) {
    for (const a of this.active()) {
      const v = a.room === room ? here : ROOMS[room].links.includes(a.room) ? far : 0;
      if (v) a.sus[room] = Math.min(100, (a.sus[room] ?? 0) + v);
    }
  }

  // A player sound from TUNING.suspicion.sounds (noise, closetDoor, laptop) in `room`.
  hear(kind, room) {
    const [here, far] = TUNING.suspicion.sounds[kind];
    this.alert(room, here, far);
  }

  // The player has stayed in `room` too long: every seeker, wherever it is, grows suspicious of it.
  stale(room, v, cap) {
    for (const a of this.active()) a.sus[room] = Math.max(a.sus[room] ?? 0, Math.min(cap, (a.sus[room] ?? 0) + v));
  }

  // The player hid in the closet of `room`: seekers learn favorite hiding spots.
  hid(room) { this.hides[room] = (this.hides[room] ?? 0) + 1; }

  // Fading, the glow of an open laptop, and sharing between seekers in the same room.
  perceive(dt) {
    const S = TUNING.suspicion, n = this.night;
    for (const a of this.agents) for (const r in a.sus) a.sus[r] = Math.max(0, a.sus[r] - S.decay * dt);
    if (n.laptop && n.room) this.alert(n.room, 0, S.laptopPerSecond * dt);
    const act = this.active();
    for (const a of act) for (const b of act) {
      if (a === b || a.room !== b.room) continue;
      for (const r in b.sus) if (b.sus[r] > (a.sus[r] ?? 0)) a.sus[r] = b.sus[r];
    }
  }

  // Loud noise in `room`: every seeker in it or one link away comes to search it (closets only if it checks them).
  noise(room) {
    this.hear('noise', room);
    for (const a of this.active()) if (near(a, room)) this.redirect(a, { room });
  }

  // --- tension ---

  tense(dt) {
    const T = TUNING.tension, n = this.night;
    if (this.calm > 0) { this.calm -= dt; this.tension = 0; return; }
    let rise = 0;
    for (const a of this.active()) {
      if (a.room === n.room) rise = Math.max(rise, T.inRoom);
      else if (ROOMS[n.room]?.links.includes(a.room) && ROOMS[a.room].kind !== 'offmap') rise = Math.max(rise, T.near);
    }
    this.tension = rise ? Math.min(100, this.tension + rise * dt) : Math.max(0, this.tension - T.decay * dt);
    // A visit always plays out: nobody is called away from, or at the door of, the player's room.
    const visiting = this.active().some(a => a.room === n.room || (a.mode === 'entering' && a.path[0] === n.room));
    if (this.tension >= 100 && !visiting) this.breather();
  }

  // Send the nearest seekers that take breaks off to their break room. Seekers mid-check stay.
  breather() {
    const T = TUNING.tension, n = this.night;
    const dist = a => bfs(a.room, n.room).length;
    const sent = this.active()
      .filter(a => a.slot.breakRoom && !this.onBreak(a) && !a.checking)
      .sort((a, b) => dist(a) - dist(b))
      .slice(0, T.sendAway);
    this.tension = 100;
    if (!sent.length) return;
    for (const a of sent) this.redirect(a, { room: a.slot.breakRoom, stay: between(T.breakStay) });
    this.tension = 0;
    this.calm = T.cooldown;
    n.onBreather?.(sent);
  }

  checkFound() {
    const n = this.night;
    if (n.ended) return;
    for (const a of this.agents) {
      if (a.room !== n.room) continue;
      // Already leaving: only a seeker coming through the very door the player is taking catches them.
      if (n.transit) {
        if (a.from === n.transit.to) return n.caught(a, 'door');
        continue;
      }
      if (!n.hidden) return n.caught(a, 'open');
      if (n.laptop) return n.caught(a, 'laptop');              // the screen glows through the slats
      if (a.checking) return n.caught(a, a.why);               // closet opened with you inside
    }
  }
}

export { between };

// The classroom seeker `a` suspects most, if any reaches TUNING.suspicion.follow. Not the one it is in.
export function suspect(a) {
  let hot = null, hotV = TUNING.suspicion.follow;
  for (const [r, v] of Object.entries(a.sus)) {
    if (r !== a.room && ROOMS[r].kind === 'class' && v >= hotV) { hot = r; hotV = v; }
  }
  return hot;
}

// Self-check of content.js. Returns a list of readable problems (empty when all is well).
export function validateContent() {
  const errs = [];
  for (const [id, r] of Object.entries(ROOMS)) {
    for (const l of r.links) {
      if (!ROOMS[l]) errs.push(`Room ${id} links to unknown room ${l}`);
      else if (!ROOMS[l].links.includes(id)) errs.push(`Link ${id} -> ${l} is one-way`);
    }
    if (r.cam && !r.map) errs.push(`Room ${id} has a camera but no map rectangle`);
  }
  if (!ROOMS[PLAYER_START] || ROOMS[PLAYER_START].noPlayer) errs.push(`PLAYER_START ${PLAYER_START} is not a player room`);
  for (const [id, s] of Object.entries(SLOTS)) {
    if (!behaviors[s.behavior]) errs.push(`Slot ${id}: unknown behavior "${s.behavior}"`);
    if (!ROOMS[s.start]) errs.push(`Slot ${id}: unknown start room ${s.start}`);
    else if (ROOMS[PLAYER_START] && s.start !== PLAYER_START && !bfs(s.start, PLAYER_START).length) errs.push(`Slot ${id}: can't reach the player's start`);
    if (s.breakRoom && !ROOMS[s.breakRoom]) errs.push(`Slot ${id}: unknown break room ${s.breakRoom}`);
    if (s.breakWith && !SLOTS[s.breakWith]) errs.push(`Slot ${id}: breakWith names unknown slot ${s.breakWith}`);
  }
  NIGHTS.forEach((n, i) => {
    for (const id in n.aggression) if (!SLOTS[id]) errs.push(`Night ${i + 1} uses unknown slot ${id}`);
  });
  return errs;
}
