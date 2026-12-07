// Port of the parts of the css_parser gem (3.4.0) that AO3 uses:
// Parser#cleanup_block, Parser#parse_block_into_rule_sets! and RuleSet parsing.
// On top of the original, it remembers the source line of every rule and
// declaration so errors can point at them.
import { S, split, strip } from "./ruby.js";

const TOKEN = new RegExp(`${S}+|\\\\{2,}|\\\\?(?:[{}"]|${S})|[()]|[^\\n][^ \\t\\n\\v\\f\\r"{}()\\\\]*`, "y");
const COMMENTS = /\/\*[\s\S]*?\*\//g;
const HTML_COMMENTS = /<!--|-->/g;
const BLANK_LINES = /^[ \t\n\v\f\r]+$/gm;
const AT_IMPORT =
  /@import[ \t\n\v\f\r]*(?:url[ \t\n\v\f\r]*)?\(?[ \t\n\v\f\r]*["']?[^'" \t\n\v\f\r)]*["']?\)?[\w \t\n\v\f\r,^\]()]*\)?[;\n]?/g;

/** Text that remembers which source line each character came from. */
class Source {
  constructor(text, lines) {
    this.text = text;
    this.lines = lines;
  }

  static from(text) {
    const lines = new Int32Array(text.length);
    for (let i = 0, line = 1; i < text.length; i++) {
      lines[i] = line;
      if (text[i] === "\n") line++;
    }
    return new Source(text, lines);
  }

  remove(regex) {
    const kept = [];
    let end = 0;
    for (const match of this.text.matchAll(regex)) {
      kept.push([end, match.index]);
      end = match.index + match[0].length;
    }
    if (!kept.length && end === 0) return this;
    kept.push([end, this.text.length]);
    const lines = new Int32Array(kept.reduce((sum, [from, to]) => sum + to - from, 0));
    let at = 0;
    for (const [from, to] of kept) {
      lines.set(this.lines.subarray(from, to), at);
      at += to - from;
    }
    return new Source(kept.map(([from, to]) => this.text.slice(from, to)).join(""), lines);
  }
}

const IMPORTANT = /[ \t\n\v\f\r]*!important\b[ \t\n\v\f\r]*/i;
const TRAILING_SEMICOLON = /;[ \t\n\v\f\r]*$/;

/** RuleSet::Declarations::Value. Returns null where Ruby would raise. */
function parseValue(raw) {
  let value = raw;
  if (TRAILING_SEMICOLON.test(value)) value = strip(value.replace(TRAILING_SEMICOLON, ""));
  const important = IMPORTANT.test(value);
  if (important) value = value.replace(IMPORTANT, "");
  value = strip(value);
  return value ? { value, important } : null;
}

const unmatchedParenthesis = (text) => {
  const open = text.indexOf("(");
  return open !== -1 && text.indexOf(")", open) === -1;
};

function parseDeclarations(block, lineAt) {
  const declarations = new Map();
  const overwritten = [];
  let continuation = null;
  let continuationOffset = 0;
  let offset = 0;
  for (const segment of split(block, ";")) {
    const start = continuation === null ? offset : continuationOffset;
    offset += segment.length + 1;
    const text = continuation === null ? segment : `${continuation};${segment}`;
    if (unmatchedParenthesis(text)) {
      continuation = text;
      continuationOffset = start;
      continue;
    }
    const colon = text.indexOf(":");
    if (colon === -1) continue;
    let property = strip(text.slice(0, colon));
    const raw = strip(text.slice(colon + 1));
    if (!property || !raw || raw.toLowerCase() === "!important") continue;

    if (!/^[-a-z0-9_]+$/.test(property)) property = strip(property.toLowerCase());
    const parsed = parseValue(raw);
    continuation = null;
    if (!parsed) continue;
    const previous = declarations.get(property);
    if (previous) overwritten.push({ property, line: previous.line });
    if (previous?.important && !parsed.important) continue;
    const leading = text.length - text.replace(/^[ \t\n\v\f\r]+/, "").length;
    declarations.set(property, { ...parsed, line: lineAt(start + leading) });
  }
  return { declarations, overwritten };
}

const parseSelectors = (text) =>
  split(text, ",").map((selector) => strip(selector.replace(/[ \t\n\v\f\r]+/g, " ")));

/**
 * @returns {{selectors: string[], declarations: Map, overwritten: object[], line: number, atMedia: string|null}[]}
 *   `atMedia` is the media query the rule was written in. AO3 drops it.
 */
export function parseCss(css) {
  const source = Source.from(css)
    .remove(COMMENTS)
    .remove(HTML_COMMENTS)
    .remove(BLANK_LINES)
    .remove(AT_IMPORT);
  const { text, lines } = source;
  const rules = [];

  let inDeclarations = 0;
  let inCharset = false;
  let inString = false;
  let inAtMedia = false;
  let inMediaBlock = false;
  let mediaQuery = [];
  let selectors = "";
  let selectorLine = 0;
  let declarations = "";
  let parts = []; // [offset in `declarations`, line] for each appended token

  const lineInDeclarations = (offset) => {
    let low = 0;
    let high = parts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (parts[middle][0] <= offset) low = middle;
      else high = middle - 1;
    }
    return parts[low]?.[1] ?? selectorLine;
  };

  const addRule = (trimmed) => {
    const shift = declarations.indexOf(trimmed);
    rules.push({
      selectors: parseSelectors(selectors),
      ...parseDeclarations(trimmed, (offset) => lineInDeclarations(offset + shift)),
      line: selectorLine || 1,
      atMedia: inMediaBlock ? mediaQuery.join(" ").replace(/\( /g, "(").replace(/ \)/g, ")") : null,
    });
  };

  const reset = () => {
    selectors = "";
    declarations = "";
    parts = [];
    selectorLine = 0;
  };

  TOKEN.lastIndex = 0;
  let position = 0;
  while (position < text.length) {
    TOKEN.lastIndex = position;
    const token = TOKEN.exec(text)?.[0] ?? text[position];
    const line = lines[position];
    position += token.length;

    if (token.startsWith('"')) inString = !inString;

    if (inDeclarations > 0) {
      if (inDeclarations > 1) {
        if (token.includes("}")) inDeclarations--;
        continue;
      }
      if (!inString && token.includes("{")) {
        inDeclarations++;
        continue;
      }
      parts.push([declarations.length, line]);
      declarations += token;
      if (!inString && token.includes("}")) {
        declarations = declarations.replace(/\}[ \t\n\v\f\r]*$/, "");
        inDeclarations--;
        const trimmed = strip(declarations);
        if (trimmed) addRule(trimmed);
        reset();
      }
    } else if (/@media/i.test(token)) {
      inAtMedia = true;
      mediaQuery = [];
    } else if (inAtMedia) {
      if (token.includes("{")) {
        inAtMedia = false;
        inMediaBlock = true;
      } else if (strip(token)) {
        mediaQuery.push(strip(token));
      }
    } else if (inCharset || /@charset/i.test(token)) {
      inCharset = !token.includes(";");
    } else if (!inString && token.includes("}")) {
      inMediaBlock = false;
    } else if (!inString && token.includes("{")) {
      selectors = strip(selectors);
      if (!selectorLine) selectorLine = line;
      inDeclarations++;
    } else {
      selectors += token;
      if (!selectorLine && strip(token)) selectorLine = line;
    }
  }

  // Unclosed braces: Ruby adds whatever it has collected, unstripped.
  if (inDeclarations > 0) addRule(declarations);

  return rules;
}
