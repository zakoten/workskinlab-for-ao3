// Expectations taken from otwarchive's spec/lib/html_cleaner_spec.rb.
import test from "node:test";
import assert from "node:assert/strict";
import { parse, serialize } from "../src/lib/dom.js";
import { fixBadCharacters, sanitizeField } from "../src/lib/html-cleaner.js";
import { addParagraphs } from "../src/lib/paragraphs.js";

const clean = (value, field = "content") => sanitizeField(field, value).html;
const find = (node, name) => node.children.flatMap((c) => [...(c.name === name ? [c] : []), ...find(c, name)]);
const count = (html, name) => find(parse(html), name).length;

test("embeds from allowed sources are kept in content only", () => {
  const hosts = ["youtube.com", "youtube-nocookie.com", "vimeo.com", "player.vimeo.com", "vidders.net",
    "criticalcommons.org", "podfic.com", "archive.org", "open.spotify.com", "spotify.com", "w.soundcloud.com",
    "soundcloud.com", "viddertube.com", "bilibili.com", "player.bilibili.com", "4shared.com/web/embed",
    "audio.com/embed/audio"];
  for (const host of hosts) {
    const frame = `<iframe width="560" height="315" src="//${host}/embed/123" frameborder="0"></iframe>`;
    assert.ok(clean(frame).includes(frame), host);
    for (const field of ["summary", "notes", "endnotes"]) assert.equal(clean(frame, field), "", `${field} ${host}`);
  }
  assert.equal(clean('<embed src="http://www.evil.org"></embed>'), "");
  assert.equal(clean('<iframe src="http://archive.org/embed/../123/wrong/456.html"></iframe>'), "");
});

test("script, style and foreign content disappear with their contents", () => {
  for (const value of ["<SCRIPT SRC=http://ha.ckers.org/xss.js></SCRIPT>", "<math>hello! <script>a()</script></math>",
    "<svg>hello!</svg>", "<xmp>hello!</xmp>", "<!--#exec cmd=\"x\"-->"]) {
    assert.equal(clean(value), "", value);
  }
  assert.doesNotMatch(clean("<IMG SRC=\"jav&#x09;ascript:alert('XSS');\">"), /javascript|xss/i);
  assert.doesNotMatch(clean("<BODY ONLOAD=alert('XSS')>"), /onload|xss/i);
});

test("links get rel=nofollow and relative images become absolute", () => {
  assert.equal(clean("<a href='foo' rel='help'>Foo</a>"), '<p><a href="foo" rel="nofollow">Foo</a></p>');
  assert.equal(clean('<img src="relative">'), '<p><img src="https://archiveofourown.org/relative"></p>');
  assert.equal(clean('<img src="http://random.com/image.png">'), '<p><img src="http://random.com/image.png"></p>');
});

test("classes: kept where CSS is allowed, filtered by name, removed from summaries", () => {
  assert.match(clean('<p class="magic 8ball -dash foo@bar rainbow">x</p>'), /class="magic rainbow"/);
  assert.doesNotMatch(clean('<p class="f-5">x</p>', "summary"), /class/);
});

test("details open attribute is normalised and global attributes survive", () => {
  assert.match(clean('<details open="false"><summary>s</summary></details>'), /<details open="open">/);
  const html = '<p align="left" dir="ltr" lang="en" title="text title">some text</p>';
  assert.ok(clean(html).includes(html));
});

test("bad characters are fixed before parsing", () => {
  assert.equal(fixBadCharacters("normal <3 text"), "normal &lt;3 text");
  assert.equal(fixBadCharacters("normal\r\ntext"), "normal\ntext");
  assert.equal(fixBadCharacters("A____spacer____A"), "AA");
});

test("blank lines become paragraphs and single breaks become <br>", () => {
  assert.equal(count(addParagraphs("some\n\ntext"), "p"), 2);
  assert.equal(count(addParagraphs("some\n\n\ntext"), "p"), 3);
  assert.equal(count(addParagraphs("some<br><br>text"), "p"), 2);
  assert.match(addParagraphs("some\ntext"), /some<br>\n?text/);
  assert.equal(count(addParagraphs("<em>quack</em> quack"), "p"), 1);
  assert.equal(count(addParagraphs("A<p>B</p><p>C</p>"), "p"), 3);
});

test("blocks keep their own line breaks", () => {
  for (const tag of ["p", "pre", "h1", "h6", "address"]) {
    const [node] = find(parse(addParagraphs(`<${tag}>A\nB\n\nC</${tag}>`)), tag);
    assert.equal(serialize(node.children), "A\nB\n\nC", tag);
  }
  for (const tag of ["ul", "ol", "dl", "table", "figure"]) {
    const html = addParagraphs(`<${tag}>\n\n</${tag}>`);
    assert.equal(count(html, "br"), 0, tag);
    assert.equal(count(html, "p"), 0, tag);
  }
});

test("inline formatting is carried across a paragraph break", () => {
  const html = addParagraphs('<span class="foo">some\n\ntext</span>');
  assert.equal(count(html, "p"), 2);
  assert.equal(find(parse(html), "span").filter((n) => n.attrs.get("class") === "foo").length, 2);
});
