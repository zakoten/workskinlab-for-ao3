// "Writing work skins for AO3". Lists and limits come from ao3-data.json; the
// behaviour described here is covered by test/guide.test.mjs.
import { ALTERNATIVES, closestProperty, legalProperty, legalShorthandProperty } from "../lib/analysis.js";
import { data } from "../lib/ruby.js";
import { h, rich } from "./dom.js";

const REPO = "https://github.com/otwcode/otwarchive";
export const ISSUES_URL = "issues/new?template=validator-mismatch.yml";

export const NOT_ALLOWED = [
  ["`@media` queries", "AO3 removes the wrapper and applies the rules on every screen.", "Use `%`, `max-width`, `em` and flexbox with `flex-wrap`.", "flex-wrap: wrap"],
  ["`animation`, `@keyframes`", "The property is not on the list.", "`transition` works, for example on `:hover`.", "transition: opacity 0.3s ease"],
  ["`calc()`, `min()`, `max()`, `clamp()`", "These functions are not accepted.", "Percentages for width, `padding` for the gap.", "padding: 0 5%"],
  ["`var()` and `--variables`", "Forbidden in work skins.", "Write the values out.", "color: #336699"],
  ["`@font-face`", "Custom fonts are refused.", "A font stack with fallbacks.", "font-family: Garamond, Georgia, serif"],
  ["`position: fixed`", "Forbidden in work skins.", "`absolute` inside a `relative` box, or `sticky`.", "position: sticky"],
  ["`gap`, `row-gap`", "Not on the list.", ALTERNATIVES.gap.text, "margin: 0.5em"],
  ["`repeat()`, `minmax()`", "These functions are not accepted.", "Write the columns out.", "grid-template-columns: 1fr 1fr 1fr"],
  ["Inline `style` and `id` in HTML", "The HTML sanitizer removes them.", "Add a `class` and style it in the skin."],
  ["`<` and `>` inside `content`", "AO3 converts them before reading the CSS, which breaks the value.", "Use `›`, `‹` or `»`.", 'content: "»"'],
];

export const PRACTICES = [
  "Give classes specific names (`mara-text`, not `title`), so they do not collide with AO3's own classes.",
  "Design for phones without media queries: `max-width` with `%` or `em`, and wrapping flex rows.",
  "Check your work with “Hide Creator's Style”: readers can turn skins off, and the text must still make sense. Write names and cues in the text itself.",
  "Do not rely on colour alone, keep contrast readable, and set both text and background colour together so dark site skins stay legible.",
  "Keep text as real text, not as pictures of text, so screen readers can read it. Give images an `alt`.",
  "Images must be hosted elsewhere, on an address with an accepted domain ending and image extension.",
  "Keep the skin small, and reuse one skin for all chapters of a work.",
];

const APPLY = [
  "On AO3, open your dashboard, then Skins → My Work Skins → Create Work Skin.",
  "Give it a title (titles containing “Archive” are reserved), paste your CSS and submit.",
  "Open your work and choose Edit. In “Associations”, pick your skin under “Select Work Skin”.",
  "In the chapter text, switch to the HTML editor and paste your HTML with its classes.",
  "Preview, then post or update. Check once on a phone.",
];

const code = (items) => items.flatMap((item, i) => [i ? " " : "", h("code", {}, item)]);
const items = (list, tag = "ul") => h(tag, {}, list.map((text) => h("li", {}, rich(text))));

function propertySearch() {
  const input = h("input", { id: "property-search", type: "search", placeholder: "e.g. gap, column-gap, filter", autocomplete: "off", spellcheck: "false" });
  const answer = h("p", { role: "status", class: "answer" });
  input.addEventListener("input", () => {
    const property = input.value.trim().toLowerCase().replace(/:.*$/, "");
    if (!property) return answer.replaceChildren();
    let text;
    if (property.startsWith("--")) text = "Not allowed: work skins cannot use custom properties.";
    else if (data.css.properties.includes(property)) text = `Yes: \`${property}\` is on the list.`;
    else if (legalShorthandProperty(property)) {
      const word = data.css.shorthandProperties.find((w) => property.includes(w));
      text = `Yes: AO3 accepts any property name containing \`${word}\`. Whether browsers know it is another matter.`;
    } else if (legalProperty(property)) text = `Yes: a vendor-prefixed version of a listed property.`;
    else {
      const alternative = ALTERNATIVES[property]?.text;
      const close = closestProperty(property);
      text = `No, \`${property}\` is rejected. ${alternative ?? (close ? `Did you mean \`${close}\`?` : "")}`;
    }
    answer.replaceChildren(...rich(text));
  });
  return h("div", { class: "field" }, h("label", { for: "property-search" }, "Is this property allowed?"), input, answer);
}

export function renderGuide(root, repository) {
  const { css, html, limits } = data;
  const sections = [
    ["processing", "How AO3 processes your skin", [
      items([
        "Your CSS first goes through the same text cleaner as every form field: anything that looks like an HTML tag is removed.",
        "Comments are stripped. `@import` is removed.",
        "Every selector gets `#workskin` in front, unless it already starts with it. So skins only affect the work, never the rest of the page.",
        "Property names are lowercased. If a property repeats within a rule, the last one wins, unless an earlier one is `!important`.",
        "One single error means the whole skin is not saved.",
        `A skin may be up to ${limits.content.toLocaleString("en-US")} characters. What AO3 stores is the cleaned version shown under “CSS AO3 will store”.`,
      ]),
    ]],
    ["not-allowed", "What is not allowed, and what to do instead", [
      h("div", { class: "table-wrap" },
        h("table", {},
          h("thead", {}, h("tr", {}, ["Banned", "Why", "Instead"].map((t) => h("th", { scope: "col" }, t)))),
          h("tbody", {}, NOT_ALLOWED.map(([what, why, instead]) =>
            h("tr", {}, h("th", { scope: "row" }, rich(what)), h("td", {}, rich(why)), h("td", {}, rich(instead))))))),
    ]],
    ["allowed", "Allowed properties and values", [
      propertySearch(),
      h("h4", { class: "heading" }, "The “contains a word” rule"),
      h("p", {}, rich(`A property is accepted if its name contains any of these ${css.shorthandProperties.length} words, anywhere: `), code(css.shorthandProperties), "."),
      h("p", {}, rich("So `grid-template-columns` and `column-gap` pass (they contain “column”), as do `text-shadow` and `border-radius`. `gap` and `grid-area` contain none of them and fail.")),
      h("h4", { class: "heading" }, `Listed properties (${css.properties.length})`),
      h("p", { class: "code-list" }, code(css.properties)),
      h("p", {}, "Vendor-prefixed versions (", code(["-moz-", "-ms-", "-o-", "-webkit-"]), ") of listed properties are accepted too."),
      h("h4", { class: "heading" }, "Values"),
      items([
        "Words, hex colours, `rgb()`, `rgba()`, `hsl()`, `hsla()`, and numbers with `px`, `em`, `ex`, `%`, `pt`, `pc`, `cm`, `mm`, `in`, `deg`, `s`. Other units such as `fr` pass because the number and the letters are read separately.",
        "`scale()`, `translate()`, `skew()`, `rotate()`, `matrix()`, `rect()`, filter functions, `drop-shadow()` and gradients.",
        "Quotes only in `font-family` and `content`. `font` with a quoted family name is rejected.",
        `\`url()\` only in ${css.urlProperties.map((p) => `\`${p}\``).join(", ")}, for ${css.externalUrlExtensions.map((e) => `\`.${e}\``).join(", ")} files, with a path after the domain, and an older list of domain endings (no \`.dev\`, \`.app\` or \`.xyz\`).`,
        "`content` takes one quoted string, one image `url()`, or `none`.",
        "`!important` is always allowed.",
      ]),
    ]],
    ["html", "HTML allowed in works", [
      h("h4", { class: "heading" }, "Tags"),
      h("p", { class: "code-list" }, code([...html.elements, "audio", "video", "source", "track"])),
      h("h4", { class: "heading" }, "Attributes"),
      h("p", {}, "On any tag: ", code(html.attributes.all), rich(". `class` works in chapter text, notes and end notes, but not in summaries.")),
      items(Object.entries(html.attributes).filter(([tag]) => tag !== "all").map(([tag, list]) => `\`${tag}\`: ${list.map((a) => `\`${a}\``).join(", ")}`)),
      items([
        "Class names must start with a letter, have at least two characters, and use only letters, digits, `-` and `_`.",
        `Links may use ${html.protocols.a.href.filter((p) => p !== ":relative").join(", ")} or relative addresses. Images need ${html.protocols.img.src.join(" or ")}; relative image paths are made absolute.`,
        `Embeds (\`iframe\`, \`embed\`) are kept only in chapter text and only from: ${html.embeds.sources.map((s) => s.name).join(", ")}.`,
        `Summaries are limited to ${limits.summary.toLocaleString("en-US")} characters, notes to ${limits.notes.toLocaleString("en-US")}, chapters to ${limits.content.toLocaleString("en-US")}.`,
        "A single line break becomes `<br>`, a blank line starts a new paragraph.",
      ]),
    ]],
    ["practices", "Good practices", [items(PRACTICES), h("h4", { class: "heading" }, "Applying a work skin on AO3"), items(APPLY, "ol")]],
    ["differences", "Known differences and reporting a mismatch", [
      items([
        "AO3 stops checking a very complicated value after one second and rejects it. This tool has no time limit, so a pathological value could pass here and fail there.",
        "The preview has no AO3 header, comments or buttons, and remote files load only if you ask.",
        "Fonts depend on the device, so line breaks may differ.",
        "The rules come from the public source code; the live site may be newer or configured differently.",
      ]),
      repository && h("p", {}, "Found a mismatch? ", h("a", { href: `${repository}/${ISSUES_URL}` }, "Report it"), " with your CSS and the exact AO3 message."),
      h("p", {}, "Source of the rules: ", h("a", { href: `${REPO}/tree/${data.source.commit}` }, "otwarchive at this commit"), "."),
    ]],
  ];

  root.append(
    h("nav", { "aria-label": "Guide contents" },
      h("ol", { class: "toc" }, sections.map(([id, title]) =>
        h("li", {}, h("a", { href: `#guide-${id}`, onclick: () => (document.getElementById(`guide-${id}`).open = true) }, title))))),
    ...sections.map(([id, title, content], index) =>
      h("details", { id: `guide-${id}`, open: index === 0 }, h("summary", {}, h("h3", { class: "heading" }, title)), ...content)),
  );
}
