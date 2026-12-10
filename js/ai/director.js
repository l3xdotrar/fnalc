// Runs every seeker: picks targets through its behavior, walks there one room per successful move roll,
// searches the room (and its closet), reacts to noise, and applies the rules for finding the player.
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

export class Director {
  constructor(night, cfg) {
    this.night = night;
    this.time = 0;
    this.agents = [];
    for (const [id, aggression] of Object.entries(cfg.aggression)) {
      const slot = SLOTS[id];
      const behavior = slot && behaviors[slot.behavior];
      if (!behavior) continue; // reported by validateContent()
      const a = {
        id, slot, behavior, aggression,
        room: slot.start, mode: 'idle', path: [], stayOverride: null,
        timer: slot.moveInterval, wait: cfg.startDelay?.[id] ?? 0,
        t: 0, stay: 0, closet: false, checking: false, seen: {},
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

  interval(a) {
    return a.slot.moveInterval * (ROOMS[a.room].kind === 'hall' ? a.slot.hallFactor ?? 1 : 1);
  }

  tick(dt) {
    this.time += dt;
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
    this.checkFound();
  }

  plan(a, choice) {
    if (!choice) return;
    a.stayOverride = choice.stay ?? null;
    a.path = bfs(a.room, choice.room);
    if (a.path.length) a.mode = 'walk';
    else this.arrive(a);
  }

  // `graced`: the entry warning has already run. A step into the player's room first waits
  // TUNING.enterGrace seconds with approaching footsteps, so the player can still hide.
  step(a, graced = false) {
    if (!graced && a.path[0] === this.night.room) {
      a.mode = 'entering';
      a.t = TUNING.enterGrace;
      this.night.onApproach(a);
      return;
    }
    const from = a.room;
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
    a.closet = !!r.closet && !!a.slot.checksClosets; // seekers without checksClosets never open one, noise or not
    a.checking = false;
    a.rareLeave = Math.random() < (a.slot.leavingRareChance ?? 0);
    if (a.closet) {
      a.stay = Math.max(a.stay, (a.slot.closetApproach ?? TUNING.closetApproach) + a.slot.closetTime);
      this.night.onClosetApproach(a);
    }
  }

  search(a, dt) {
    a.t += dt;
    if (a.closet) {
      const start = a.slot.closetApproach ?? TUNING.closetApproach, end = start + a.slot.closetTime; // slot may override the walk-over time
      const on = a.t >= start && a.t < end;
      if (on !== a.checking) {
        a.checking = on;
        this.night.onClosetCheck(a, on);
      }
    }
    if (a.t >= a.stay) {
      if (a.checking) this.night.onClosetCheck(a, false);
      a.checking = a.closet = false;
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

  // Loud noise in `room`: every seeker in it or one link away comes to search it (closets only if it checks them).
  noise(room) {
    for (const a of this.agents) {
      if (a.wait > 0) continue;
      if (a.room !== room && !ROOMS[room].links.includes(a.room)) continue;
      if (a.checking) this.night.onClosetCheck(a, false);
      a.checking = false;
      this.plan(a, { room });
    }
  }

  checkFound() {
    const n = this.night;
    if (n.ended) return;
    for (const a of this.agents) {
      if (a.room !== n.room) continue;
      if (!n.hidden || n.laptop) return n.caught(a);           // in the open, or the laptop glows
      if (a.checking) return n.caught(a);                       // closet opened with you inside
    }
  }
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
  }
  NIGHTS.forEach((n, i) => {
    for (const id in n.aggression) if (!SLOTS[id]) errs.push(`Night ${i + 1} uses unknown slot ${id}`);
  });
  return errs;
}
