import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { sanitizeField } from "../src/lib/html-cleaner.js";

// Written by test/ruby-oracle/oracle.rb, which needs a native Ruby.
const path = new URL("./snapshots/oracle-html.json", import.meta.url);
const skip = !existsSync(path) && "no HTML snapshot yet: run test/ruby-oracle/oracle.rb (CI does)";

test("HTML port matches the Ruby code", { skip }, () => {
  const differences = [];
  for (const { field, value, html, crash } of JSON.parse(readFileSync(path))) {
    if (crash) continue;
    const js = sanitizeField(field, value).html;
    if (js !== html) differences.push({ field, value, ruby: html, js });
  }
  const sample = differences.sort((a, b) => a.value.length - b.value.length).slice(0, 8);
  assert.equal(differences.length, 0, `${differences.length} differences:\n${JSON.stringify(sample, null, 1)}`);
});
