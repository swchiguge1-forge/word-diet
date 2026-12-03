// A small seeded random source (mulberry32), so a ?seed=N game always deals the same
// five opening words and the ?shot= scenes always stage the same frames.

/** A function that returns the next pseudo-random number in [0, 1). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer from 0 up to (not including) `count`. */
export function randomInt(random, count) {
  return Math.floor(random() * count);
}

/** A shuffled copy of `items`, drawn with `random`. */
export function shuffled(random, items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(random, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
