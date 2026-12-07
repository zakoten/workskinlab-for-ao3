// Renders the work page inside a same-origin about:blank iframe, using AO3's
// own stylesheets and the DOM structure of otwarchive's work views.
import siteCss from "../vendor-css/site.css?raw";
import reversiCss from "../vendor-css/reversi.css?raw";
import { h } from "./dom.js";

const list = (text) => text.split(",").map((item) => item.trim()).filter(Boolean);

export const WIDTHS = { desktop: 1280, tablet: 768, phone: 390 };

export function createPreview({ frame, stage, readout }) {
  let width = "fit";
  let custom = 600;
  let last = null;

  /** The iframe keeps its real width and is scaled down if the pane is narrower. */
  function fit() {
    const available = stage.clientWidth;
    const height = stage.clientHeight;
    if (!available || !height) return;
    const wanted = width === "fit" ? available : width === "custom" ? custom : WIDTHS[width];
    const scale = Math.min(1, available / wanted);
    frame.style.width = `${wanted}px`;
    frame.style.height = `${height / scale}px`;
    frame.style.transform = `scale(${scale})`;
    frame.style.left = `${Math.max(0, (available - wanted * scale) / 2)}px`;
    readout.textContent = `${Math.round(wanted)} px${scale < 1 ? ` (shown at ${Math.round(scale * 100)}%)` : ""}`;
  }
  new ResizeObserver(fit).observe(stage);

  function render(model) {
    last = model;
    const doc = frame.contentDocument;
    if (!doc) return;
    const scroll = doc.documentElement?.scrollTop ?? 0;
    const e = (tag, props = {}, ...children) => h(tag, { ...props, doc }, ...children);

    /** Sanitized HTML as nodes, with a second, defensive clean. */
    const user = (htmlText) => {
      const template = doc.createElement("template");
      template.innerHTML = htmlText;
      const content = template.content;
      for (const node of content.querySelectorAll("script, style, object, base, meta, link")) node.remove();
      for (const node of content.querySelectorAll("*")) {
        for (const { name } of [...node.attributes]) {
          if (name.startsWith("on") || name === "srcdoc" || name === "style") node.removeAttribute(name);
        }
        if (!model.remote && node.matches("img, audio, video, source, track")) {
          node.removeAttribute("src");
          node.removeAttribute("poster");
        }
      }
      for (const node of content.querySelectorAll("iframe, embed")) {
        if (!model.remote) node.replaceWith(e("p", {}, `[Embed hidden: turn on “Load remote files” to see ${node.getAttribute("src") ?? "it"}]`));
        else node.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      }
      return content;
    };
    const offline = (css) => (model.remote ? css : css.replace(/url\(\s*(["']?)https?:[^)]*\)/gi, "none"));

    const m = model.meta;
    const f = model.fields;
    const module = (title, htmlText, className, extra = {}) =>
      htmlText &&
      e("div", { class: `${className} module`, ...extra },
        e("h3", { class: "heading" }, title),
        e("blockquote", { class: "userstuff" }, user(htmlText)));
    const link = (text) => e("a", { href: "#" }, text);

    const tagRow = (className, label, text, plural = `${label}s`) => {
      const tags = list(text);
      if (!tags.length) return null;
      return [
        e("dt", { class: `${className} tags` }, `${tags.length > 1 ? plural : label}:`),
        e("dd", { class: `${className} tags` },
          e("ul", { class: "commas" }, tags.map((tag) => e("li", {}, e("a", { class: "tag", href: "#" }, tag))))),
      ];
    };
    const stat = (name, label, value) => [e("dt", { class: name }, label), e("dd", { class: name }, String(value))];
    const chapterNumber = Math.max(1, Number(m.chapterNumber) || 1);

    const meta = e("div", { class: "wrapper" },
      e("dl", { class: "work meta group" },
        tagRow("rating", "Rating", m.rating, "Rating"),
        tagRow("warning", "Archive Warning", m.warnings),
        tagRow("category", "Category", m.category, "Categories"),
        tagRow("fandom", "Fandom", m.fandoms),
        tagRow("relationship", "Relationship", m.relationships),
        tagRow("character", "Character", m.characters),
        tagRow("freeform", "Additional Tags", m.tags, "Additional Tags"),
        m.language && [e("dt", { class: "language" }, "Language:"), e("dd", { class: "language" }, m.language)],
        m.seriesName && [
          e("dt", { class: "series" }, "Series:"),
          e("dd", { class: "series" }, e("span", { class: "series" }, e("span", { class: "position" }, `Part ${m.seriesPart} of `, link(m.seriesName)))),
        ],
        e("dt", { class: "stats" }, "Stats:"),
        e("dd", { class: "stats" },
          e("dl", { class: "stats" },
            stat("published", "Published:", m.published),
            stat("words", "Words:", model.words.toLocaleString("en-US")),
            stat("chapters", "Chapters:", m.multiChapter ? `${chapterNumber}/?` : "1/1")))));

    const associations = m.recipient.trim() && e("ul", { class: "associations" }, e("li", {}, "For ", link(m.recipient.trim()), "."));
    const notes = (associations || f.notes || f.endnotes) &&
      e("div", { class: "notes module" },
        e("h3", { class: "heading" }, "Notes:"),
        associations,
        f.notes && e("blockquote", { class: "userstuff" }, user(f.notes)),
        f.endnotes && e("p", { class: "jump" }, "(See the end of the work for ", link(f.notes ? "more notes" : "notes"), ".)"));

    const showPreface = !m.multiChapter || chapterNumber === 1;
    const authors = list(m.authors);
    const preface = e("div", { class: "preface group" },
      e("h2", { class: "title heading" }, model.title),
      e("h3", { class: "byline heading" }, authors.flatMap((name, i) => [i ? ", " : "", link(name)])),
      showPreface && module("Summary:", f.summary, "summary"),
      showPreface && notes);

    let chapters;
    if (m.multiChapter) {
      const title = model.chapterTitle;
      chapters = e("div", { class: "chapter", id: `chapter-${chapterNumber}` },
        e("div", { class: "chapter preface group" },
          e("h3", { class: "title" }, link(`Chapter ${chapterNumber}`), title ? `: ${title}` : ""),
          module("Summary:", f.chapterSummary, "summary", { id: "summary" }),
          module("Notes:", f.chapterNotes, "notes", { id: "notes" })),
        e("div", { class: "userstuff module", role: "article" },
          e("h3", { class: "landmark heading", id: "work" }, "Chapter Text"),
          user(f.content)),
        f.chapterEndnotes &&
          e("div", { class: "chapter preface group" },
            module("Notes:", f.chapterEndnotes, "end notes", { id: `chapter_${chapterNumber}_endnotes` })));
    } else {
      chapters = [
        e("h3", { class: "landmark heading", id: "work" }, "Work Text:"),
        e("div", { class: "userstuff" }, user(f.content)),
      ];
    }

    const afterword = (f.endnotes || m.seriesName) &&
      e("div", { class: "afterword preface group" },
        module("Notes:", f.endnotes, "end notes", { id: "work_endnotes" }),
        m.seriesName &&
          e("div", { id: "series", class: "series module" },
            e("h3", { class: "heading" }, "Series this work belongs to:"),
            e("ul", {}, e("li", {}, `Part ${m.seriesPart} of the `, link(m.seriesName), " series"))));

    const style = (css) => e("style", {}, css);
    doc.head.replaceChildren(
      e("meta", { charset: "utf-8" }),
      e("base", { target: "_blank" }),
      style(siteCss),
      style(model.siteSkin === "reversi" ? reversiCss : ""),
      // The preview page has no AO3 header, so give the top a little room.
      style("#main { padding-top: 1em; }"),
    );
    doc.documentElement.lang = "en";
    doc.body.className = "logged-out";
    doc.body.replaceChildren(
      e("div", { id: "outer", class: "wrapper" },
        e("div", { id: "inner", class: "wrapper" },
          e("div", { id: "main", class: "works-show region", role: "main" },
            e("div", { class: "work" },
              meta,
              e("div", { id: "work-skin", class: "wrapper" },
                model.hideSkin ? null : style(offline(model.css)),
                e("div", { id: "workskin" }, preface, e("div", { id: "chapters", role: "article" }, chapters), afterword)))))),
    );
    doc.documentElement.scrollTop = scroll;
  }

  frame.addEventListener("load", () => last && render(last));

  return {
    render,
    setWidth(name, pixels) {
      width = name;
      custom = Math.min(2560, Math.max(240, Number(pixels) || 600));
      fit();
    },
  };
}
