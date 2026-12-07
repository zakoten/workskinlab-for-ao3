// Values that make a backtracking regex engine run for minutes or years. The
// browser must stay responsive whatever is pasted in.
import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkSkin } from "../src/lib/html-cleaner.js";

const repeat = (word, times) => Array(times).fill(word).join(" ");
const cases = {
  "numbers then !": `.a { margin: ${Array.from({ length: 30 }, (_, i) => i + 1).join(" ")} ! }`,
  "1 repeated": `.a { margin: ${repeat("1", 200)} ! }`,
  "words repeated": `.a { color: ${repeat("red", 200)} ! }`,
  "mixed units": `.a { margin: ${repeat("1.5em -2px 3%", 60)} ! }`,
  "functions": `.a { transform: ${repeat("scale(1)", 150)} ! }`,
  "unclosed brackets": `.a { background: ${"linear-gradient(".repeat(200)} }`,
  "long digits": `.a { width: ${"1".repeat(3000)}! }`,
};

for (const [name, css] of Object.entries(cases)) {
  test(`validates quickly: ${name}`, () => {
    const start = performance.now();
    validateWorkSkin(css);
    const elapsed = performance.now() - start;
    // A few milliseconds locally; the margin is for slow CI machines.
    assert.ok(elapsed < 250, `${elapsed.toFixed(0)} ms`);
  });
}
