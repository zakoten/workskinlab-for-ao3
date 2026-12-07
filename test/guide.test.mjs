// Every rule the guide states, and every fix the app suggests, checked against
// the validator.
import test from "node:test";
import assert from "node:assert/strict";
import { NOT_ALLOWED } from "../src/app/guide.js";
import { ALTERNATIVES, explain } from "../src/lib/analysis.js";
import { sanitizeField, validateWorkSkin } from "../src/lib/html-cleaner.js";
import { data } from "../src/lib/ruby.js";

const rule = (declaration) => `.sample { ${declaration}; }`;
const passes = (declaration) => assert.deepEqual(validateWorkSkin(rule(declaration)).errors, [], declaration);
const fails = (css) => assert.notDeepEqual(validateWorkSkin(css).errors, [], css);
const rejects = (declaration) => fails(rule(declaration));

test("every suggested alternative is accepted", () => {
  for (const [property, { example }] of Object.entries(ALTERNATIVES)) {
    rejects(`${property}: 1em`);
    passes(example);
  }
  for (const [, , , example] of NOT_ALLOWED) if (example) passes(example);
  for (const key of ["work_skin_banned_value_for_property", "font_face"]) passes(explain({ key, params: {} }).example);
});

test("everything listed as banned is banned", () => {
  for (const declaration of ["animation: spin 1s", "width: calc(100% - 1em)", "width: min(1em, 2em)",
    "width: max(1em, 2em)", "width: clamp(1em, 2em, 3em)", "color: var(--a)", "--a: red", "position: fixed",
    "gap: 1em", "row-gap: 1em", "grid-template-columns: repeat(3, 1fr)", "grid-template-columns: minmax(1em, 1fr)",
    'content: ">"', 'content: "<"']) {
    rejects(declaration);
  }
  fails("@keyframes spin { from { color: red } to { color: blue } }");
  fails('@font-face { font-family: "X"; src: url(http://example.com/x.png); }');
  const media = validateWorkSkin("@media (max-width: 600px) { .sample { color: red; } }");
  assert.deepEqual(media.errors, []);
  assert.doesNotMatch(media.css, /@media/);
  assert.match(media.css, /#workskin \.sample/);
  assert.doesNotMatch(sanitizeField("content", '<p style="color:red" id="a">x</p>').html, /style|id=/);
});

test("how AO3 processes a skin", () => {
  const { css, errors } = validateWorkSkin(
    "/* note */ .a { COLOR: red; color: blue; margin: 1em !important; margin: 2em } #workskin .b { color: red }",
  );
  assert.deepEqual(errors, []);
  assert.doesNotMatch(css, /note|COLOR|2em|#workskin #workskin/);
  assert.match(css, /color: blue/);
  assert.match(css, /margin: 1em !important/);
  assert.doesNotMatch(validateWorkSkin('@import url("http://example.com/x.css");\n.a { color: red }').css, /@import|example.com/);
  assert.equal(validateWorkSkin(`.a { color: red }\n`.repeat(30000)).errors[0].key, "too_long");
});

test("property names: listed, containing a word, or vendor-prefixed", () => {
  for (const declaration of ["grid-template-columns: 1fr 1fr", "column-gap: 1em", "text-shadow: 1px 1px red",
    "border-radius: 1em", "-webkit-transition: opacity 1s", "color: red !important"]) {
    passes(declaration);
  }
  rejects("gap: 1em");
  rejects("grid-area: a");
});

test("values", () => {
  for (const unit of ["px", "em", "ex", "%", "pt", "pc", "cm", "mm", "in", "fr"]) passes(`width: 2${unit}`);
  for (const declaration of ["color: #fff", "color: rgba(0, 0, 0, 0.5)", "color: hsl(10, 5%, 5%)",
    "transform: scale(2) rotate(5deg)", "filter: drop-shadow(1px 1px 1px red)",
    "background: linear-gradient(to right, red, blue)", 'font-family: "Times New Roman", serif', 'content: "x"',
    "content: none", "content: url(http://example.com/x.png)"]) {
    passes(declaration);
  }
  rejects('font: 12px "Georgia"');
  rejects('color: "red"');
  rejects('content: "a" "b"');
  for (const property of data.css.urlProperties) passes(`${property}: url(http://example.com/x.png)`);
  rejects("cursor: url(http://example.com/x.png)");
  for (const extension of data.css.externalUrlExtensions) passes(`background-image: url(http://example.com/x.${extension})`);
  for (const url of ["http://example.com/x.webp", "http://example.dev/x.png", "http://example.app/x.png", "http://example.xyz/x.png", "http://example.com"]) {
    rejects(`background-image: url(${url})`);
  }
});

test("HTML rules", () => {
  assert.match(sanitizeField("notes", '<p class="ab">x</p>').html, /class="ab"/);
  assert.doesNotMatch(sanitizeField("summary", '<p class="ab">x</p>').html, /class/);
  assert.doesNotMatch(sanitizeField("content", '<p class="a 1a _a">x</p>').html, /class="[^"]/);
  const frame = '<iframe src="https://youtube.com/embed/1"></iframe>';
  assert.match(sanitizeField("content", frame).html, /iframe/);
  assert.equal(sanitizeField("notes", frame).html, "");
  assert.equal(sanitizeField("content", "a\nb\n\nc").html, "<p>a<br>\nb</p>\n<p>c</p>");
});
