// Classroom sweeper: walks straight to the least recently searched classroom anywhere in the school
// (passing through halls without searching them), then on to the next. Pairs with checksClosets.
import { ROOMS } from '../../content.js';

const CLASSES = Object.keys(ROOMS).filter(id => ROOMS[id].kind === 'class');

export default {
  next(a) {
    let best = null, bestT = Infinity;
    for (const r of CLASSES) {
      if (r === a.room) continue;
      const t = (a.seen[r] ?? -1e9) + Math.random(); // random part breaks ties
      if (t < bestT) { best = r; bestT = t; }
    }
    return { room: best };
  },
};
