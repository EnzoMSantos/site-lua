// localStorage with an in-memory fallback (private browsing, blocked storage, full quota).
const KEY = 'moonlight';
const defaults = {
  quality: 'auto', motion: 'auto', hemisphere: 'auto', place: null,
  sound: 0, volume: 65,
  visited: [], opened: [], moments: [], found: [], hiddenLetter: false,
};
let state = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && typeof saved === 'object') {
    for (const k of Object.keys(defaults)) if (k in saved && Array.isArray(saved[k]) === Array.isArray(defaults[k])) state[k] = saved[k];
  }
} catch { /* start fresh */ }

const listeners = new Set();
export const get = (key) => state[key];
export function set(key, value) {
  state[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* keep in memory only */ }
  listeners.forEach((fn) => fn(key, value));
}
/** Adds a value to a stored set. Returns true when it was not there before. */
export function mark(key, value) {
  if (state[key].includes(value)) return false;
  set(key, [...state[key], value]);
  return true;
}
export const onChange = (fn) => listeners.add(fn);
