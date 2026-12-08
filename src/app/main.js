import "./theme.js";
import { countWords, sanitizeField, validateWorkSkin } from "../lib/html-cleaner.js";
import { data } from "../lib/ruby.js";
import { createDetails, HTML_FIELDS, REQUIRED } from "./details.js";
import { createEditor } from "./editors.js";
import { renderGuide } from "./guide.js";
import { PRESETS } from "./presets.js";
import { createPreview } from "./preview.js";
import { renderResults } from "./results.js";
import { exportProject, fromPreset, importProject, load, save } from "./state.js";

// Set at build time from the GitHub Actions environment (see vite.config.js).
const REPOSITORY = __REPOSITORY__;

const $ = (id) => document.getElementById(id);

let state = load();

const preview = createPreview({ frame: $("frame"), stage: $("stage"), readout: $("readout") });
const editors = {
  css: createEditor({ parent: $("editor-css"), language: "css", label: "Work skin CSS", value: state.css, onChange: (v) => update(() => (state.css = v)) }),
  content: createEditor({ parent: $("editor-content"), language: "html", label: "Chapter text HTML", value: state.content, onChange: (v) => update(() => (state.content = v)) }),
};
const details = createDetails({ root: $("details-form"), onChange: (key, value) => update(() => (state.meta[key] = value)) });

let timer;
function update(change) {
  change?.();
  clearTimeout(timer);
  timer = setTimeout(run, 250);
}

function run() {
  const saved = save(state);
  $("save-state").textContent = saved ? "Draft saved on this device" : "Could not save the draft in this browser";

  const skin = validateWorkSkin(state.css);
  const clean = (field, value, limit) => {
    try {
      const result = sanitizeField(field, value);
      const length = [...result.html].length;
      return { ...result, length, limit, tooLong: length > limit };
    } catch (error) {
      return { html: "", report: [], length: 0, limit, tooLong: false, failed: error.message };
    }
  };
  const sanitized = { content: clean("content", state.content, data.limits.content) };
  for (const [key, { field, limit }] of Object.entries(HTML_FIELDS)) {
    sanitized[key] = clean(field, state.meta[key], limit);
    details.count(key, sanitized[key].length, limit);
  }

  const counter = (id, length) => {
    $(id).textContent = `${(data.limits.content - length).toLocaleString("en-US")} characters left`;
    $(id).classList.toggle("error", length > data.limits.content);
  };
  counter("count-css", skin.length);
  counter("count-content", sanitized.content.length);

  const missing = Object.keys(REQUIRED).filter((key) => !state.meta[key].trim()).map((key) => REQUIRED[key]);
  const warned = renderResults({ skin, sanitized, missing, root: $("results"), verdict: $("verdict"), goTo });
  editors.css.mark([
    ...skin.errors.map((e) => ({ line: e.line, message: e.message, severity: "error" })),
    ...warned.map((w) => ({ line: w.line, message: w.text.replaceAll("`", ""), severity: "warning" })),
  ]);

  const fields = Object.fromEntries(Object.entries(sanitized).map(([key, result]) => [key, result.html]));
  preview.render({
    css: skin.css,
    fields,
    meta: state.meta,
    title: plain(state.meta.title),
    chapterTitle: plain(state.meta.chapterTitle),
    words: countWords(sanitized.content.html),
    hideSkin: state.view.hideSkin,
    siteSkin: state.view.siteSkin,
    remote: state.view.remote,
  });
}

/** A title as it is displayed: tags are not interpreted. */
function plain(value) {
  const text = document.createElement("textarea");
  text.innerHTML = sanitizeField("title", value).html;
  return text.value;
}

function goTo(line) {
  setView({ mode: state.view.mode === "preview" ? "side" : state.view.mode, editorsOpen: true, cssOpen: true });
  editors.css.goTo(line);
}

// ---- view settings ----

function setView(changes) {
  Object.assign(state.view, changes);
  const view = state.view;
  document.body.dataset.mode = view.mode;
  document.body.dataset.editors = view.editorsOpen ? "open" : "closed";
  $("workspace").style.setProperty("--split", `${view.split}%`);
  for (const button of document.querySelectorAll("[data-view]")) {
    const selected = button.dataset.view === view.mode;
    button.setAttribute("aria-pressed", String(selected));
    button.classList.toggle("current", selected);
  }
  $("width").value = view.width;
  $("custom-width").value = view.customWidth;
  $("custom-width-field").hidden = view.width !== "custom";
  $("hide-skin").checked = view.hideSkin;
  $("site-skin").value = view.siteSkin;
  $("remote").checked = view.remote;
  $("toggle-editors").textContent = view.editorsOpen ? "Hide editors" : "Show editors";
  $("box-css").open = view.cssOpen;
  $("box-content").open = view.contentOpen;
  preview.setWidth(view.width, view.customWidth);
  save(state);
}

const viewChange = (changes) => {
  setView(changes);
  update();
};

for (const button of document.querySelectorAll("[data-view]")) button.addEventListener("click", () => viewChange({ mode: button.dataset.view }));
$("width").addEventListener("change", (e) => viewChange({ width: e.target.value }));
$("custom-width").addEventListener("change", (e) => viewChange({ customWidth: Number(e.target.value) || 600 }));
$("hide-skin").addEventListener("change", (e) => viewChange({ hideSkin: e.target.checked }));
$("site-skin").addEventListener("change", (e) => viewChange({ siteSkin: e.target.value }));
$("remote").addEventListener("change", (e) => viewChange({ remote: e.target.checked }));
$("toggle-editors").addEventListener("click", () => viewChange({ editorsOpen: !state.view.editorsOpen }));

// Remember which editor boxes are folded.
for (const id of ["css", "content"]) {
  $(`box-${id}`).addEventListener("toggle", (e) => {
    if (e.target.open !== state.view[`${id}Open`]) setView({ [`${id}Open`]: e.target.open });
  });
}

// Draggable divider for the side-by-side view (also works with arrow keys).
const divider = $("divider");
const setSplit = (percent) => {
  const split = Math.min(75, Math.max(25, percent));
  divider.setAttribute("aria-valuenow", String(Math.round(split)));
  setView({ split });
};
divider.addEventListener("pointerdown", (start) => {
  divider.setPointerCapture(start.pointerId);
  document.body.classList.add("is-resizing");
  const box = $("workspace").getBoundingClientRect();
  const move = (event) => setSplit(((event.clientX - box.left) / box.width) * 100);
  const stop = () => {
    document.body.classList.remove("is-resizing");
    divider.removeEventListener("pointermove", move);
  };
  divider.addEventListener("pointermove", move);
  divider.addEventListener("pointerup", stop, { once: true });
  divider.addEventListener("pointercancel", stop, { once: true });
});
divider.addEventListener("keydown", (event) => {
  const step = { ArrowLeft: -3, ArrowRight: 3 }[event.key];
  if (step) setSplit(state.view.split + step);
});

// ---- projects ----

function replace(next) {
  state = next;
  editors.css.set(state.css);
  editors.content.set(state.content);
  details.set(state.meta);
  setView({});
  run();
}

$("preset").append(...PRESETS.map((p) => new Option(p.name, p.id)));
$("preset").addEventListener("change", (event) => {
  const preset = PRESETS.find((p) => p.id === event.target.value);
  event.target.value = "";
  if (preset && confirm(`Replace your current draft with “${preset.name}”? Export it first if you want to keep it.`)) {
    replace(fromPreset(preset, state.view));
  }
});
$("clear").addEventListener("click", () => {
  if (confirm("Delete the draft saved in this browser and start again from the example? Export it first if you want to keep it.")) {
    replace(fromPreset(PRESETS[1]));
  }
});
// The editors form is only there for AO3's styles: it is never sent.
document.querySelector("form.editors").addEventListener("submit", (event) => event.preventDefault());
$("export").addEventListener("click", () => exportProject(state));
$("import").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  try {
    replace(await importProject(file));
  } catch (error) {
    alert(`Could not import: ${error.message}`);
  }
});

// ---- footer and guide ----

const commit = $("commit");
commit.textContent = data.source.commit.slice(0, 10);
commit.href = `${data.source.repository}/commit/${data.source.commit}`;
$("commit-date").textContent = data.source.date;
if (REPOSITORY) $("repository").href = REPOSITORY;
else $("repository").textContent = "source code not published yet";
renderGuide($("guide-body"), REPOSITORY);

details.set(state.meta);
setView({});
run();
