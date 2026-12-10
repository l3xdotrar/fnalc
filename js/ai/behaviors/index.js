// Behavior registry. A slot in content.js names one of these in `behavior`.
// A behavior needs next(agent, director) -> { room, stay? }: the next room to search, and optionally
// how long to stay there. The director walks the seeker there and searches it.
// Optional: init(agent, director), and hooks called by the director's emit():
// onNightStart(), onCameraView(cam), onLaptopToggle(open), onPlayerMove(room).
import patrol from './patrol.js';
import classes from './classes.js';

export const behaviors = { patrol, classes };
