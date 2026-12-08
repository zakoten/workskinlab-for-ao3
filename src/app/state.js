// The current draft: kept in localStorage, exported and imported as JSON.
import { defaultMeta, PRESETS } from "./presets.js";

const KEY = "workskin-lab:draft";

const defaultView = () => ({
  mode: "side",
  width: "fit",
  customWidth: 600,
  hideSkin: false,
  siteSkin: "default",
  remote: false,
  split: 50,
  editorsOpen: true,
  cssOpen: true,
  contentOpen: true,
});

export function fromPreset(preset, view = defaultView()) {
  return { css: preset.css, content: preset.content, meta: defaultMeta(), view };
}

/** Accepts only known keys with the expected types, so a bad file cannot break the app. */
export function normalise(input) {
  const base = fromPreset(PRESETS[1]);
  if (!input || typeof input !== "object") return base;
  const merge = (target, source) => {
    for (const key of Object.keys(target)) {
      if (typeof source?.[key] === typeof target[key]) target[key] = source[key];
    }
    return target;
  };
  return {
    css: typeof input.css === "string" ? input.css : base.css,
    content: typeof input.content === "string" ? input.content : base.content,
    meta: merge(base.meta, input.meta),
    view: merge(base.view, input.view),
  };
}

export function load() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return normalise(JSON.parse(saved));
  } catch {
    // Private mode or damaged data: start fresh.
  }
  return normalise(null);
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportProject(state) {
  const blob = new Blob([JSON.stringify({ app: "workskin-lab", version: 1, ...state }, null, 2)], {
    type: "application/json",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  const slug = state.meta.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  link.download = `${slug || "work-skin"}.workskin.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function importProject(file) {
  const parsed = JSON.parse(await file.text());
  if (typeof parsed?.css !== "string") throw new Error("This file is not a Workskin Lab project.");
  const project = normalise(parsed);
  // A file from someone else must not turn on requests to other sites.
  project.view.remote = false;
  return project;
}
