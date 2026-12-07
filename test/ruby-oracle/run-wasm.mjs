// CSS oracle without a Ruby installation: runs otwarchive's css_cleaner.rb and
// the css_parser gem inside ruby.wasm, and writes the CSS snapshot.
//
// Usage: node test/ruby-oracle/run-wasm.mjs <otwarchive dir> <css_parser lib dir>
import { readFileSync, writeFileSync } from "node:fs";
import { DefaultRubyVM } from "@ruby/wasm-wasi/dist/node";
import YAML from "yaml";

const [otw = "vendor/otwarchive", gem = "vendor/css_parser"] = process.argv.slice(2);
const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const local = (name) => read(new URL(name, import.meta.url));
const config = YAML.parse(read(`${otw}/config/config.yml`), { merge: true });
const cases = JSON.parse(local("../corpus/cases.json")).css;

const binary = readFileSync(new URL("../../node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm", import.meta.url));
const { vm } = await DefaultRubyVM(await WebAssembly.compile(binary), { consolePrint: false });

// Requires are dropped: the files are evaluated in dependency order instead.
const library = (path) => read(path).replace(/^\s*require(_relative)? .*$/gm, "");
const load = (code) => vm.eval(code);

load(local("./stubs.rb"));
load(`
  require "js"
  require "strscan"
  require "json"
  require "set"
  require "forwardable"
  require "stringio"
  require "uri"
  module Digest; SHA256 = SHA384 = SHA512 = nil; end
  # AO3 gives up after 1 s (Rails default) and rejects the value; a longer limit
  # here keeps the snapshot independent of how fast this machine is.
  Regexp.timeout = 6.0
`);
for (const file of ["version", "../css_parser", "regexps", "rule_set", "parser"]) {
  load(library(`${gem}/css_parser/${file}.rb`));
}

globalThis.oracleInput = JSON.stringify({
  SUPPORTED_CSS_PROPERTIES: config.SUPPORTED_CSS_PROPERTIES,
  SUPPORTED_CSS_SHORTHAND_PROPERTIES: config.SUPPORTED_CSS_SHORTHAND_PROPERTIES,
  SUPPORTED_CSS_KEYWORDS: config.SUPPORTED_CSS_KEYWORDS,
  SUPPORTED_EXTERNAL_URLS: config.SUPPORTED_EXTERNAL_URLS,
});
load(`
  settings = JSON.parse(JS.global[:oracleInput].to_s)
  ArchiveConfig = Struct.new(*settings.keys.map(&:to_sym)).new(*settings.values)
`);
load(library(`${otw}/lib/css_cleaner.rb`));
load(local("./work_skin_stub.rb"));
load(library(`${otw}/app/models/work_skin.rb`));
load(local("./css_oracle.rb"));

const results = cases.map((input, index) => {
  if (index % 500 === 0) console.log(`case ${index} of ${cases.length}`);
  const started = Date.now();
  globalThis.oracleCase = JSON.stringify([input]);
  const result = load(`clean_work_skin(JSON.parse(JS.global[:oracleCase].to_s)[0]).to_json`).toString();
  const seconds = (Date.now() - started) / 1000;
  if (seconds > 2) console.log(`case ${index} took ${seconds} s`);
  // Reaching the time limit counts as a rejection in Ruby; the test needs to know.
  return { input, ...JSON.parse(result), ...(seconds >= 5.7 && { timedOut: true }) };
});
writeFileSync(new URL("../snapshots/oracle-css.json", import.meta.url), JSON.stringify(results, null, 1) + "\n");
console.log(`Wrote ${results.length} CSS results from the real Ruby code.`);
