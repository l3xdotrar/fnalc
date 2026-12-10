// Progress and options in localStorage. Private browsing may block storage: then they last one session.
import { SLOTS } from './content.js';

const KEY = 'fnalc.save';
const NAME_MAX = 20;

export function load() {
  try { return { night: 1, names: {}, ...JSON.parse(localStorage.getItem(KEY)) }; }
  catch { return { night: 1, names: {} }; }
}

export function store(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage blocked */ }
}

// Custom character names, kept in memory so drawing code can read them every frame.
let names = load().names || {};

// The name shown for slot `id`: the player's custom name, or the default from content.js.
export function slotName(id) {
  return names[id]?.trim() || SLOTS[id]?.name || id;
}

// Replaces {S}, {N}, {Y}, {M} (any slot id) in a text with the shown names.
export function fillNames(str) {
  return String(str).replace(/\{([A-Z])\}/g, (m, id) => (SLOTS[id] ? slotName(id) : m));
}

// Sets a custom name; an empty name goes back to the default.
export function setName(id, name) {
  names = { ...names, [id]: String(name).slice(0, NAME_MAX) };
  if (!names[id].trim()) delete names[id];
  store({ ...load(), names });
}

export function resetNames() {
  names = {};
  store({ ...load(), names });
}

export { NAME_MAX };
