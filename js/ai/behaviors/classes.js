// Classroom sweeper: walks straight to the least recently searched classroom anywhere in the school
// (passing through halls without searching them), then on to the next. Pairs with checksClosets.
// A room it is suspicious of (TUNING.suspicion.follow or more) comes first.
// With slot.breakRoom / breakChance / breakStay it sometimes takes a break there instead.
import { ROOMS, TUNING } from '../../content.js';
import { between } from '../director.js';

const CLASSES = Object.keys(ROOMS).filter(id => ROOMS[id].kind === 'class');

export default {
  next(a) {
    const s = a.slot;
    if (s.breakRoom && a.room !== s.breakRoom && Math.random() < (s.breakChance ?? 0)) {
      return { room: s.breakRoom, stay: between(s.breakStay), brk: true };
    }
    let hot = null, hotV = TUNING.suspicion.follow;
    for (const [r, v] of Object.entries(a.sus)) {
      if (r !== a.room && ROOMS[r].kind === 'class' && v >= hotV) { hot = r; hotV = v; }
    }
    if (hot) return { room: hot };
    let best = null, bestT = Infinity;
    for (const r of CLASSES) {
      if (r === a.room) continue;
      const t = (a.seen[r] ?? -1e9) + Math.random(); // random part breaks ties
      if (t < bestT) { best = r; bestT = t; }
    }
    return { room: best };
  },
};
