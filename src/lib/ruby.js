// Ruby string semantics that differ from JavaScript's, plus the extracted data.
import data from "../data/ao3-data.json" with { type: "json" };

export { data };

// Ruby's \s inside a regexp is ASCII only; JavaScript's also matches Unicode spaces.
export const S = "[ \\t\\n\\v\\f\\r]";

const STRIP_START = /^[\0\t\n\v\f\r ]+/;
const STRIP_END = /[\0\t\n\v\f\r ]+$/;

export const lstrip = (text) => text.replace(STRIP_START, "");
export const rstrip = (text) => {
  // A loop, not a regexp: /\s+$/ is quadratic on long runs of spaces.
  let end = text.length;
  while (end > 0 && "\0\t\n\v\f\r ".includes(text[end - 1])) end--;
  return text.slice(0, end);
};
export const strip = (text) => rstrip(lstrip(text));
export { STRIP_END };

/** ActiveSupport's String#blank? (Unicode whitespace). */
export const isBlank = (text) => !/[^\s\u0085]/.test(text ?? "");

/** String#split with a string separator: trailing empty fields are dropped. */
export function split(text, separator) {
  const parts = text.split(separator);
  while (parts.length && parts[parts.length - 1] === "") parts.pop();
  return parts;
}

/** Fills Rails-style %{name} placeholders. */
export const interpolate = (template, params = {}) =>
  template.replace(/%\{(\w+)\}/g, (_, name) => params[name] ?? "");
