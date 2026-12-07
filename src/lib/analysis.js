// What the app adds on top of AO3's behaviour: plain-English explanations of
// errors, warnings about silent changes, and readable HTML change reports.
// Every suggested CSS `example` is checked against the validator in the tests.
import { legalProperty, legalShorthandProperty, sanitizeCssProperty } from "./css-cleaner.js";
import { data } from "./ruby.js";

export const ALTERNATIVES = {
  gap: { text: "Put a margin on the children. `column-gap` is accepted (its name contains “column”).", example: "column-gap: 1em" },
  "row-gap": { text: "Put a top or bottom margin on the children.", example: "margin-bottom: 1em" },
  "grid-gap": { text: "Put a margin on the children, or use `column-gap` for columns.", example: "margin: 0.5em" },
  "grid-area": { text: "Use `grid-column` to place items (without a slash, which AO3 rejects).", example: "grid-column: span 2" },
  "grid-template-areas": { text: "Use `grid-template-columns` and place items with `grid-column`.", example: "grid-template-columns: 1fr 2fr" },
  "grid-template": { text: "Use `grid-template-columns`.", example: "grid-template-columns: 1fr 1fr" },
  grid: { text: "Use `display: grid` with `grid-template-columns`, or flexbox.", example: "grid-template-columns: 1fr 1fr" },
  "object-fit": { text: "Show the picture as a background and size it there.", example: "background-size: cover" },
  "clip-path": { text: "For round shapes use `border-radius`.", example: "border-radius: 50%" },
  "pointer-events": { text: "There is no equivalent. Design the layout so nothing needs to be click-through.", example: "position: relative" },
  "mix-blend-mode": { text: "Use `opacity` or an `rgba()` colour.", example: "opacity: 0.8" },
  "backdrop-filter": { text: "Use a semi-transparent background instead of a blur.", example: "background-color: rgba(255, 255, 255, 0.8)" },
  animation: { text: "Animations are not allowed. `transition` works, for example on `:hover`.", example: "transition: opacity 0.3s ease" },
  inset: { text: "Write `top`, `right`, `bottom` and `left` separately.", example: "top: 0" },
  "place-items": { text: "Use `align-items` and `justify-content`.", example: "align-items: center" },
  "justify-items": { text: "Use flexbox with `justify-content`.", example: "justify-content: center" },
  "justify-self": { text: "Use automatic margins.", example: "margin-left: auto" },
  rotate: { text: "Use `transform`.", example: "transform: rotate(5deg)" },
  scale: { text: "Use `transform`.", example: "transform: scale(1.2)" },
  translate: { text: "Use `transform`.", example: "transform: translate(1em, 0)" },
  "line-clamp": { text: "Limit the height and hide the overflow.", example: "overflow: hidden" },
  "-webkit-line-clamp": { text: "Limit the height and hide the overflow.", example: "overflow: hidden" },
};

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

export function closestProperty(property) {
  const all = [...data.css.properties, ...data.css.shorthandProperties];
  let best = null;
  for (const candidate of all) {
    const score = distance(property, candidate);
    if (!best || score < best.score) best = { candidate, score };
  }
  return best.score <= Math.max(2, property.length / 4) ? best.candidate : null;
}

const urlProperties = data.css.urlProperties.map((p) => `\`${p}\``).join(", ");
const extensions = data.css.externalUrlExtensions.map((e) => `.${e}`).join(", ");

function explainValue(property, value) {
  const lower = value.toLowerCase();
  if (/&(gt|lt)/.test(value)) {
    return "AO3 turns `<` and `>` into HTML codes before it reads your CSS, and the code breaks the value. Use another character such as `›` or `‹`.";
  }
  const math = lower.match(/\b(calc|min|max|clamp)\(/);
  if (math) return `\`${math[1]}()\` is not allowed. Use a percentage or \`em\` value, and add space with \`padding\` or \`margin\`.`;
  const fn = lower.match(/\b(attr|counter|counters|repeat|minmax|env|var|cubic-bezier|steps|translate3d|rotate3d)\(/);
  if (fn?.[1] === "var") return "Variables are not allowed in work skins. Write the value out wherever you need it.";
  if (fn?.[1] === "repeat" || fn?.[1] === "minmax") return `\`${fn[1]}()\` is not allowed. Write the tracks out, for example \`1fr 1fr 1fr\`.`;
  if (fn?.[1] === "cubic-bezier" || fn?.[1] === "steps") return `\`${fn[1]}()\` is not allowed. Use \`ease\`, \`linear\`, \`ease-in\` or \`ease-out\`.`;
  if (fn) return `The \`${fn[1]}()\` function is not allowed.`;
  if (/\burl\b/.test(lower) && property !== "content") {
    if (!data.css.urlProperties.includes(property)) return `\`url()\` only works in ${urlProperties}.`;
    return explainUrl(value);
  }
  if (property === "content") {
    if (/\burl\b/.test(lower)) return explainUrl(value);
    return "`content` accepts one quoted string, one image `url()`, or `none`. Join pieces into a single string.";
  }
  if (property === "font-family") return "A font name may only contain letters, digits, spaces and hyphens, with matching quotes.";
  if (/["']/.test(value)) {
    return property === "font"
      ? "Quotes are rejected in the `font` shorthand. Put the family in its own `font-family` line."
      : "Quotes are only allowed in `font-family` and `content`.";
  }
  if (/#[0-9a-f]{8}\b/.test(lower)) return "Eight-digit colours are risky here. Use `rgba()` for transparency.";
  if (/\d\s*\/|\/\s*\d/.test(value)) return "Slashes are not accepted in this value. Use the comma syntax, such as `rgba(0, 0, 0, 0.5)`.";
  return "AO3 only accepts plain words, numbers with common units (`px`, `em`, `%`…), colours and a few functions here.";
}

function explainUrl(value) {
  if (/data:/i.test(value)) return "`data:` images are not allowed. Host the picture online and link to it.";
  const path = value.replace(/^url\(\s*["']?|["']?\s*\)$/gi, "");
  if (/[?%\s:]/.test(path.replace(/^https?:\/\//i, ""))) {
    return "The address may only use letters, digits, `-`, `_`, `.` and `/`: no spaces, `%`, ports or `?query`.";
  }
  if (!/\.(jpe?g|png|gif)$/i.test(path)) return `The address must end in ${extensions}.`;
  const host = path.match(/^https?:\/\/([^/]+)/i)?.[1];
  if (!host && !path.startsWith("/images/")) return "Use a full address starting with `http://` or `https://`.";
  if (host && !data.css.topLevelDomains.includes(host.split(".").pop().toLowerCase())) {
    return `AO3 does not recognise the “.${host.split(".").pop()}” domain ending (its list is old). Host the image on a .com, .org or .net site.`;
  }
  return `Use a full image address: \`https://host.example.com/folder/picture.png\`, ending in ${extensions}.`;
}

/** @returns {{text: string, example?: string}} */
export function explain({ key, params }) {
  switch (key) {
    case "banned_property": {
      const alternative = ALTERNATIVES[params.property];
      if (alternative) return alternative;
      const close = closestProperty(params.property);
      return {
        text: close
          ? `\`${params.property}\` is not on AO3's list. Did you mean \`${close}\`?`
          : `\`${params.property}\` is not on AO3's list of CSS properties. Remove the line or find another way to get the effect.`,
      };
    }
    case "banned_value_for_property":
      return { text: explainValue(params.property, params.value) };
    case "work_skin_banned_value_for_property":
      return { text: "Use `absolute` inside a `relative` parent, or `sticky`.", example: "position: sticky" };
    case "work_skin_custom_properties":
      return { text: "Remove the `--name: value` lines and write the values out where you use them." };
    case "work_skin_var":
      return { text: "Replace `var(…)` with the value itself." };
    case "font_face":
      return { text: "You cannot load your own fonts. List fonts readers are likely to have, ending with a generic family.", example: "font-family: Garamond, Georgia, serif" };
    case "no_rules_for_selectors":
      if (/^@keyframes|^@-\w+-keyframes/i.test(params.selectors)) return { text: "Animations are not allowed: delete the whole `@keyframes` block." };
      if (params.selectors.startsWith("@")) return { text: `AO3 does not understand \`${params.selectors.split(" ")[0]}\`. Delete the block and keep the plain rules.` };
      return { text: "Every line in this rule was rejected, so nothing is left. Fix the other errors for it, or delete the rule." };
    case "no_valid_css":
      return { text: "Write rules in the form `.my-class { color: red; }`." };
    case "no_valid_css_for_selectors":
      return { text: "Each line needs a property, a colon and a value." };
    case "invalid_custom_property_name":
      return { text: "Custom properties are not allowed in work skins." };
    case "too_long":
      return { text: "Remove unused rules, or split the styles between works." };
    default:
      return { text: "" };
  }
}

const PAGE_ELEMENT = /(^|[\s>+~])(html|body|:root)(?![\w-])/i;

/** Things AO3 accepts or silently drops that probably are not what you meant. */
export function warnings(skin) {
  const list = [];
  const outside = new Set(skin.rules.filter((r) => r.atMedia === null).flatMap((r) => r.selectors));
  const input = skin.submitted.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  const lineOf = (index) => input.slice(0, index).split("\n").length;

  if (skin.tagsRemoved) {
    list.push({ line: 1, text: "Something in the CSS looked like an HTML tag or comment, and AO3 removes it before reading the CSS." });
  }
  for (const match of input.matchAll(/@import/gi)) {
    list.push({ line: lineOf(match.index), text: "`@import` is removed without any message. Nothing gets imported, and text right after it may disappear with it." });
  }
  for (const match of input.matchAll(/(^|[{}])([^{}@;]+)\{\s*\}/g)) {
    list.push({ line: lineOf(match.index + match[1].length), text: `The empty rule \`${match[2].trim()}\` is dropped.` });
  }
  for (const rule of skin.rules) {
    const selectors = rule.selectors.join(", ");
    if (rule.atMedia !== null) {
      const clash = rule.selectors.some((s) => outside.has(s));
      list.push({
        line: rule.line,
        text: `AO3 removes the \`@media ${rule.atMedia}\` wrapper, so \`${selectors}\` applies on every screen${clash ? " and overrides your other rule for the same selector" : ""}.`,
      });
    }
    for (const selector of rule.selectors) {
      if (PAGE_ELEMENT.test(selector)) {
        list.push({ line: rule.line, text: `\`${selector}\` becomes \`#workskin ${selector}\`, which matches nothing: work skins cannot style the page.` });
      }
      const bare = selector.replace(/\[[^\]]*\]|"[^"]*"|'[^']*'/g, "");
      for (const [, id] of bare.matchAll(/#([A-Za-z_][\w-]*)/g)) {
        if (id !== "workskin" && id !== "chapters" && !/^(chapter-|work|series|summary|notes)/.test(id)) {
          list.push({ line: rule.line, text: `\`#${id}\` will not match your text: AO3 removes \`id\` attributes. Use a class.` });
        }
      }
      for (const [, name] of bare.matchAll(/\.([A-Za-z_-][\w-]*)/g)) {
        if (!new RegExp(data.html.classNamePattern).test(name)) {
          list.push({ line: rule.line, text: `AO3 removes the class \`${name}\` from your HTML: class names need a letter first and at least two characters.` });
        }
      }
    }
    for (const { property, line } of rule.overwritten) {
      list.push({ line, text: `\`${property}\` appears more than once in \`${selectors}\`. AO3 keeps only one, so fallback values are lost.` });
    }
  }
  return list;
}

/** Turns the sanitizer's report into short sentences, merging repeats. */
export function describeChanges(report) {
  const counts = new Map();
  const add = (level, text) => {
    const key = `${level}|${text}`;
    counts.set(key, { level, text, count: (counts.get(key)?.count ?? 0) + 1 });
  };
  for (const change of report) {
    const { type, element, attribute, value } = change;
    if (type === "element") {
      add("removed", `Tag <${element}> removed${change.removedContent ? ", together with its contents" : " (its text stays)"}.`);
    } else if (type === "attribute") {
      const why = attribute === "style" ? " Use a class and style it in the work skin." : attribute === "id" ? " Use a class instead." : "";
      add("removed", `\`${attribute}\` removed from <${element}>.${why}`);
    } else if (type === "protocol") {
      add("removed", `<${element}> loses its \`${attribute}\` (“${value}”): only ${change.allowed.filter((p) => p !== ":relative").join(", ")}${change.allowed.includes(":relative") ? " or relative addresses" : ""} are allowed.`);
    } else if (type === "class") {
      add("removed", `Class “${value}” dropped: it needs a letter first, at least two characters, and only letters, digits, “-” or “_”.`);
    } else if (type === "absolute") {
      add("changed", `Image path “${value}” becomes ${change.result}.`);
    } else if (type === "embed") {
      add(change.kept ? "kept" : "removed", change.kept ? `Embed kept: ${value}` : `<${element}> removed: ${value} is not an allowed embed site.`);
    } else if (type === "comment") {
      add("removed", "HTML comment removed.");
    } else if (type === "added") {
      add("added", `AO3 adds \`${attribute}="${value}"\` to <${element}>.`);
    }
  }
  return [...counts.values()];
}

// Classes that exist on AO3's work page itself, so a skin may target them.
const PAGE_CLASSES = new Set(
  "userstuff preface group title heading byline summary notes module landmark chapter end afterword series associations jump draft".split(" "),
);

export function classCrossCheck(rules, htmlFields) {
  const inCss = new Set();
  for (const rule of rules) {
    for (const selector of rule.selectors) {
      const bare = selector.replace(/\[[^\]]*\]|"[^"]*"|'[^']*'/g, "");
      for (const [, name] of bare.matchAll(/\.([A-Za-z_-][\w-]*)/g)) inCss.add(name);
    }
  }
  const inHtml = new Set();
  for (const html of htmlFields) {
    for (const [, value] of html.matchAll(/<[^>]*?\sclass="([^"]*)"/g)) {
      for (const name of value.split(/\s+/).filter(Boolean)) inHtml.add(name);
    }
  }
  return {
    unused: [...inCss].filter((name) => !inHtml.has(name) && !PAGE_CLASSES.has(name)),
    unstyled: [...inHtml].filter((name) => !inCss.has(name)),
  };
}

export { legalProperty, legalShorthandProperty, sanitizeCssProperty };
