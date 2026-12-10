// Alternates hall and classroom, visiting the least recently searched one next.
// From a hall it sometimes leaves for the cafeteria (slot.cafeteriaChance) and stays there a while.
import { ROOMS } from '../../content.js';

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
    const r = ROOMS[a.room];
    const of = kind => r.links.filter(l => ROOMS[l].kind === kind);
    if (r.kind === 'offmap') return { room: r.links[0] };
    if (r.kind === 'hall') {
      const [lo, hi] = a.slot.cafeteriaStay;
      if (Math.random() < a.slot.cafeteriaChance) return { room: 'cafeteria', stay: lo + Math.random() * (hi - lo) };
      const classes = of('class');
      return { room: leastRecent(a, classes.length ? classes : of('hall')) };
    }
    return { room: leastRecent(a, of('hall')) };
  },
};
