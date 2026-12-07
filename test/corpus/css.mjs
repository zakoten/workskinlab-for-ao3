// CSS inputs compared between the Ruby code and the JavaScript port.
import { existsSync, readFileSync } from "node:fs";
import { random } from "./random.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const data = JSON.parse(read("../../src/data/ao3-data.json"));
const rule = (declarations) => `.a { ${declarations} }`;
const values = (property, list) => list.map((value) => rule(`${property}: ${value}`));

const handwritten = [
  // empty and junk
  "", "   \n ", "{}", "a", "a {", "a {}", "a { }", "}", "{ color: red }", "; ; ;", "@", "a { color }", "a { : red }",
  "a { color: }", "a { color: !important }", "a { color:red", "a { color: red } }", "} a { color: red }",
  "a { color: red; { x: y } }", "a { { color: red } }", "a { color: red } b {", ".a,, .b { color: red }",
  ".a, { color: red }", ", { color: red }", ".a\n.b { color: red }", ".a\t>\n.b { color: red }",
  "p:hover::after { content: 'x' }", 'a[title="x"] { color: red }', 'a[title="{"] { color: red }',
  '.a { content: "}" } .b { color: red }', ".a { content: '}' } .b { color: red }", '.a { content: "a;b" }',
  '.a { content: "a:b" }', '.a { content: "{" } .b { color: blue }', '.a { content: "\\"" }', ".a { content: '\\201C' }",
  "#workskin .a { color: red }", "#workskin { color: red }", "body { color: red }", ":root { color: red }",
  "html .a { color: red }", "* { margin: 0 }", ".a + .b ~ .c { color: red }", ".a &gt; .b { color: red }",
  // silent behaviour
  "a { color: red; color: blue }", "a { color: red !important; color: blue }",
  "a { color: red; color: blue !important }", "a { color: red !important; color: blue !important }",
  "a { COLOR: Red }", "a { Font-Family: Georgia }", "a{color:red!important}", "a { color: red ! important }",
  "a { color: red !IMPORTANT }", "a { color: red !important blue }", "a { width: 1px !important !important }",
  // comments
  "/* c */ a { color: red }", "a { /* c */ color: red; /* d */ }", "a { color: /* c */ red }", "a { co/* c */lor: red }",
  "/* unterminated a { color: red }", "a { color: red } /* x", "<!-- a { color: red } -->", "// x\na { color: red }",
  "/*\n.b { gap: 1px }\n*/\n.a { color: red }",
  // at rules
  "@media screen { a { color: red } }", "@media (max-width: 600px) { a { color: red } b { color: blue } }",
  "a { color: blue } @media print { a { color: red } } c { color: green }", "@media screen{a{color:red}}",
  "@media screen, print { a { color: red } }", "@MEDIA screen { a { color: red } }", "@media screen { }",
  "@media screen { @media print { a { color: red } } }", "@media screen", "@media screen {",
  "@import url(x.css);\na { color: red }", '@import "x.css";\na { color: red }',
  "@import url('http://a.com/x.css') screen;\na{color:red}", "@import url(x.css)\na { color: red }",
  '@import "x.css"\n.b { color: red }', "@import url(x.css) screen and (max-width: 1px);\na{color:red}",
  "@import url(x.css);", "@charset 'utf-8';\na { color: red }", "@charset 'utf-8'",
  "@namespace svg url(http://www.w3.org/2000/svg);\na { color: red }",
  "@keyframes x { from { opacity: 0 } to { opacity: 1 } }",
  "@keyframes x { 0% { opacity: 0 } 100% { opacity: 1 } } a { color: red }",
  "@-webkit-keyframes x { from { opacity: 0 } }", "@supports (display: grid) { a { color: red } }",
  "@font-face { font-family: 'x'; src: url(http://a.com/x.woff) }", "@FONT-FACE { font-family: x }",
  "@font-face { font-family: x } a { color: red }", "@page { margin: 0 }",
  "@container (min-width: 1px) { a { color: red } }",
  // work skin checks
  "a { --x: red }", "a { --X_1: 1px }", "a { --x!: red }", "a { --: red }", "a { color: var(--x) }",
  "a { color: VAR(--x) }", "a { margin: 1px var(--x) }", "a { width: var(--x, 1px) }", "a { content: var(--x) }",
  "a { content: 'var' }", "a { font-family: var }", "a { color: var }", "a { position: fixed }",
  "a { position: Fixed }", "a { position: FIXED }", "a { position: fixed !important }", "a { position: sticky }",
  "a { position: absolute }", "a { -webkit-position: fixed }",
  // content
  ...values("content", ["'x'", '"x"', "''", '""', "none", "None", "normal", "open-quote", "'a' 'b'",
    '"a" attr(title)', "attr(title)", "counter(x)", "'x' !important", "url(http://a.com/x.png)",
    "url('http://a.com/x.png')", "URL(http://a.com/x.png)", "url(http://a.com/X.PNG)", "url(http://a.com/x.svg)",
    "url(/images/x.gif)", '"it\'s"', "'say \"hi\"'", '"é — 日本"', '"<3"', '">"', '"<"', '"&"', '"a\nb"', "\\201C"]),
  // fonts
  ...values("font-family", ["Georgia", "'Times New Roman'", '"Times New Roman", serif', "Lucida Grande, sans-serif",
    "'x", "x'", "''", "'a', 'b'", "Font_Name", "Arial!important", "serif !important", '"A.B"', "ＭＳ", ",", "a,,b",
    "'Comic Sans MS', cursive", "(x)", "url(x)", "var(--f)", "-apple-system, BlinkMacSystemFont"]),
  ...values("font", ["12px serif", "bold 1em/1.5 Georgia, serif", "12px 'Times New Roman'", '12px "x"',
    "italic small-caps bold 12px/2 cursive", "1em/ 2 x", "1.2em monospace !important"]),
  // url()
  ...["background", "background-image", "border", "border-image", "list-style", "list-style-image", "cursor", "width",
    "mask-image", "background-color", "border-top"].map((p) => rule(`${p}: url(http://example.com/a.png)`)),
  ...values("background-image", ["url(http://example.com/a.jpg)", "url(https://example.com/a.jpeg)",
    "url(http://example.com/a.gif)", "url(http://example.com/a.webp)", "url(http://example.com/a.svg)",
    "url(http://example.dev/a.png)", "url(http://example.app/a.png)", "url(http://example.xyz/a.png)",
    "url(http://example.io/a.png)", "url(http://example.com.au/x/y/a.png)", "url(http://example.com/.png)",
    "url(http://example.com/a.PNG)", "url(HTTP://EXAMPLE.COM/a.png)", "url(http://example.com.png)",
    "url(http://example.com/a.png?x=1)", "url(http://example.com/a%20b.png)", "url(http://example.com/a b.png)",
    "url(//example.com/a.png)", "url(example.com/a.png)", "url(data:image/png;base64,AAAA)", "url(/images/a.png)",
    "url(/a.png)", "url( 'http://example.com/a.png' )", 'url("http://example.com/a.png")',
    "url (http://example.com/a.png)", "url('http://example.com/a.png\")", "url(http://a.com:8080/x.png)",
    "url(http://localhost/x.png)", "url(http://192.168.0.1/x.png)", "url(http://a.com/x.png), url(http://b.org/y.gif)",
    "url(http://a.com/x.png) no-repeat", "url(javascript:alert(1))", "url(http://a.com/a_b-c.d.png)",
    "url(http://-a.com/x.png)", "url(http://a.com//x.png)", "url(http://i.imgur.com/abc.png)"]),
  ...values("background", ["#fff url(http://a.com/x.png) no-repeat top left", "url(http://a.com/x.png) center / cover",
    "red", "none", "transparent !important"]),
  // gradients
  ...values("background", ["linear-gradient(red, blue)", "linear-gradient(to right, #fff 0%, #000 100%)",
    "-webkit-linear-gradient(top, rgba(1,2,3,.5), hsl(1, 2%, 3%))", "radial-gradient(circle at top left, red, blue 50%)",
    "repeating-linear-gradient(45deg, red 0px, blue 10px)", "conic-gradient(from 45deg, red, blue)",
    "-webkit-gradient(linear, left bottom, left top, color-stop(0, rgb(82,82,82)), color-stop(1, rgb(125,124,125)))",
    "linear-gradient(red, calc(1px) blue)", "linear-gradient(red, var(--x))", "linear-gradient(red",
    "linear-gradient()", "gradient", "linear-gradient (red, blue)", "linear-gradient(red, blue), url(http://a.com/x.png)",
    "linear-gradient(red,\n blue)", "Linear-Gradient(red, blue)", "linear-gradient(135deg, #ff000080, blue)",
    "linear-gradient(0.25turn, red, blue)", "evil(red) gradient(blue)", "linear-gradient(url(x), red)"]),
  rule("background-image: linear-gradient(red, blue)"),
  // transforms, filters, shapes
  ...values("transform", ["rotate(45deg)", "rotate(.5turn)", "translate(1px, 2px)", "translateX(-50%)",
    "translatexy(1px)", "scale(1.5)", "skew(10deg, 10deg)", "matrix(1,0,0,1,0,0)", "rotate3d(1,1,1,45deg)",
    "translate3d(1px,1px,1px)", "perspective(100px)", "rotate(45deg) scale(2)", "rotate( 45deg )", "ROTATE(45DEG)",
    "rotate(calc(1deg))", "none"]),
  ...values("filter", ["blur(5px)", "brightness(0.5)", "contrast(200%)", "grayscale(100%)", "hue-rotate(90deg)",
    "invert(1)", "opacity(25%)", "saturate(30%)", "sepia(60%)", "drop-shadow(16px 16px 20px blue)",
    "drop-shadow(0 0 5px rgba(0,0,0,0.5))", "drop-shadow(1px 1px 0 #000) drop-shadow(0 0 silver)",
    "blur(5px) contrast(2)", "url(x.svg#f)", "none", "1 invert(1)", "1 sepia(1)", "1 saturate(2)", "0 skew(1deg)",
    "drop-shadow(1px 1px calc(1px) red)", "DROP-SHADOW(1px 1px red)", "drop-shadow()"]),
  ...values("clip", ["rect(0, 0, 0, 0)", "rect(1px 2px 3px 4px)", "auto", "circle(50%)"]),
  ...values("box-shadow", ["0 0 5px #888", "inset 1px 1px rgba(0, 0, 0, .3), 0 0 2px red", "0 0 0 1px hsla(0,0%,0%,.2)"]),
  // numbers and units
  ...values("width", ["1px", "-1px", ".5em", "-.5em", "1.", "100%", "1000px", "123456px", "1234567px", "1.2345em",
    "1e3px", "5rem", "5vw", "5vh", "5ch", "1fr", "1q", "5vmin", "+5px", "5 px", "5\npx", "5px\n6px",
    "calc(100% - 1px)", "min(1px, 2px)", "max(1px, 2px)", "clamp(1px, 2px, 3px)", "attr(x)", "env(safe-area-inset-top)",
    "fit-content", "max-content", "#abc", "#abcdef", "#abcdef12", "#ab", "rgb(0 0 0 / 50%)", "rgb(0,0,0)",
    "RGB(0, 0, 0)", "hsl(1deg, 2%, 3%)", "hwb(1 2% 3%)", "lab(1% 2 3)", "oklch(1 2 3)", "color-mix(in srgb, red, blue)",
    "env(x)", "1px 2px 3px 4px", "1px,2px", "1px,,2px", ",", "1px;", "red!", "'x'", '"x"', "1px\\9", "a.b",
    "expression(alert(1))", "u+0000", "1/2", "10px / 20px", "calc(1px)\n5px", "5px\ncalc(1px)", "x!\nred"]),
  ...values("aspect-ratio", ["16 / 9", "16/9", "1", "1.5", "auto", "AUTO", "auto 16 / 9", "16 / 9 auto", "AUTO 1",
    "inherit", "Inherit", "1px", "16\n/\n9", "calc(1)"]),
  ...values("margin", ["0 auto", "1px calc(1px)", "1em, 2em", "( 1px )", "(1px", "1px)", "a(b(c))", "1px (",
    "auto !important"]),
  ...values("grid-template-columns", ["1fr 1fr", "repeat(2, 1fr)", "minmax(1px, 1fr)", "200px auto", "[a] 1fr"]),
  ...values("column-gap", ["1em"]),
  ...values("transition", ["all .3s ease", "color 200ms", "transform 0.2s cubic-bezier(0.1, 0.7, 1.0, 0.1)",
    "opacity 1s steps(4, end)"]),
  ...values("text-shadow", ["1px 1px 2px black", "0 0 .2em #F00, 0 0 .4em blue"]),
  ...values("quotes", ["'\"' '\"'", "none"]),
  // banned and surprisingly allowed properties
  ...["gap", "grid", "grid-area", "grid-template", "grid-gap", "row-gap", "object-fit", "clip-path", "pointer-events",
    "mix-blend-mode", "backdrop-filter", "animation", "animation-name", "inset", "isolation", "scroll-behavior",
    "tab-size", "line-clamp", "-webkit-line-clamp", "shape-outside", "place-items", "justify-items", "justify-self",
    "src", "unicode-range", "will-change", "contain", "rotate", "scale", "translate", "zoom", "box-decoration-break",
    "-webkit-box-shadow", "-moz-border-radius", "-ms-filter", "-o-appearance", "-webkit-gap", "-khtml-opacity",
    "-webkit-animation", "-webkit-clip-path", "-webkit-mask-image", "xx-webkit-color", "mytext", "colorx", "xcolor",
  ].map((p) => rule(`${p}: 1px`)),
  rule("*zoom: 1px"), rule("_height: 1px"), rule("co lor: red"), rule("color : red"),
  // very long and pathological
  rule(`margin: ${"1 ".repeat(30)}!`), rule(`margin: ${"red ".repeat(30)}!`), rule(`width: ${"1".repeat(60)}!`),
  rule(`width: ${"#abcdef ".repeat(12)}!`), rule(`color: ${"a".repeat(2000)}`), rule(`width: ${"1px ".repeat(500)}`),
  rule(`color: rgba(${"1,".repeat(30)}!)`), `${".a".repeat(500)} { color: red }`, rule("color:red;".repeat(500)),
  // whole skins
  read("../../src/vendor-css/basic-formatting.css"),
  ...["chat", "letter", "mistakes"]
    .map((name) => `../../src/presets/${name}.css`)
    .filter((path) => existsSync(new URL(path, import.meta.url)))
    .map(read),
];

const sample = ["1px", "red", '"x y"', "url(http://example.com/a.png)", "-50%"];

function generated() {
  const { properties, shorthandProperties } = data.css;
  const cases = [];
  for (const property of properties) {
    cases.push(rule(`${property}: 1px`), rule(`${property}: red`), rule(`-webkit-${property}: auto`));
  }
  for (const word of shorthandProperties) {
    for (const property of [word, `x-${word}`, `${word}-x`, `grid-template-${word}s`]) {
      for (const value of sample) cases.push(rule(`${property}: ${value}`));
    }
  }
  return cases;
}

function fuzz() {
  const r = random(20261207);
  const atoms = ["1", "0", "10", ".5", "-", ".", " ", " ", " ", ",", "(", ")", "px", "s", "em", "in", "%", "#", "abc",
    "f00", "red", "rgb", "rgba", "hsl", "url", "scale", "skew", "invert", "sepia", "saturate", "rect", "var", "--x",
    "drop-shadow", "color-stop", "linear-gradient", "translatex", "matrix", "blur", "'", '"', "!important", "/", "\n",
    "http://a.com/", "x.png", "/images/", "auto", "calc", "A", "é", "\t"];
  const properties = ["width", "margin", "background", "filter", "transform", "content", "font-family", "aspect-ratio",
    "border-image", "color", "box-shadow", "text-shadow", "clip"];
  const valueCases = Array.from({ length: 2500 }, () => rule(`${r.pick(properties)}: ${r.join(atoms, 1 + r.next(9))}`));
  const syntax = ["a", ".b", " ", " ", "\n", "{", "}", ":", ";", ",", "color", "red", "(", ")", '"', "'", "/*", "*/",
    "@media", "@import", "url", "screen", "!important", "--x", "\\", "<", ">", "@font-face", "@keyframes", "@charset"];
  const sheets = Array.from({ length: 2500 }, () => r.join(syntax, 3 + r.next(20)));
  return [...valueCases, ...sheets];
}

export const cssCases = () => [...new Set([...handwritten, ...generated(), ...fuzz()])];
