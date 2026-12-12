// Alternates hall and classroom, visiting the least recently searched one next.
// A room it is suspicious of (TUNING.suspicion.follow or more) comes first.
// From a hall it sometimes takes a break in slot.breakRoom (breakChance) and stays there a while (breakStay).
import { ROOMS } from '../../content.js';
import { between, suspect } from '../director.js';

function leastRecent(a, rooms) {
  let best = null, bestT = Infinity;
  for (const r of rooms) {
    const t = (a.seen[r] ?? -1e9) + Math.random(); // random part breaks ties
    if (t < bestT) { best = r; bestT = t; }
  }
  return best;
}

export default {
  next(a) {
    const hot = suspect(a);
    if (hot) return { room: hot };
    const r = ROOMS[a.room];
    const of = kind => r.links.filter(l => ROOMS[l].kind === kind);
    if (r.kind === 'offmap') return { room: r.links[0] };
    if (r.kind === 'hall') {
      const s = a.slot;
      if (s.breakRoom && Math.random() < (s.breakChance ?? 0)) return { room: s.breakRoom, stay: between(s.breakStay), brk: true };
      const classes = of('class');
      return { room: leastRecent(a, classes.length ? classes : of('hall')) };
    }
    return { room: leastRecent(a, of('hall')) };
  },
};
