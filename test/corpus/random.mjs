// A seeded generator, so the "random" cases are the same on every run.
export function random(seed) {
  let state = seed;
  const next = (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * n);
  };
  return {
    next,
    pick: (list) => list[next(list.length)],
    join: (list, length) => Array.from({ length }, () => list[next(list.length)]).join(""),
  };
}
