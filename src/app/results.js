// The verdict and AO3-style messages at the top, and the detail sections below.
import { classCrossCheck, describeChanges, explain, warnings } from "../lib/analysis.js";
import { h, rich } from "./dom.js";

export const FIELD_LABELS = {
  content: "Chapter text",
  summary: "Work summary",
  notes: "Beginning notes",
  endnotes: "End notes",
  chapterSummary: "Chapter summary",
  chapterNotes: "Chapter notes",
  chapterEndnotes: "Chapter end notes",
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function renderResults({ skin, sanitized, missing, root, verdict, goTo }) {
  const warned = warnings(skin);
  const ok = skin.errors.length === 0;

  const lineLink = (line) => h("a", { href: "#editor-css", onclick: (event) => (event.preventDefault(), goTo(line)) }, `Line ${line}`);

  // The wording around the messages is AO3's (error_messages_for).
  const verdictBox = ok
    ? h("div", { class: "flash notice" }, h("h4", { class: "heading" }, "AO3 would save this skin"))
    : h("div", { id: "error", class: "error" },
        h("h4", { class: "heading" }, `AO3 would reject this skin: ${plural(skin.errors.length, "error")}`),
        h("p", {}, "Sorry! We couldn't save this work skin because:"),
        h("ul", {},
          skin.errors.slice(0, 200).map((error) => {
            const help = explain(error);
            return h("li", {},
              h("p", {}, h("strong", {}, error.message)),
              h("p", {}, lineLink(error.line), ". ", help.text && rich(help.text),
                help.example && [" For example: ", h("code", {}, help.example)]));
          })));

  const warningBox = warned.length > 0 &&
    h("div", { class: "caution" },
      h("h4", {}, `${plural(warned.length, "warning")}: AO3 accepts this, but check it`),
      h("ul", {}, warned.slice(0, 200).map(({ line, text }) => h("li", {}, lineLink(line), ". ", rich(text)))));

  // About the work, not the skin, so it has its own box.
  const missingBox = missing.length > 0 &&
    h("div", { class: "caution" },
      h("ul", {}, missing.map((name) => h("li", {}, `AO3 needs a ${name} before it will post the work.`))));

  verdict.replaceChildren(...[verdictBox, warningBox, missingBox].filter(Boolean));

  const fields = Object.entries(sanitized).filter(([, result]) => result.report.length || result.tooLong || result.failed);
  const changes = fields.map(([name, result]) => [
    h("h4", { class: "heading" }, FIELD_LABELS[name]),
    h("ul", {},
      result.failed && h("li", { class: "error" }, `This tool could not process the field (${result.failed}). Please report it.`),
      result.tooLong && h("li", { class: "error" }, `Too long: AO3 allows ${result.limit.toLocaleString("en-US")} characters here.`),
      describeChanges(result.report).map(({ text, count }) => h("li", {}, rich(text), count > 1 ? ` (×${count})` : ""))),
  ]);

  const { unused, unstyled } = classCrossCheck(skin.rules, Object.values(sanitized).map((r) => r.html));
  const names = (list) => (list.length ? list.flatMap((name, i) => [i ? " " : "", h("code", {}, name)]) : "none");

  const stored = h("textarea", { id: "stored-css", readonly: true, "aria-label": "CSS AO3 will store", spellcheck: "false" }, skin.css);
  const copy = h("button", { type: "button" }, "Copy");
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(skin.css);
      copy.textContent = "Copied";
    } catch {
      stored.select();
      copy.textContent = "Press Ctrl+C to copy";
    }
    setTimeout(() => (copy.textContent = "Copy"), 2000);
  });

  const section = (id, title, ...content) =>
    h("fieldset", { id }, h("legend", {}, title), h("h3", { class: "landmark heading" }, title), ...content);

  root.replaceChildren(
    section("html", "What AO3 changes in your HTML",
      changes.length ? changes.flat() : h("p", {}, "Nothing is removed. Line breaks still become paragraphs, as on AO3.")),
    section("classes", "Class check",
      h("p", {}, "In the CSS but not in your HTML: ", names(unused)),
      h("p", {}, "In your HTML but not styled: ", names(unstyled))),
    section("stored", "CSS AO3 will store",
      !ok && h("p", {}, "AO3 stores nothing while there are errors. This is what would remain."),
      stored,
      h("p", {}, copy)),
  );
  return warned;
}
