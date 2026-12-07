import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { cleanCssCode } from "../src/lib/css-cleaner.js";

const snapshot = JSON.parse(readFileSync(new URL("./snapshots/oracle-css.json", import.meta.url)));

// The parameters Ruby passes to errors.add for each key.
const PARAMS = {
  banned_property: ["property"],
  banned_value_for_property: ["property", "selectors", "value"],
  invalid_custom_property_name: ["property", "selectors"],
  no_rules_for_selectors: ["selectors"],
  no_valid_css_for_selectors: ["selectors"],
  work_skin_banned_value_for_property: ["property", "selectors", "value"],
};
const comparable = ({ key, params }) => [key, Object.fromEntries((PARAMS[key] ?? []).map((n) => [n, String(params[n])]))];

test(`CSS port matches the Ruby code on ${snapshot.length} inputs`, () => {
  const differences = [];
  const slow = [];
  for (const { input, css, errors, crash, timedOut } of snapshot) {
    if (crash) continue;
    const ours = cleanCssCode(input);
    const js = { css: ours.css, errors: ours.errors.map(comparable) };
    if (isDeepStrictEqual(js, { css, errors })) continue;
    // Known difference: where Ruby runs out of time it rejects the value, and
    // this port, which has no time limit, may accept it. Never the reverse.
    if (timedOut && errors.length > 0 && js.errors.length === 0) {
      slow.push(input);
      continue;
    }
    differences.push({ input, ruby: { css, errors }, js });
  }
  const sample = differences
    .sort((a, b) => a.input.length - b.input.length)
    .slice(0, 8);
  assert.equal(differences.length, 0, `${differences.length} differences:\n${JSON.stringify(sample)}`);
});
