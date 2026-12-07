// HTML field inputs compared between the Ruby code and the JavaScript port.
import { readFileSync } from "node:fs";
import { random } from "./random.mjs";

const { html } = JSON.parse(readFileSync(new URL("../../src/data/ao3-data.json", import.meta.url)));

const content = [
  "", "  ", "plain", "one\ntwo", "one\r\ntwo", "one\n\ntwo", "one\n\n\ntwo", "one\n\n\n\n\ntwo", "one<br>two",
  "one<br><br>two", "one<br><br><br>two", "one<br>\n<br>two", "<p>a\nb</p>", "<p>a</p>\n\n<p>b</p>", "<div>a\n\nb</div>",
  "<div>\n  <p>a</p>\n</div>", "<em>a\n\nb</em>", "<em><strong>a<br><br>b</strong></em>", '<span class="x1">a\n\nb</span>',
  "<ul>\n<li>one</li>\n<li>two\n\nthree</li>\n</ul>", "<blockquote>q\n\nr</blockquote>", "a<hr>b", "<h1>t</h1>\ntext",
  "<pre>\n\n  a\n  b</pre>", "<table>\n<tr><td>a</td></tr>\n</table>", "<a href='x'>a\nb</a>", "<p><div>x</div></p>",
  "<i><p>x</p></i>", "<p><hr></p>", "<details open><summary>s</summary>text\n\nmore</details>", "<details>x</details>",
  "<script>alert(1)</script>after", "<style>.a{}</style>after", "a<noscript>b</noscript>c", "<svg><path/></svg>x",
  "<math><mi>x</mi></math>", "<iframe></iframe>", "<form><input value=x>label\ntext</form>", "<button>b</button> c",
  "<select><option>a</option></select>", "<textarea>t\n\nu</textarea>", "<article>a</article><section>b</section>",
  "a<font color=red>b</font>c", "<center>c</center>", "<marquee>m</marquee>", "<!-- comment -->a", "<![CDATA[x]]>a",
  "<!DOCTYPE html>a", "<html><body><p>a</p></body></html>", "<p>unclosed", "unopened</p>", "<b><i>x</b></i>",
  "<<p>>", "a < b > c & d", "I <3 you", "x____spacer____y", "&nbsp;&amp;&lt;&gt;&copy;&unknown;", "a \n b",
  "a\u0001b\u007fc", "</myroot>after", '<p style="color:red" id="x" onclick="y()" data-x="1" role="x">a</p>',
  '<p align="center" dir="rtl" lang="ar" title="t">a</p>', '<p class="a">a</p>', '<p class="ab">a</p>',
  '<p class="ok-1 _no 1no -no also_ok é no!">a</p>', '<p class="">a</p>', '<p class="   ">a</p>',
  '<a href="http://a.com/x y">l</a>', '<a href="javascript:alert(1)">l</a>', '<a href="  https://a.com  ">l</a>',
  '<a href="/works/1">l</a>', '<a href="#note">l</a>', '<a href="ftp://a.com">l</a>', '<a href="mailto:a@b.com">l</a>',
  '<a href="tel:1">l</a>', '<a href="data:text/html,x">l</a>',
  '<a href="HTTP://a.com" name="a b" rel="me" target="_blank">l</a>', '<a href=\'a"b\'>l</a>',
  '<blockquote cite="javascript:x">q</blockquote>', '<q cite="/x">q</q>',
  '<img src="http://a.com/x.png" alt="x" width="10" height="10" border="0" align="left" class="pic" loading="lazy">',
  '<img src="/images/x.png">', '<img src="x.png">', '<img src="../x.png">', '<img src="//a.com/x.png">',
  '<img src="HTTPS://a.com/x.png">', '<img src="data:image/png;base64,AA">', '<img src="a b.png">', '<img src="é.png">',
  '<img src="http://a.com/é.png">', '<img src="">', "<img>", '<img src="javascript:x">',
  ...["4shared.com/web/embed", "audio.com/embed/audio/", "archive.org/embed/", "player.bilibili.com/",
    "criticalcommons.org/", "podfic.com/", "w.soundcloud.com/", "open.spotify.com/", "vidders.net/", "viddertube.com/",
    "player.vimeo.com/", "youtube-nocookie.com/", "youtube.com/"].map((source) =>
    `<iframe src="http://www.${source}1" width="1" height="2" allow="autoplay; fullscreen" sandbox="x" class="vv 1x">in</iframe>`),
  ...["http://archive.org/embed/../123/wrong/456.html", "//youtube.com/./embed/1", "//youtube%2Ecom/embed/1",
    "//x/../youtube.com/1", "./youtube.com/1", " //youtube.com/1 ", "//YouTube.com/1", "//youtube.com/a/.."].map(
    (src) => `<iframe src="${src}"></iframe>`),
  '<iframe src="https://youtube.com/embed/1" allow="autoplay"></iframe>', '<iframe src="//player.vimeo.com/video/1"></iframe>',
  '<iframe src="https://evil.com/youtube.com/"></iframe>', '<iframe src="https://www.youtube.com.evil.com/x"></iframe>',
  '<embed src="http://soundcloud.com/x" flashvars="u=http://x" wmode="opaque" allowscriptaccess="always">',
  '<embed src="http://youtube.com/v/1" flashvars="a=b">', '<embed src="http://evil.com/x">', "<embed>",
  '<object width="1"><param name="movie" value="http://youtube.com/v/1"><embed src="http://youtube.com/v/1"></object>',
  '<audio src="http://a.com/a.mp3" autoplay loop muted class="player" onplay="x"></audio>',
  '<audio><source src="http://a.com/a.mp3" type="audio/mpeg" class="s">Fallback <p class="ff">text</p></audio>',
  '<video src="/v.mp4" poster="javascript:x" width="1" playsinline><track default src="https://a.com/t.vtt" kind="captions" srclang="en" label="E"></video>',
  '<video><source src="data:x"></video>', "<source src='http://a.com/x'>",
  "text <em>x</em>\n<strong>y</strong>\n\nz", "<br/>\n\nstart", "end\n\n<br>", "<p></p><p> </p>",
  "<ol start=3 type=a><li>x</li></ol>",
  '<table border="1" summary="s" width="2" cellpadding="3"><colgroup span=2 width=1><col span=1></colgroup><thead><tr><th scope="row" colspan=2 abbr=a axis=b>h</th></tr></thead></table>',
  "<ruby>漢<rp>(</rp><rt>kan</rt><rp>)</rp></ruby>", "<h6>x</h6><address>a</address><figure><figcaption>c</figcaption></figure>",
  ...html.elements.map((name) => `<${name} class="cls" style="s">x\n\ny</${name}>`),
];

function fuzz() {
  const r = random(777);
  const atoms = ["a", "word", " ", " ", "\n", "\n", "\n\n", "<p>", "</p>", "<br>", "<em>", "</em>", "<div>", "</div>",
    '<span class="aa">', "</span>", "<hr>", "<ul><li>", "</li></ul>", "<blockquote>", "</blockquote>", "<img src=x>",
    "&amp;", "&nbsp;", "<", ">", "<details>", "<summary>", "<pre>", "</pre>", '<a href="x">', "</a>", "<script>",
    "</script>", "<table>", "<td>", "<h2>", "</h2>", "<button>", "<form>", "</form>", "<!--", "-->", "<3"];
  return Array.from({ length: 1200 }, () => r.join(atoms, 2 + r.next(14)));
}

export function htmlCases() {
  return [
    ...[...new Set([...content, ...fuzz()])].map((value) => ({ field: "content", value })),
    ...["notes", "endnotes", "summary"].flatMap((field) => content.map((value) => ({ field, value }))),
    ...["A <b>title</b> & more", "x < y", "&amp;", " "].flatMap((value) => [
      { field: "title", value },
      { field: "css", value },
    ]),
    ...['.a > .b { content: ">" }', ".a{color:red} /* <b> */", '.a::after { content: "<3" }',
      "<style>.a{color:red}</style>", ".a { color: red }\r\n\r\n.b { color: blue }", ".a & .b {}",
      '.a { content: "<em>x</em>" }', "a<b { }", "&nbsp;.a{}"].map((value) => ({ field: "css", value })),
  ];
}
