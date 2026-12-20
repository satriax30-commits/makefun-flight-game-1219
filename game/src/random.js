// Seeded randomness for Lanternwing Post. Every random choice in the game
// comes from one of these generators, seeded from the URL (?seed=) or from
// MAKEFUN_TRIAL_SEED in screenshot runs, so the same seed always builds the
// same islands, the same weather and the same sortie. No Math.random, no
// wall-clock time anywhere in the simulation.

/** Mulberry32: a small fast seeded PRNG with a clean period for game use. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Read the seed from the page URL (?seed=7) or fall back to 1. */
export function seedFromUrl(search) {
  const params = new URLSearchParams(search || '');
  const raw = params.get('seed');
  const n = raw === null ? 1 : Number.parseInt(raw, 10);
  return Number.isFinite(n) ? (n >>> 0) || 1 : 1;
}

/** A value-noise helper: smooth pseudo-random hills from a seeded source. */
export function makeNoise(rand) {
  const table = new Float64Array(512);
  for (let i = 0; i < 512; i += 1) table[i] = rand();
  const at = (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[i & 511];
    const b = table[(i + 1) & 511];
    const s = f * f * (3 - 2 * f);
    return a + (b - a) * s;
  };
  // Two octaves: broad island shapes plus small bumps.
  return (x) => at(x) * 0.72 + at(x * 3.7) * 0.28;
}
