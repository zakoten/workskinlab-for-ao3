// Parts of otwarchive are ported by hand. When the extraction script picks up a
// change in one of those Ruby files, this fails until someone has reviewed the
// JavaScript and copied the new hash into ported-sources.json.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const data = JSON.parse(read("../src/data/ao3-data.json"));

test("hand-ported Ruby files are the reviewed versions", () => {
  assert.deepEqual(data.portedSources, JSON.parse(read("./ported-sources.json")));
});

test("the Ruby oracle uses the gem versions AO3 locks", () => {
  const gemfile = read("./ruby-oracle/Gemfile");
  for (const [gem, version] of Object.entries(data.gems)) {
    assert.ok(gemfile.includes(`gem "${gem}", "${version}"`), `${gem} ${version}`);
  }
});
