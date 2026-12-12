// FNALC content and tuning.
// Everything you customize lives in this file: names, art, sound, text, map, nights and numbers.
// Asset paths are relative to index.html, for example './assets/img/rooms/west-hall.webp'.
// Leave a path as null to use the built-in gray-box placeholder.
// See README.md, section "Adding your assets", for sizes and formats.

export const TEXT = {
  title: 'Five Nights at the Literature Club',
  short: 'FNALC',
  disclaimer: 'Unofficial fan game. Not affiliated with or endorsed by the original rights holders.',
  warning: 'This game contains flashing images, loud sounds and jumpscares.',
  found: 'You were found by {name}.',
  // Second line of the game-over screen: what gave you away.
  why: {
    open: 'You were out in the open.',
    door: 'You ran into each other in the doorway.',
    laptop: 'The glow of your laptop gave you away.',
    stale: 'You stayed in one room too long.',
    habit: 'You hid in that closet too often.',
    noise: 'Something you did nearby was heard: a stumble, a closet door, or the laptop.',
    bias: '{name} checks closets more often than the others.',
  },
  pagesMissing: 'It\'s 6 AM, but you only found {got} of {need} pages.',
  end: 'That is every night so far. More are coming.',
  iosFullscreen: 'Safari on iPhone can\'t play pages fullscreen. Tap Share, then Add to Home Screen, and open FNALC from the new icon.',
  captions: {
    footsteps: '[Footsteps nearby, {dir}]',
    enter: '[Someone comes into the room]',
    approach: '[Footsteps coming this way, {dir}]',
    closetApproach: '[Footsteps come toward the closet]',
    closetOpen: '[The closet door opens]',
    closetClose: '[The closet door closes]',
    noiseMove: '[You stumble, out of breath]',
    nearby: 'You hear movement.',
    breather: '[The footsteps fade into the distance]',
    tooTired: 'Too tired.',
    batteryDead: 'The laptop battery is dead.',
    page: 'You found a page ({got}/{need}).',
    pageNext: 'You found a page ({got}/{need}). The next one appears at {hour}.',
    newPage: 'Another page has appeared. Check the cameras.',
    allPages: 'You have every page. Survive until 6 AM.',
    snack: '[A second wind: moving costs no stamina for a while]',
    stale: 'You\'ve stayed here a while. Someone will come to look.',
  },
};

export const TUNING = {
  hourSeconds: 60,                 // 6 hours of 60 s = 6 min per night (a night may override it)
  stamina: {
    start: 40,                     // also the maximum
    regen: 6,                      // per second while not moving
    moveCost: 20,                  // per room change: half your stamina
    laptopCost: 8,                 // opening the laptop: a fifth (closing is free)
    hideCost: 5,                   // entering or leaving the closet
    windedBelow: 30,               // moving below this is loud; above it, moving is silent
  },
  battery: { start: 100, idleDrain: 0.02, openDrain: 0.35 },
  moveTime: 1.5,                   // seconds the player takes to change rooms
  closetApproach: 1.5,             // seconds between a seeker entering and opening the closet
  enterGrace: 2,                   // warning (approaching footsteps) before a seeker steps into your room...
  hallGrace: 4,                    // ...longer in a hall: nowhere to hide, and leaving takes moveTime
  nearby: { chancePerSecond: 0.1, cooldown: 10 }, // movement sound while a seeker is in or next to your room
  aggressionBumpHours: [2, 4],     // every slot gets +1 aggression at these hours
  // Closet checks by suspicion (see js/ai/director.js). Scores are 0-100 per seeker per room.
  suspicion: {
    decay: 2,                      // points lost per second
    instant: 60,                   // at or above this, a seeker in the room opens the closet at once
    follow: 40,                    // seekers go to classrooms at or above this first
    habitPerHide: 5,               // +% per time the player hid in that closet tonight, after the first...
    habitMax: 20,                  // ...up to this
    laptopPerSecond: 3,            // open laptop: seekers one room away gain this per second
    sounds: {                      // [seekers in the room, seekers one link away]
      noise: [60, 35],             // stumbling while winded
      closetDoor: [80, 10],        // getting out of a closet
      laptop: [15, 6],             // opening the laptop
    },
  },
  // Staying in one room too long: after `grace` s, every seeker grows suspicious of your room by
  // `perSecond` (`hiddenPerSecond` while in its closet), up to `cap`. That brings them to look
  // and raises their closet odds. Keep it above suspicion.follow: it fades a little before they check.
  // Changing rooms resets it. It pauses while a seeker stands behind every way out.
  stale: { grace: 45, perSecond: 4, hiddenPerSecond: 6, cap: 45 },
  // Pick-ups, taken by walking into their room. Each hour (and at the start), one snack is placed in a
  // random room if none is out: moving costs no stamina for `boost` s and is never loud.
  // Pages (per night, NIGHTS[].pages) only appear in classrooms.
  snack: { boost: 25 },
  // Pressure on the player. Rises per second while a seeker is in (inRoom) or next to (near) your room,
  // jumps on an entry warning (approach), falls otherwise (decay). At 100, once nobody is in or entering
  // your room (a visit always plays out), the nearest `sendAway` seekers that take breaks leave for their
  // break room for `breakStay` seconds; then `cooldown` s of calm.
  tension: { inRoom: 10, near: 4, approach: 15, decay: 3, sendAway: 3, breakStay: [30, 45], cooldown: 15 },
};

// Default closet position in a classroom image (1280x720 space). It is also the tap area for hiding.
// A room can override it with its own `closetRect`.
export const LAYOUT = {
  closet: { x: 960, y: 170, w: 220, h: 380 },
};

export const IMAGES = {
  title: './assets/img/Protagonist_Bedroom.webp',   // title screen background (darkened for the text)
  closet: null,   // 1280x720 transparent overlay: the view from inside the closet (slats)
  page: null,     // a missing page lying in a room (any size; drawn about 70 px tall)
  snack: './assets/img/cupcake.webp',               // a snack lying in a room
};

// Optional font files (.ttf/.otf/.woff2). DDLC uses Riffic Free Bold for headings and buttons,
// Aller for body text. Left null, a similar system font is used.
export const FONTS = {
  heading: null,   // e.g. './assets/fonts/RifficFree-Bold.ttf'
  body: null,      // e.g. './assets/fonts/Aller_Rg.ttf'
};

export const AUDIO = {
  titleMusic: './assets/audio/menu.mp3',    // loop on the title screen
  ambience: './assets/audio/ambiance.mp3',  // loop for the whole night
  gameOver: './assets/audio/caught.mp3',    // loop on the game-over screen
  uiHover: './assets/audio/hover.mp3',      // mouse moves onto a button
  uiSelect: './assets/audio/select.mp3',    // a button is pressed
  closetLoop: './assets/audio/closet.mp3',  // loop while you hide in a closet
  nearby: './assets/audio/movement.mp3',    // now and then while a seeker is in or next to your room
  footsteps: null,    // a seeker in a room next to yours
  doorOpen: null,     // a seeker comes into your room
  playerStep: null,   // you change rooms
  closetOpen: './assets/audio/closet-open.mp3',    // leaving the closet, or a seeker opening it
  closetClose: './assets/audio/closet-close.mp3',  // getting into the closet, or a seeker closing it
  gasp: null,         // you moved while winded
  laptopOpen: null,
  laptopClose: null,
  camSwitch: null,
  batteryDead: null,
  chime: null,        // 6 AM
  pickup: null,       // you pick up a page or a snack
  jumpscare: './assets/audio/mscare.mp3',  // used when a slot has no jumpscare sound of its own
};

// Map graph: three halls in an H, two inner classes, three outer classes on each side.
// cam: camera number (null = no camera). kind: hall or class. closet: has a hiding spot.
// noPlayer: the player can't go there. image: background, shared by the room view and its camera.
// Backgrounds are stretched to 1280x720; all positions below are in that space.
// closetRect: where this room's closet is in its image (defaults to LAYOUT.closet).
// spot: where a seeker stands on the camera (bottom-center, h = height). Sprites are cut off at the
// bottom, so y = 720 puts the cut on the frame edge.
// map: rectangle on the laptop's map. short: label on the map.
const HALL = './assets/img/Corridor.webp';   // background for all three halls
const INNER = './assets/img/Club.webp';      // background for the two inner classes
const OUTER = './assets/img/Class.webp';     // background for the six outer classes
const INNER_CLOSET = { x: 918, y: 281, w: 109, h: 169 };   // matches the back-right cabinet in the owner's inner-class art
const OUTER_CLOSET = { x: 1052, y: 292, w: 87, h: 137 };   // matches the panel right of the door in the owner's outer-class art
const HALL_SPOT = { x: 640, y: 720, h: 640 };
const CLASS_SPOT = { x: 560, y: 720, h: 600 };
const inner = { kind: 'class', closet: true, image: INNER, closetRect: INNER_CLOSET, spot: CLASS_SPOT };
const outer = { kind: 'class', closet: true, image: OUTER, closetRect: OUTER_CLOSET, spot: CLASS_SPOT };
const hall = { kind: 'hall', image: HALL, spot: HALL_SPOT };
export const ROOMS = {
  hallW:  { ...hall,  name: 'West hall', short: 'W',   cam: 1,  links: ['W1', 'W2', 'W3', 'innerN', 'innerS', 'cross', 'cafeteria'], map: { x: 952, y: 110, w: 46, h: 388 } },
  hallE:  { ...hall,  name: 'East hall', short: 'E',   cam: 2,  links: ['E1', 'E2', 'E3', 'innerN', 'innerS', 'cross', 'library'], map: { x: 1124, y: 110, w: 46, h: 388 } },
  cross:  { ...hall,  name: 'Cross hall', short: 'Cross',  cam: 3,  links: ['hallW', 'hallE'], map: { x: 1004, y: 282, w: 114, h: 44 } },
  innerN: { ...inner, name: 'Inner north', short: 'North', cam: 4,  links: ['hallW', 'hallE'], map: { x: 1006, y: 150, w: 110, h: 96 } },
  innerS: { ...inner, name: 'Inner south', short: 'South', cam: 5,  links: ['hallW', 'hallE'], map: { x: 1006, y: 362, w: 110, h: 96 } },
  W1:     { ...outer, name: 'Class W1', short: 'W1',    cam: 6,  links: ['hallW'], map: { x: 878, y: 130, w: 66, h: 80 } },
  W2:     { ...outer, name: 'Class W2', short: 'W2',    cam: 7,  links: ['hallW'], map: { x: 878, y: 264, w: 66, h: 80 } },
  W3:     { ...outer, name: 'Class W3', short: 'W3',    cam: 8,  links: ['hallW'], map: { x: 878, y: 398, w: 66, h: 80 } },
  E1:     { ...outer, name: 'Class E1', short: 'E1',    cam: 9,  links: ['hallE'], map: { x: 1178, y: 130, w: 66, h: 80 } },
  E2:     { ...outer, name: 'Class E2', short: 'E2',    cam: 10, links: ['hallE'], map: { x: 1178, y: 264, w: 66, h: 80 } },
  E3:     { ...outer, name: 'Class E3', short: 'E3',    cam: 11, links: ['hallE'], map: { x: 1178, y: 398, w: 66, h: 80 } },
  cafeteria: { name: 'Cafeteria', cam: null, kind: 'offmap', noPlayer: true, links: ['hallW'], map: { x: 940, y: 512, w: 70, h: 30 } },
  library:   { name: 'Library',   cam: null, kind: 'offmap', noPlayer: true, links: ['hallE'], map: { x: 1112, y: 512, w: 70, h: 30 } },
};

export const PLAYER_START = 'innerN';

// Seekers. The engine only knows the id (S, N, Y, M, later X).
// name: shown on the game-over screen. color: placeholder color. start: start room.
// behavior: module in js/ai/behaviors/. moveInterval: seconds between move rolls.
// hallFactor: move interval multiplier in halls. roomTime: seconds spent searching a target room.
// checksClosets / closetTime: whether and how long it checks a closet. S never does; N, Y and M do, when suspicious.
// closetBias (optional): added to the % chance of opening a closet (TUNING.suspicion).
// breakRoom / breakChance / breakStay: sometimes leaves for breakRoom for breakStay [min, max] s; chance per pick.
// breakWith / breakJoinChance: may come along when slot breakWith goes on a break. No breakRoom: never leaves.
// Only seekers with a breakRoom can be sent away by TUNING.tension.
// closetApproach (optional): seconds from entering to opening the closet; default TUNING.closetApproach.
// sprites: shown on cameras, picked by what the seeker is doing (any missing one falls back to `moving`):
//   moving      - walking between rooms, and the first half of a stay
//   staying     - from halfway through a stay
//   leaving     - the last leavingTime seconds of a stay (default 2); the seeker leaves right after
//   leavingRare - replaces `leaving` with chance leavingRareChance (rolled once per stay)
//   found       - the jumpscare, shown when this seeker finds you (keeps its shape, fills the screen height)
// images.closet: seen through the slats during a closet check.
// images.jumpscare: optional full-screen 1280x720 jumpscare; overrides sprites.found.
export const SLOTS = {
  S: {
    name: 'Sayori',
    color: '#7fb3ff',
    start: 'cafeteria',
    behavior: 'patrol',
    moveInterval: 2.5,
    hallFactor: 1,
    roomTime: 7,                   // long enough to show all three stages: 3.5 s, 1.5 s, 2 s
    leavingTime: 2,
    checksClosets: false,
    closetTime: 3,                 // unused while checksClosets is false
    breakRoom: 'cafeteria',
    breakChance: 0.15,             // per visit to a hall
    breakStay: [40, 80],           // seconds, min and max
    sprites: {
      moving: './assets/img/Sneutral.webp',
      staying: './assets/img/Ssad.webp',
      leaving: './assets/img/Sdistress.webp',
      leavingRare: './assets/img/Sspecial.webp',
      found: './assets/img/Shappy.webp',
    },
    leavingRareChance: 0.1,
    images: { closet: null, jumpscare: null },
    sounds: { jumpscare: null },
  },
  N: {
    name: 'Natsuki',
    color: '#ff9ec4',
    start: 'cafeteria',
    behavior: 'classes',           // sweeps classrooms, passing through halls
    moveInterval: 2.5,
    hallFactor: 1,
    roomTime: 7,
    leavingTime: 2,
    checksClosets: true,
    closetTime: 3,                 // opens the closet 1.5 s after entering, keeps it open 3 s
    breakRoom: 'library',          // goes alone, or along with Y
    breakChance: 0.04,             // per room picked
    breakStay: [30, 50],
    breakWith: 'Y',
    breakJoinChance: 0.5,
    sprites: {
      moving: './assets/img/Nneutral.webp',
      staying: './assets/img/Nsad.webp',
      leaving: './assets/img/Ndistress.webp',
      leavingRare: './assets/img/Nspecial.webp',
      found: './assets/img/Nhappy.webp',
    },
    leavingRareChance: 0.1,
    images: { closet: null, jumpscare: null },
    sounds: { jumpscare: null },
  },
  Y: {
    name: 'Yuri',
    color: '#b18cff',
    start: 'cafeteria',
    behavior: 'classes',           // same route as N, but lingers
    moveInterval: 3,
    hallFactor: 1,
    roomTime: 12,                  // long stays: blocks a room for a while
    leavingTime: 2,
    checksClosets: true,
    closetTime: 7,                 // opens the closet 1.5 s after entering, keeps it open 7 s
    breakRoom: 'library',
    breakChance: 0.08,             // per room picked
    breakStay: [35, 60],
    sprites: {
      moving: './assets/img/Yneutral.webp',
      staying: './assets/img/Ysad.webp',
      leaving: './assets/img/Ydistress.webp',
      leavingRare: './assets/img/Yspecial.webp',
      found: './assets/img/Yhappy.webp',
    },
    leavingRareChance: 0.1,
    images: { closet: null, jumpscare: null },
    sounds: { jumpscare: null },
  },
  M: {
    name: 'Monika',
    color: '#7fdc9c',
    start: 'cafeteria',
    behavior: 'classes',           // heads for the next classroom closet
    moveInterval: 1.5,             // quick between classrooms
    hallFactor: 1,                 // M never takes a break, so a slow walk would block the halls all night
    roomTime: 20,                  // long searches: blocks a classroom instead
    leavingTime: 2,
    checksClosets: true,
    closetApproach: 0.5,           // overrides TUNING.closetApproach: straight to the closet
    closetTime: 2,
    closetBias: 10,                // more likely to open closets; no breakRoom, so M never leaves
    sprites: {
      moving: './assets/img/Mneutral.webp',
      staying: './assets/img/Msad.webp',
      leaving: './assets/img/Mdistress.webp',
      leavingRare: './assets/img/Mspecial.webp',
      found: './assets/img/Mhappy.webp',
    },
    leavingRareChance: 0.1,
    images: { closet: null, jumpscare: null },
    sounds: { jumpscare: null },
  },
};

// aggression: 0-20 per slot (0 = never moves). startDelay: seconds before a slot starts moving.
// hourSeconds (optional): length of one in-game hour for this night; default TUNING.hourSeconds.
// pages: missing pages hidden in classrooms; you need all of them at 6 AM to win. They appear one by one,
// spread over the night: 2 pages at 12 and 2 AM, 3 pages at 12, 1 and 3 AM.
// slots (optional): slot fields changed for this night only, e.g. { S: { breakStay: [15, 30] } }.
// intro: {S}, {N}, {Y}, {M} are replaced by the character's name (players can rename them in Options).
export const NIGHTS = [
  {
    aggression: { S: 6 },
    hourSeconds: 40,               // 4 min first night
    startDelay: { S: 10 },
    pages: 2,
    slots: { S: { breakStay: [15, 30] } },   // S is alone: long breaks would leave the school empty
    intro: 'Find the 2 missing pages and stay hidden until 6 AM. The second one appears at 2 AM.\nThe cameras show where things are. Don\'t stay in one room too long, and hide in a closet when someone comes close.',
  },
  {
    aggression: { S: 7, N: 5 },
    startDelay: { S: 10, N: 30 },
    pages: 2,
    intro: '{N} is joining the search.\n{N} checks every classroom, and opens the closet when something seems off: noise, a closet door, a laptop glowing nearby.',
  },
  {
    aggression: { S: 8, N: 7, Y: 5 },
    startDelay: { S: 10, N: 30, Y: 50 },
    pages: 3,
    intro: '{Y} is joining the search.\n{Y} checks classrooms and closets like {N}, but stays much longer. Plan around the rooms {Y} is in.',
  },
  {
    aggression: { S: 8, N: 6, Y: 5, M: 4 },
    startDelay: { S: 10, N: 30, Y: 50, M: 70 },
    pages: 3,
    // Four seekers at once leave no way through the halls, so the others take turns.
    slots: {
      S: { breakChance: 0.35, breakStay: [50, 80] },
      N: { breakChance: 0.25, breakStay: [50, 80] },
      Y: { breakChance: 0.3, breakStay: [50, 80] },
    },
    intro: '{M} is joining the search.\n{M} checks closets more often, searches each classroom for a long time, and never takes a break.\nThe others rest longer tonight. Move while they are gone.',
  },
  {
    aggression: { S: 9, N: 8, Y: 7, M: 6 },
    startDelay: { S: 5, N: 20, Y: 35, M: 50 },
    pages: 3,
    intro: 'They know you\'re here.\nEveryone moves faster and rests less tonight.',
  },
];

// Testing aids. Set nightSelect to false before publishing.
export const TESTING = {
  nightSelect: true,               // title screen: buttons to start any night directly
};
