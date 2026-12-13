// Text version of FNALC for AI agents, running the real game code in ../js. The guide is README.md next to
// this file; running this script without arguments prints it.
//
// Every call is a new process. A game is a seed plus a log of commands (saves/<name>.json), and each call
// replays the current night from that log before adding to it, so no server has to stay running.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const fail = text => { console.error(text); process.exit(1); };
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 7)) fail(`Node 22.7 or newer is needed (this is ${process.versions.node}).`);

const dir = path.dirname(fileURLToPath(import.meta.url));
const [name, ...rest] = process.argv.slice(2);
if (!name || /^(-h|--help|help)$/.test(name)) {
  console.log(fs.readFileSync(path.join(dir, 'README.md'), 'utf8'));
  process.exit(0);
}
if (!/^[a-z0-9-]{1,40}$/.test(name)) fail('Player names use only a-z, 0-9 and "-".');
const input = rest.join(' ').split(';').map(s => s.trim().toLowerCase()).filter(Boolean);

// Seeded randomness, set before the game loads: the same log always gives the same night.
let rng = 0;
Math.random = () => {
  rng = (rng + 0x6d2b79f5) >>> 0;
  let t = Math.imul(rng ^ (rng >>> 15), rng | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const reseed = key => { rng = createHash('sha256').update(key).digest().readUInt32LE(0); };

const { Night } = await import('../js/night.js');
const { NIGHTS, ROOMS, TEXT, TUNING } = await import('../js/content.js');
const { fillNames, slotName } = await import('../js/save.js');
const { spriteState } = await import('../js/room.js');
const { onCaption } = await import('../js/ui.js');

// Replaying a log only works on the code it was recorded with.
const hash = createHash('sha256');
for (const f of fs.readdirSync(path.join(dir, '../js'), { recursive: true }).sort()) {
  if (f.endsWith('.js')) hash.update(fs.readFileSync(path.join(dir, '../js', f)));
}
const engine = hash.digest('hex').slice(0, 12);

const HOURS = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM'];
const S = TUNING.stamina, C = TEXT.captions;
const CAMS = Object.keys(ROOMS).filter(id => ROOMS[id].cam).sort((a, b) => ROOMS[a].cam - ROOMS[b].cam);
const STAGE = { moving: 'searching', staying: 'standing still', leaving: 'about to leave', leavingRare: 'about to leave' };
const roomId = s => Object.keys(ROOMS).find(id => id.toLowerCase() === s || (s && String(ROOMS[id].cam) === s));

// --- what the player perceives ---
let out = [], muted = false;       // muted while replaying
let n, result, stats, sight, seen; // sight: what is in view now; seen: seeker -> where and when last in view
let heard = [];
onCaption(text => heard.push(text));
const say = text => { if (!muted) out.push(text); };
const note = text => say(`  ${n.t.toFixed(1).padStart(5)}s  ${text}`);

// Captions that only tell you something is around, or that you picked something up. Others call for a decision.
const MINOR = new Set([C.nearby, C.closetClose, ...['north', 'south', 'east', 'west'].map(d => C.footsteps.replace('{dir}', d))]);
const PICKED = [C.snack, C.allPages, C.page.split('{')[0]];
const urgent = text => !MINOR.has(text) && !PICKED.some(p => text.startsWith(p));

// Who and what is on screen: the watched camera while the laptop is open, else the room.
function view() {
  const room = n.laptop ? CAMS.find(id => ROOMS[id].cam === n.cam) : n.room;
  const lost = n.laptop && n.disrupt > 0.35, who = {};
  if (!lost) for (const a of n.director.at(room)) who[a.id] = STAGE[spriteState(a)];
  return { room, cam: n.laptop, lost, who, item: n.laptop && !lost ? n.items[room] : undefined };
}
const describe = v => [...Object.entries(v.who).map(([id, s]) => `${slotName(id)} (${s})`), v.item && `item: ${v.item}`].filter(Boolean).join(', ');

// Report changes in view since the last tick. Returns 2 if someone came or went in the room, 1 on camera, else 0.
function look() {
  const now = view(), was = sight;
  if (now.lost) {
    const fresh = !was.lost;
    sight = { ...was, lost: true };
    if (fresh) note(`CAM ${now.room}: SIGNAL LOST, someone is moving there`);
    return fresh ? 1 : 0;
  }
  for (const id in now.who) seen[id] = { room: now.room, t: n.t };
  sight = now;
  if (was.room !== now.room || was.cam !== now.cam) return 0; // looking somewhere else: the command reports it
  const at = now.cam ? `CAM ${now.room}: ` : '';
  let level = 0;
  for (const id in now.who) {
    if (!was.who[id]) { note(`${at}${slotName(id)} is here (${now.who[id]})`); level = now.cam ? 1 : 2; }
    else if (was.who[id] !== now.who[id]) note(`${at}${slotName(id)} is now ${now.who[id]}`);
  }
  for (const id in was.who) if (!now.who[id]) { note(`${at}${slotName(id)} left`); level = now.cam ? 1 : 2; }
  if (now.item !== was.item) note(now.item ? `${at}item: ${now.item}` : `${at}the ${was.item} is gone`);
  return level;
}

// Print what was heard. Returns 2 for anything urgent, 1 for minor sounds, 0 for silence.
function listen() {
  const list = heard;
  heard = [];
  for (const text of list) note(text);
  return list.length ? (list.some(urgent) ? 2 : 1) : 0;
}

// Let time pass, perceiving at every tenth of a second. Stops early at an event of level `stopAt` or higher.
// Returns the highest level perceived.
function pass(seconds, stopAt = 9) {
  let top = 0;
  for (let i = Math.round(seconds * 10); i > 0 && !result; i--) {
    const hour = n.hour;
    n.tick(0.1);
    n.update(0.1);
    let level = listen();
    if (result) return 9;
    level = Math.max(level, look());
    if (n.hour !== hour) note(`The clock strikes ${HOURS[n.hour]}.`);
    top = Math.max(top, level);
    if (level >= stopAt) break;
  }
  return top;
}

function status() {
  const r = ROOMS[n.room], here = view(), into = Math.floor(n.t - n.hour * n.hourSeconds);
  const cost = n.boost > 0 ? 0 : S.moveCost, left = n.stamina - (n.hidden ? S.hideCost : 0);
  const quiet = Math.max(0, (S.windedBelow - left) / S.regen);
  const next = n.boost > 0 ? `free and silent for ${Math.ceil(n.boost)} s` : left < cost ? 'too tired' : quiet ? `LOUD (silent in ${Math.ceil(quiet)} s)` : 'silent';
  say(`--- Night ${n.n} | ${HOURS[n.hour]} + ${into} of ${n.hourSeconds} s | pages ${n.pagesGot}/${n.pagesNeed} | stamina ${Math.floor(n.stamina)}/${S.start} | battery ${Math.ceil(n.battery)}%`);
  say(`You: ${n.room} (${r.name}), ${n.hidden ? 'HIDDEN in the closet' : r.closet ? 'in the open, closet available' : 'in the open, no closet here'}, here for ${Math.floor(n.linger)} s. A move now: ${next}.`);
  if (here.cam) say(`Laptop OPEN on CAM ${here.room}: ${here.lost ? 'SIGNAL LOST' : describe(here) || 'empty'}`);
  else if (describe(here)) say(`IN THE ROOM WITH YOU: ${describe(here)}`);
  say(`Doors: ${r.links.filter(id => !ROOMS[id].noPlayer).join(', ')}`);
  const past = Object.entries(seen).filter(([id]) => !here.who[id] || here.lost);
  if (past.length) say(`Last seen: ${past.map(([id, s]) => `${slotName(id)} in ${s.room} ${Math.round(n.t - s.t)} s ago`).join(', ')}`);
}

// --- commands ---
// Each takes effect at once, then costs the time a person needs to do it. Returns true to drop the rest of the chain.
const no = text => { say(`  Not possible: ${text}`); return true; };
const REACT = 0.5;

function watch(rooms) {
  for (const [i, id] of rooms.entries()) {
    n.setCam(ROOMS[id].cam);
    sight = view();
    for (const a in sight.who) seen[a] = { room: id, t: n.t };
    note(`CAM ${id}: ${sight.lost ? 'SIGNAL LOST' : describe(sight) || 'empty'}`);
    if (pass(REACT, 2) >= 2) {
      if (!result && i < rooms.length - 1) say(`  (Interrupted. Not checked: ${rooms.slice(i + 1).join(', ')})`);
      return true;
    }
  }
  return false;
}

function act(line) {
  const [cmd, ...args] = line.split(/\s+/);
  heard = [];
  if (cmd === 'look') return false;
  if (cmd === 'idle') { pass(Number(args[0])); return false; } // the clock ran while the agent was thinking
  if (cmd === 'wait' || cmd === 'rest') {
    const s = Number(args[0]);
    if (!(s > 0)) return no(`${cmd} needs a number of seconds, like "${cmd} 5".`);
    return pass(Math.min(60, s), cmd === 'wait' ? 1 : 2) >= (cmd === 'wait' ? 1 : 2);
  }
  if (cmd === 'move') {
    const id = roomId(args[0]);
    if (!id || !ROOMS[n.room].links.includes(id) || ROOMS[id].noPlayer) return no(`no door from ${n.room} to "${args[0] ?? ''}".`);
    if (n.hidden) return no('you are in the closet. Use "unhide" first.');
    n.move(id);
    if (!n.transit) return no('too tired to move.');
    stats.moves++;
    listen();
    let level = 0;
    while (n.transit && !result) level = Math.max(level, pass(0.1));
    if (!result) note(`You are in ${id}.`);
    return level >= 2;
  }
  if (cmd === 'hide' || cmd === 'unhide') {
    if (!ROOMS[n.room].closet) return no('there is no closet here.');
    if ((cmd === 'hide') === n.hidden) return no(n.hidden ? 'you are already hidden.' : 'you are not hidden.');
    n.toggleHide();
    if ((cmd === 'hide') !== n.hidden) return no('too tired.');
    if (n.hidden) stats.hides++;
    note(n.hidden ? 'You slip into the closet.' : 'You step out of the closet.');
    return pass(REACT) >= 2;
  }
  if (cmd === 'laptop' || cmd === 'close') {
    if ((cmd === 'laptop') === n.laptop) return false;
    n.toggleLaptop();
    if ((cmd === 'laptop') !== n.laptop) return no(n.battery <= 0 ? 'the battery is dead.' : 'too tired.');
    if (n.laptop) stats.laptop++;
    sight = view();
    note(n.laptop ? `Laptop open. CAM ${sight.room}: ${describe(sight) || 'empty'}` : 'Laptop closed.');
    return pass(REACT) >= 2;
  }
  if (cmd === 'scan' || cmd === 'cam') {
    if (!n.laptop) return no('open the laptop first.');
    const rooms = cmd === 'scan' ? CAMS : args.map(roomId);
    if (!rooms.length || rooms.some(id => !ROOMS[id]?.cam)) return no(`cam needs one or more of: ${CAMS.join(', ')}.`);
    return watch(rooms);
  }
  return no(`unknown command "${cmd}". Run the script without arguments for the guide.`);
}

// --- the saved game ---
const file = path.join(dir, 'saves', name + '.json');
const save = () => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(g));
};
function fresh(opts = []) {
  const o = Object.fromEntries(opts.map(s => s.split('=')));
  const num = (key, def, ok) => {
    const v = key in o ? Number(o[key]) : def;
    if (!ok(v)) fail(`${key}=${o[key]} is not valid.`);
    return v;
  };
  for (const key in o) if (!['speed', 'tries', 'seed'].includes(key)) fail(`Unknown option "${key}". Options: speed, tries, seed.`);
  return {
    seed: o.seed || createHash('sha256').update(name + Date.now()).digest('hex').slice(0, 8),
    speed: num('speed', 0, v => v >= 0 && v <= 10),
    tries: num('tries', 10, v => Number.isInteger(v) && v > 0),
    night: 1, attempt: 1, cmds: null, results: [], done: null,
  };
}

function begin() {
  reseed(`${g.seed}/${g.night}/${g.attempt}`);
  result = null;
  stats = { moves: 0, hides: 0, laptop: 0 };
  seen = {};
  heard = [];
  const fill = (text, id) => text.replace('{name}', slotName(id));
  n = new Night(g.night, NIGHTS[g.night - 1], {
    onCaught: (id, why) => { result = { end: 'caught', by: id, why, text: `${fill(TEXT.found, id)} ${fill(TEXT.why[why], id)}` }; },
    onWin: () => { result = { end: 'won', text: 'It is 6 AM. You survived the night!' }; },
    onLose: (got, need) => { result = { end: 'pages', text: TEXT.pagesMissing.replace('{got}', got).replace('{need}', need) }; },
  });
  sight = view();
}

function finish() {
  const { text, ...r } = result;
  g.results.push({ night: g.night, attempt: g.attempt, ...r, seconds: Math.round(n.t), pages: n.pagesGot, ...stats, cmds: g.cmds });
  g.cmds = null;
  note(`*** ${r.end === 'won' ? '' : 'GAME OVER. '}${text} ***`);
  if (r.end === 'won') {
    if (g.night === NIGHTS.length) g.done = `You beat all ${NIGHTS.length} nights!`;
    else { g.night++; g.attempt = 1; }
  } else if (g.attempt >= g.tries) g.done = `No attempts left on Night ${g.night}.`;
  else g.attempt++;
  say(g.done ? `YOUR GAME IS OVER. ${g.done}` : `Use "start" for Night ${g.night}, attempt ${g.attempt} of ${g.tries}.`);
}

function results() {
  say(`Player ${name} | seed ${g.seed} | speed ${g.speed} | ${g.done ?? `on Night ${g.night}, attempt ${g.attempt} of ${g.tries}`}`);
  for (const r of g.results) {
    const how = r.end === 'won' ? 'WON' : r.end === 'pages' ? 'lost: pages missing' : `lost: ${slotName(r.by)}, ${r.why}`;
    say(`  Night ${r.night} #${r.attempt}: ${how} | ${r.seconds} s | ${r.pages} pages | ${r.moves} moves, ${r.hides} hides, ${r.laptop} laptop`);
  }
}

// --- run this call's commands ---
let g = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fresh();
const asked = input[0]?.split(/\s+/) ?? ['look'];
if (asked[0] === 'new') {
  g = fresh(asked.slice(1));
  input.shift();
  say(`New game for ${name}: seed ${g.seed}, ${g.tries} attempts per night, ${g.speed ? `clock runs at ${g.speed}x while you think` : 'time stops while you think'}. Use "start".`);
}
if (input[0] === 'results') {
  results();
} else {
  if (g.cmds && g.engine !== engine) {
    g.cmds = null;
    say('The game was updated since your last command, so this attempt starts over. It does not count as a loss.');
  }
  if (g.cmds) {
    begin();
    muted = true;
    for (const c of g.cmds) act(c);
    muted = false;
    const away = Math.min(3600, (Date.now() - g.last) / 1000 * g.speed);
    if (away >= 0.1) {
      say(`  (${away.toFixed(1)} s went by while you were thinking.)`);
      input.unshift(`idle ${away.toFixed(1)}`);
    }
  }
  for (const [i, c] of input.entries()) {
    if (!c.startsWith('idle') || i) say(`> ${c}`);
    if (c === 'start') {
      if (g.done) { say(`  YOUR GAME IS OVER. ${g.done} Use "new" to play again.`); break; }
      if (g.cmds) { say('  A night is already running.'); break; }
      g.cmds = [];
      g.engine = engine;
      begin();
      say(`=== NIGHT ${g.night}, attempt ${g.attempt} of ${g.tries} ===`);
      say(fillNames(NIGHTS[g.night - 1].intro));
      continue;
    }
    if (!g.cmds) { say(g.done ? `  YOUR GAME IS OVER. ${g.done}` : `  No night is running. Use "start" for Night ${g.night}, attempt ${g.attempt} of ${g.tries}.`); break; }
    g.cmds.push(c);
    const stop = act(c);
    if (result) { finish(); break; }
    if (stop && i < input.length - 1) { say(`  (Stopped. Not done: ${input.slice(i + 1).join('; ')})`); break; }
  }
  if (g.cmds) status();
  else if (!input.length && asked[0] !== 'new') say(g.done ? `YOUR GAME IS OVER. ${g.done}` : `No night is running. Use "start" for Night ${g.night}, attempt ${g.attempt} of ${g.tries}.`);
}
if (input[0] !== 'results') g.last = Date.now(); // looking up results doesn't stop the clock
save();
console.log(out.join('\n'));
