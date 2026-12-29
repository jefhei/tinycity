/** Deterministic PRNG helpers for procedural city generation. */

/** Classic 32-bit mulberry32 generator. Returns floats in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Small convenience wrapper around mulberry32. Every helper consumes the same
 * deterministic stream, so call order is part of the generator contract.
 */
export function createRng(seed) {
  const next = mulberry32(seed >>> 0);
  return {
    next,
    range(min, max) {
      return min + (max - min) * next();
    },
    int(min, max) {
      return Math.floor(min + (max - min + 1) * next());
    },
    pick(values) {
      return values[Math.floor(next() * values.length)];
    },
    chance(probability) {
      return next() < probability;
    },
    shuffle(values) {
      const copy = [...values];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}
