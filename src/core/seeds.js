/** Canonical review seeds and the 1..100 validity sweep (PRD §7.4). */
export const CANONICAL_SEEDS = Object.freeze([42, 1337, 2026, 9001]);

export const SWEEP = Object.freeze(
  Array.from({ length: 100 }, (_, index) => index + 1),
);
