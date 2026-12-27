/**
 * Deterministic Mulberry32 PRNG.
 * All simulation randomness MUST flow through this generator so any seed
 * reproduces the exact same trajectory bit-for-bit.
 */
export function nextRand(state: { rngState: number }): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const out = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  state.rngState = state.rngState >>> 0;
  return out;
}

export function randRange(state: { rngState: number }, min: number, max: number): number {
  return min + nextRand(state) * (max - min);
}

export function randNormal(state: { rngState: number }, mean = 0, std = 1): number {
  // Box-Muller transform clamped away from 0
  const u1 = Math.max(1e-7, nextRand(state));
  const u2 = nextRand(state);
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * std;
}

export function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val) || !Number.isFinite(val)) return min;
  return val < min ? min : val > max ? max : val;
}

export function round(val: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

export function pickOne<T>(state: { rngState: number }, items: readonly T[]): T {
  const idx = Math.floor(nextRand(state) * items.length);
  return items[Math.min(idx, items.length - 1)];
}
