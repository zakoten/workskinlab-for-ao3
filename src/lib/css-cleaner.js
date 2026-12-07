// Port of otwarchive's lib/css_cleaner.rb and app/models/work_skin.rb.
import { parseCss } from "./css-parser.js";
import { isAspectRatio, isUrlFunction, isValueList } from "./css-value.js";
import { data, interpolate, isBlank, split, strip } from "./ruby.js";

const { properties, shorthandProperties, keywords, urlProperties } = data.css;
const supported = new Set(properties);
const PREFIXED = new RegExp(`-(?:moz|ms|o|webkit)-(?:${properties.join("|")})`);
const SHORTHAND = new RegExp(shorthandProperties.join("|"));
const CUSTOM_PROPERTY = /^--[0-9a-z\-_]+$/i;
const VAR_FUNCTIONS = /var\([ \t\n\v\f\r]*--[0-9a-z\-_]+[ \t\n\v\f\r]*\)/gi;

export const legalProperty = (property) => supported.has(property) || PREFIXED.test(property);
export const legalShorthandProperty = (property) => SHORTHAND.test(property);
export const customProperty = (property) => CUSTOM_PROPERTY.test(property);
export const sanitizeCssProperty = (property) =>
  legalProperty(property) || legalShorthandProperty(property) || customProperty(property);

const stripValue = (value) => strip(value.toLowerCase().replaceAll("!important", ""));

function sanitizeFont(value) {
  const ok = split(stripValue(value), ",").every((name) =>
    /^('?[a-z0-9\- ]+'?|"?[a-z0-9\- ]+"?)$/m.test(strip(name)),
  );
  return ok ? value : "";
}

function sanitizeContent(value) {
  if (/^'[^']*'$/.test(value) || /^"[^"]*"$/.test(value)) return value;
  if (isUrlFunction(value) || value === "none") return value;
  return "";
}

function sanitizeValue(value) {
  const stripped = stripValue(value);
  if (isValueList(stripped)) {
    return value.replace(VAR_FUNCTIONS, (found) => found.toLowerCase());
  }
  return split(stripped, ",").every((part) => keywords.includes(strip(part))) ? value : "";
}

function sanitizeToken(token) {
  return token.includes("gradient") ? sanitizeGradient(token) : sanitizeValue(token);
}

function sanitizeGradient(value) {
  const match = value.match(/^([a-z-]+)\(([^\n]*)\)/m);
  if (match) {
    const [, name, interior] = match;
    const cleaned = tokenizeAndSanitize(interior);
    if (name.includes("gradient") && !isBlank(cleaned)) return `${name}(${cleaned})`;
  }
  return "";
}

/** Divides a value into tokens (like StringScanner) and cleans each one. */
function tokenizeAndSanitize(value, depth = 0) {
  if (depth > 40) return ""; // Ruby would be extremely slow here too.
  const separators = /[ \t\n\v\f\r]+|,|\(/g;
  const parens = /[()]/g;
  let position = 0;
  let clean = "";

  const scanUntil = (regex) => {
    regex.lastIndex = position;
    if (!regex.exec(value)) return null;
    const part = value.slice(position, regex.lastIndex);
    position = regex.lastIndex;
    return part;
  };

  let token;
  while ((token = scanUntil(separators)) !== null) {
    if (isBlank(token) || token === ",") {
      clean += token;
      continue;
    }
    // Collect the whole parenthesised group.
    const pieces = [token];
    let open = token.endsWith("(") ? 1 : 0;
    while (open > 0) {
      const next = scanUntil(parens);
      if (next === null) return "";
      pieces.push(next);
      if (next.endsWith("(")) open++;
      else open--;
    }
    token = pieces.join("");

    const separator = token.match(/([ \t\n\v\f\r]|,)(?=\n|$)/)?.[1] ?? "";
    token = strip(token).replace(/,$/, "");
    const cleanToken = sanitizeToken(token, depth);
    if (isBlank(cleanToken)) return "";
    clean += cleanToken + separator;
  }

  const rest = value.slice(position);
  if (!isBlank(rest)) {
    const cleanToken = sanitizeToken(rest);
    if (isBlank(cleanToken)) return "";
    clean += cleanToken;
  }
  return clean;
}

export function sanitizeDeclarationValue(property, value) {
  let clean = "";
  if (property === "font-family") {
    if (!isBlank(sanitizeFont(value))) clean = value;
  } else if (property === "aspect-ratio") {
    if (isAspectRatio(value)) clean = value;
  } else if (property === "content") {
    clean = /\bvar\b/i.test(value) ? "" : sanitizeContent(value);
  } else if (/\burl\b/i.test(value) && (!keywords.includes("url") || !urlProperties.includes(property))) {
    clean = "";
  } else if (legalShorthandProperty(property) || customProperty(property)) {
    clean = tokenizeAndSanitize(value);
  } else if (legalProperty(property)) {
    clean = sanitizeValue(value);
  }
  return strip(clean);
}

const makeError = (key, params, line) => ({ key, params, line, message: interpolate(data.messages[key], params) });

/** WorkSkin's extra check. Returns the error key, or null if allowed. */
function workSkinCheck(property, value) {
  if (property.startsWith("--")) return "work_skin_custom_properties";
  if (/\bvar\b/i.test(value)) return "work_skin_var";
  if (property === "position" && value === "fixed") return "work_skin_banned_value_for_property";
  return null;
}

/**
 * CssCleaner#clean_css_code as called by WorkSkin#clean_css.
 * @returns {{css: string, errors: object[], rules: object[]}}
 */
export function cleanCssCode(code, { prefix = "#workskin", workSkin = true } = {}) {
  const errors = [];
  if (!/\w/.test(code)) return { css: "", errors, rules: [] };

  const rules = parseCss(code);
  if (!rules.some((rule) => rule.selectors.length)) errors.push(makeError("no_valid_css", {}, 1));

  let css = "";
  for (const rule of rules) {
    const joined = rule.selectors.join(", ");
    const selectors = rule.selectors.map((selector) => {
      if (/@font-face/i.test(selector)) {
        errors.push(makeError("font_face", {}, rule.line));
        return "";
      }
      const clean = strip(selector.replaceAll("\n", "").replaceAll("&gt;", ">"));
      return !prefix || clean.startsWith(prefix) ? clean : `${prefix} ${clean}`;
    });

    let declarations = "";
    for (const [property, { value, important, line }] of rule.declarations) {
      const fail = (key, params) => errors.push({ ...makeError(key, params, line), selectors: joined });
      if (isBlank(property) || isBlank(value)) {
        fail("no_valid_css_for_selectors", { selectors: joined });
        continue;
      }
      if (!sanitizeCssProperty(property)) {
        if (property.startsWith("--")) fail("invalid_custom_property_name", { property, selectors: joined });
        else fail("banned_property", { property });
        continue;
      }
      const clean = sanitizeDeclarationValue(property, value);
      if (isBlank(clean)) {
        fail("banned_value_for_property", { property, selectors: joined, value });
        continue;
      }
      const banned = workSkin && workSkinCheck(property, value);
      if (banned) {
        fail(banned, { property, selectors: joined, value });
        continue;
      }
      declarations += `  ${property}: ${clean}${important ? " !important" : ""};\n`;
    }

    if (!declarations) {
      errors.push({ ...makeError("no_rules_for_selectors", { selectors: joined }, rule.line), selectors: joined });
    } else {
      css += `${selectors.join(",\n")} {\n${declarations}}\n\n`;
    }
  }
  return { css, errors, rules };
}
