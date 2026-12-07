// The "Work details" form: everything else that appears on a work page.
import { data } from "../lib/ruby.js";
import { h } from "./dom.js";

const LIMITS = data.limits;
export const HTML_FIELDS = {
  summary: { field: "summary", limit: LIMITS.summary },
  notes: { field: "notes", limit: LIMITS.notes },
  endnotes: { field: "endnotes", limit: LIMITS.notes },
  chapterSummary: { field: "summary", limit: LIMITS.summary },
  chapterNotes: { field: "notes", limit: LIMITS.notes },
  chapterEndnotes: { field: "endnotes", limit: LIMITS.notes },
};

const RATINGS = ["Not Rated", "General Audiences", "Teen And Up Audiences", "Mature", "Explicit"];

/** Fields AO3 will not post a work without (app/models/work.rb), as it names them. */
export const REQUIRED = { title: "Title", rating: "Rating", warnings: "Archive Warning", fandoms: "Fandom", language: "Language" };

const GROUPS = [
  ["The work", [
    ["title", "Work title"],
    ["authors", "Author or pseuds (comma separated)"],
    ["recipient", "For (gift recipient, optional)"],
    ["language", "Language"],
    ["published", "Published", "date"],
  ]],
  ["Tags (comma separated)", [
    ["rating", "Rating", "select", RATINGS],
    ["warnings", "Archive warnings"],
    ["category", "Category"],
    ["fandoms", "Fandoms"],
    ["relationships", "Relationships"],
    ["characters", "Characters"],
    ["tags", "Additional tags"],
  ]],
  ["Summary and notes (HTML)", [
    ["summary", "Work summary", "html"],
    ["notes", "Beginning notes", "html"],
    ["endnotes", "End notes", "html"],
  ]],
  ["Chapter", [
    ["multiChapter", "Show as a chaptered work", "checkbox"],
    ["chapterNumber", "Chapter number", "number"],
    ["chapterTitle", "Chapter title"],
    ["chapterSummary", "Chapter summary", "html"],
    ["chapterNotes", "Chapter notes", "html"],
    ["chapterEndnotes", "Chapter end notes", "html"],
  ]],
  ["Series", [
    ["seriesName", "Series name (optional)"],
    ["seriesPart", "Part", "number"],
  ]],
];

export function createDetails({ root, onChange }) {
  const inputs = new Map();
  const counters = new Map();

  root.append(h("p", { class: "required notice" }, "* Required information"));

  for (const [heading, fields] of GROUPS) {
    // AO3's form layout: a definition list of label and input pairs.
    const set = h("dl", {});
    for (const [key, label, type = "text", options] of fields) {
      const id = `meta-${key}`;
      let input;
      if (type === "html") input = h("textarea", { id, rows: "3", spellcheck: "true" });
      else if (type === "select") input = h("select", { id }, options.map((option) => h("option", {}, option)));
      else input = h("input", { id, type, min: type === "number" ? "1" : undefined });
      input.addEventListener(type === "checkbox" || type === "select" ? "change" : "input", () => {
        const value = type === "checkbox" ? input.checked : type === "number" ? Number(input.value) || 1 : input.value;
        onChange(key, value);
      });
      inputs.set(key, input);
      const counter = type === "html" ? h("p", { class: "character_counter" }) : null;
      if (counter) counters.set(key, counter);
      const required = key in REQUIRED ? "required" : undefined;
      if (required) input.setAttribute("aria-required", "true");
      set.append(
        h("dt", { class: required }, h("label", { for: id }, label, required && "*")),
        h("dd", { class: required }, input, counter),
      );
    }
    root.append(h("h4", { class: "heading" }, heading), set);
  }

  return {
    set(meta) {
      for (const [key, input] of inputs) {
        if (input.type === "checkbox") input.checked = meta[key];
        else input.value = meta[key];
      }
    },
    count(key, length, limit) {
      const counter = counters.get(key);
      counter.textContent = `${(limit - length).toLocaleString("en-US")} characters left`;
      counter.classList.toggle("error", length > limit);
    },
  };
}
