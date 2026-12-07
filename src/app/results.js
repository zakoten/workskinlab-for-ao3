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

export function renderResults({ skin, sanitized, root, verdict, goTo }) {
  const warned = warnings(skin);
  const ok = skin.errors.length === 0;
  verdict.className = `verdict ${ok ? "is-ok" : "is-bad"}`;
  verdict.replaceChildren(
    h("strong", {}, ok ? "AO3 would save this skin" : `AO3 would reject this skin: ${plural(skin.errors.length, "error")}`),
    h("span", {}, warned.length ? plural(warned.length, "warning") : "No warnings"),
  );

  const lineButton = (line) => h("button", { type: "button", class: "line", onclick: () => goTo(line) }, `Line ${line}`);

  const errors = h("ol", { class: "problems" },
    skin.errors.slice(0, 200).map((error) => {
      const help = explain(error);
      return h("li", { class: "problem is-error" },
        lineButton(error.line),
        h("p", { class: "ao3-message" }, error.message),
        help.text && h("p", {}, rich(help.text)),
        help.example && h("p", {}, "For example: ", h("code", {}, help.example)));
    }));

  const warningList = h("ul", { class: "problems" },
    warned.slice(0, 200).map(({ line, text }) => h("li", { class: "problem is-warning" }, lineButton(line), h("p", {}, rich(text)))));

  const fields = Object.entries(sanitized).filter(([, result]) => result.report.length || result.tooLong || result.failed);
  const changes = fields.map(([name, result]) =>
    h("div", { class: "field-changes" },
      h("h4", {}, FIELD_LABELS[name]),
      h("ul", {},
        result.failed && h("li", { class: "is-removed" }, `This tool could not process the field (${result.failed}). Please report it.`),
        result.tooLong && h("li", { class: "is-removed" }, `Too long: AO3 allows ${result.limit.toLocaleString("en-US")} characters here.`),
        describeChanges(result.report).map(({ level, text, count }) =>
          h("li", { class: `is-${level}` }, rich(text), count > 1 ? ` (×${count})` : "")))));

  const { unused, unstyled } = classCrossCheck(skin.rules, Object.values(sanitized).map((r) => r.html));
  const names = (list) => (list.length ? list.flatMap((name, i) => [i ? " " : "", h("code", {}, name)]) : "none");

  const copy = h("button", { type: "button", class: "button" }, "Copy");
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(skin.css);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copy failed: select the text";
    }
    setTimeout(() => (copy.textContent = "Copy"), 2000);
  });

  const section = (id, title, ...content) => h("section", { class: "result", id }, h("h3", {}, title), ...content);

  root.replaceChildren(
    section("errors", `Errors (${skin.errors.length})`,
      ok ? h("p", {}, "No errors. The preview shows your skin as AO3 would apply it.") : errors,
      !ok && h("p", { class: "note" }, "One error is enough for AO3 to refuse the whole skin. The preview shows only the lines AO3 would keep.")),
    section("warnings", `Warnings (${warned.length})`, warned.length ? warningList : h("p", {}, "Nothing suspicious.")),
    section("html", "What AO3 changes in your HTML",
      changes.length ? changes : h("p", {}, "Nothing is removed. Line breaks still become paragraphs, as on AO3.")),
    section("classes", "Class check",
      h("p", {}, "In the CSS but not in your HTML: ", names(unused)),
      h("p", {}, "In your HTML but not styled: ", names(unstyled))),
    section("stored", "CSS AO3 will store",
      !ok && h("p", { class: "note" }, "AO3 stores nothing while there are errors. This is what would remain."),
      copy,
      h("pre", { tabindex: "0" }, skin.css || "(empty)")),
  );
  return warned;
}
