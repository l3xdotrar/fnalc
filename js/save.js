// Progress in localStorage. Private browsing may block storage: then progress lasts one session.
const KEY = 'fnalc.save';

export function load() {
  try { return { night: 1, ...JSON.parse(localStorage.getItem(KEY)) }; }
  catch { return { night: 1 }; }
}

export function store(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage blocked */ }
}
