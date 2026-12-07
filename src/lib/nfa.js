// A minimal Thompson NFA. AO3's VALUE_REGEX backtracks exponentially on some
// inputs (Ruby stops it with a timeout, browsers cannot). Simulating all states
// at once accepts exactly the same strings in linear time, with no backtracking.

export const ch = (test) => ({ type: "char", test });
export const lit = (text) => seq(...[...text].map((c) => ch((x) => x === c)));
export const set = (regex) => ch((c) => regex.test(c));
export const seq = (...items) => ({ type: "seq", items });
export const alt = (...items) => ({ type: "alt", items });
export const star = (item) => ({ type: "star", item });
export const plus = (item) => seq(item, star(item));
export const opt = (item) => alt(item, seq());
export const repeat = (item, min, max) =>
  seq(...Array(min).fill(item), ...Array(max - min).fill(opt(item)));

export function compile(pattern) {
  const states = [];
  const add = (state) => states.push(state) - 1;

  // Builds the fragment backwards: returns its entry state, which leads to `next`.
  function build(node, next) {
    switch (node.type) {
      case "char":
        return add({ test: node.test, next });
      case "seq":
        return node.items.reduceRight((after, item) => build(item, after), next);
      case "alt":
        return add({ eps: node.items.map((item) => build(item, next)) });
      case "star": {
        const loop = add({ eps: [next] });
        states[loop].eps.push(build(node.item, loop));
        return loop;
      }
    }
  }

  const accept = add({ eps: [] });
  const start = build(pattern, accept);
  const seen = new Int32Array(states.length);
  let generation = 0;
  let accepted = false;

  function visit(id, list) {
    const stack = [id];
    while (stack.length) {
      const current = stack.pop();
      if (seen[current] === generation) continue;
      seen[current] = generation;
      if (current === accept) accepted = true;
      const state = states[current];
      if (state.test) list.push(current);
      else stack.push(...state.eps);
    }
  }

  /**
   * Runs the automaton. With `lines`, it behaves like /^pattern$/ in Ruby (a
   * match may start at any line start and end at any line end); otherwise like
   * /\Apattern\z/.
   */
  return function test(text, { lines = false } = {}) {
    let active = [];
    generation++;
    accepted = false;
    visit(start, active);
    for (let i = 0; ; i++) {
      if (accepted && (i === text.length || (lines && text[i] === "\n"))) return true;
      if (i === text.length) return false;
      const c = text[i];
      const following = [];
      generation++;
      accepted = false;
      for (const id of active) {
        if (states[id].test(c)) visit(states[id].next, following);
      }
      if (lines && c === "\n") visit(start, following);
      active = following;
      if (!active.length && !accepted && !lines) return false;
    }
  };
}
