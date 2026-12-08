// Seeded randomness. Every consumer takes its own named stream, so adding a
// random draw in one part never moves the marks of another.

export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function rng(seed, label = '') {
  let a = (typeof seed === 'number' ? seed >>> 0 : hashString(String(seed))) ^ hashString(label);
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    jitter: (v, amt) => v + (next() * 2 - 1) * amt,
    chance: (p) => next() < p,
    fork: (sub) => rng(a, `${label}/${sub}`),
  };
  return r;
}
