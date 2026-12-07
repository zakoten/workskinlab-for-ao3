// Port of otwarchive's lib/html_cleaner.rb (sanitize_value), the entry point
// for everything AO3 does to a submitted field.
import { cleanCssCode } from "./css-cleaner.js";
import { parse, serialize } from "./dom.js";
import { addParagraphs } from "./paragraphs.js";
import { data, interpolate, isBlank, strip } from "./ruby.js";
import { ARCHIVE, CSS_ALLOWED, PLAIN, preprocess, sanitizeTree, transformersFor } from "./sanitize.js";

const { fields } = data.html;

export const fixBadCharacters = (text) =>
  text.toWellFormed().replaceAll("<3", "&lt;3").replace(/\r\n?/g, "\n").replaceAll("____spacer____", "");

function clean(text, rules, transformers, report) {
  const tree = sanitizeTree(parse(preprocess(text)), rules, transformers, report);
  return serialize(tree.children, { preserveNewline: true });
}

/**
 * What AO3 stores for a field.
 * @param {string} field AO3's parameter name: content, notes, endnotes, summary, title, css…
 * @returns {{html: string, report: object[]}}
 */
export function sanitizeField(field, value) {
  const report = [];
  if (isBlank(value)) return { html: "", report };
  let text = strip(value);
  if (field === "title") text = text.replaceAll("<", "&lt;").replaceAll(">", "&gt;");

  const allowsHtml = fields.allowingHtml.includes(field);
  if (allowsHtml) {
    const rules = fields.allowingCss.includes(field) ? CSS_ALLOWED : ARCHIVE;
    text = clean(addParagraphs(fixBadCharacters(text)), rules, transformersFor(field), report);
    text = serialize(parse(text).children);
  } else {
    text = clean(fixBadCharacters(text), PLAIN, [], report);
  }
  if (!allowsHtml && field !== "title") text = text.replaceAll("&amp;", "&");
  return { html: text.replaceAll("&nbsp;", " "), report };
}

/**
 * What happens when a work skin is saved: the CSS goes through AO3's parameter
 * sanitizer first (like any form field), then through the CSS cleaner.
 */
export function validateWorkSkin(input) {
  const { html: submitted, report } = sanitizeField("css", input);
  const errors = [];
  // Rails validates the length before cleaning.
  const length = [...submitted].length;
  if (length > data.limits.content) {
    const message = `Css ${interpolate(data.messages.too_long, { count: data.limits.content })}`;
    errors.push({ key: "too_long", params: { count: data.limits.content }, line: 1, message });
  }
  const result = isBlank(submitted) ? { css: "", errors: [], rules: [] } : cleanCssCode(submitted);
  // Leading blank lines are stripped before parsing; put them back in line numbers.
  const offset = (input.slice(0, input.length - input.trimStart().length).match(/\n/g) ?? []).length;
  const shift = (item) => ({ ...item, line: item.line + offset });
  return {
    css: result.css,
    errors: [...errors, ...result.errors.map(shift)],
    rules: result.rules.map(shift),
    submitted,
    tagsRemoved: report.length > 0,
    length,
  };
}

const wordPattern = (() => {
  const scripts = data.characterCountScripts.map((name) => `\\p{Script=${name}}`).join("|");
  return new RegExp(`${scripts}|(?:(?!${scripts})[\\p{L}\\p{M}\\p{Nd}\\p{Pc}])+`, "gu");
})();

/** Port of lib/word_counter.rb. */
export function countWords(htmlText) {
  let count = 0;
  const stack = [parse(htmlText)];
  while (stack.length) {
    const node = stack.pop();
    if (node.type === "text") {
      count += node.value.replaceAll("--", "—").replace(/['’‘-]/g, "").match(wordPattern)?.length ?? 0;
    }
    stack.push(...node.children);
  }
  return count;
}
