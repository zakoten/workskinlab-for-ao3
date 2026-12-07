// The value patterns of otwarchive's lib/css_cleaner.rb, written as automata.
// Inputs are already lowercased where Ruby matches case-insensitively.
//
// Watch out: several Ruby patterns are built with double-quoted strings, where
// "\s" means one literal space, not "any whitespace". Those are `spaces` below.
import { alt, compile, lit, opt, plus, repeat, seq, set, star } from "./nfa.js";
import { data } from "./ruby.js";

const ws = star(set(/[ \t\n\v\f\r]/));
const spaces = star(lit(" "));
const digit = set(/\d/);
const words = (...list) => alt(...list.map(lit));

const alpha = plus(set(/[a-z-]/));
const units = words("deg", "cm", "em", "ex", "in", "mm", "pc", "pt", "px", "s", "%");
const number = seq(opt(lit("-")), opt(lit(".")), repeat(digit, 1, 3), opt(lit(".")), repeat(digit, 0, 3));
const numberOrRatio = seq(number, opt(seq(spaces, lit("/"), spaces, number)));
const numberWithUnit = seq(number, spaces, opt(units), spaces, opt(lit(",")), spaces);
const parenNumber = seq(lit("("), ws, plus(numberWithUnit), ws, lit(")"));

const transformName = alt(
  ...["scale", "translate", "skew", "rotate"].map((name) => seq(lit(name), opt(lit("x")), opt(lit("y")))),
  lit("matrix"),
);
const transform = seq(transformName, parenNumber);
const shape = seq(lit("rect"), parenNumber);
const rgba = seq(lit("rgb"), opt(lit("a")), parenNumber);
const hsla = seq(lit("hsl"), opt(lit("a")), parenNumber);
const color = alt(seq(lit("#"), repeat(set(/[0-9a-f]/), 3, 6)), alpha, rgba, hsla);
const colorStop = seq(lit("color-stop"), ws, lit("("), numberWithUnit, ws, opt(lit(",")), ws, color, ws, lit(")"));
const filter = seq(
  words("blur", "brightness", "contrast", "grayscale", "hue-rotate", "invert", "opacity", "saturate", "sepia"),
  parenNumber,
);
const dropShadow = seq(lit("drop-shadow"), lit("("), ws, plus(alt(numberWithUnit, seq(color, ws))), ws, lit(")"));
const customName = seq(lit("--"), plus(set(/[0-9a-zA-Z_-]/)));
const variable = seq(lit("var"), lit("("), ws, customName, ws, lit(")"));

const word = set(/\w/);
const domain = seq(
  lit("http"),
  opt(lit("s")),
  lit("://"),
  word,
  plus(set(/[\w\-.]/)),
  lit("."),
  words(...data.css.topLevelDomains),
);
const uri = seq(
  alt(lit("/images"), domain),
  lit("/"),
  star(set(/[\w\-./]/)),
  set(/[\w-]/),
  lit("."),
  words(...data.css.externalUrlExtensions),
);
const quotedUri = alt(uri, seq(lit('"'), uri, lit('"')), seq(lit("'"), uri, lit("'")));
const urlFunction = seq(lit("url("), ws, quotedUri, ws, lit(")"));

const value = alt(transform, urlFunction, colorStop, color, numberWithUnit, alpha, shape, filter, dropShadow, variable);

/** /^(VALUE,?\s*)+$/ */
const valueList = compile(plus(seq(value, opt(lit(",")), ws)));
export const isValueList = (text) => valueList(text, { lines: true });

/** /\Aurl(...)\z/, case sensitive. */
export const isUrlFunction = compile(urlFunction);

const anyCase = (text) => seq(...[...text].map((c) => set(new RegExp(c, "i"))));
const auto = anyCase("auto");
/** The aspect-ratio pattern: only the word "auto" is case-insensitive. */
export const isAspectRatio = compile(
  alt(alpha, seq(opt(seq(auto, plus(set(/[ \t\n\v\f\r]/)))), numberOrRatio, opt(seq(plus(set(/[ \t\n\v\f\r]/)), auto)))),
);
