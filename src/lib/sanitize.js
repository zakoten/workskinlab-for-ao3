// Port of the parts of the sanitize gem (6.1.0) that AO3 uses, with otwarchive's
// configuration and transformers. Every change can be recorded in `report`.
import { data, isBlank, strip } from "./ruby.js";

const { html } = data;

// Sanitize::Config::DEFAULT[:whitespace_elements]
const WHITESPACE = new Set(
  ("address article aside blockquote br dd div dl dt footer h1 h2 h3 h4 h5 h6 header hgroup hr li nav ol p pre " +
    "section ul").split(" "),
);
const REMOVE_CONTENTS = new Set(html.removeContents);
const PROTOCOL = /^\s*([^/#]*?)(?::|&#0*58|&#x0*3a)/i;
const UNSUITABLE =
  /[\u0001-\u0008\u000b\u000e-\u001f\u007f-\u009f﷐-﷯￾￿]|[\u{1fffe}\u{1ffff}\u{2fffe}\u{2ffff}\u{3fffe}\u{3ffff}\u{4fffe}\u{4ffff}\u{5fffe}\u{5ffff}\u{6fffe}\u{6ffff}\u{7fffe}\u{7ffff}\u{8fffe}\u{8ffff}\u{9fffe}\u{9ffff}\u{afffe}\u{affff}\u{bfffe}\u{bffff}\u{cfffe}\u{cffff}\u{dfffe}\u{dffff}\u{efffe}\u{effff}\u{ffffe}\u{fffff}\u{10fffe}\u{10ffff}]/gu;

export const preprocess = (text) => text.replace(UNSUITABLE, "");

function config({ elements = [], attributes = {}, protocols = {}, addAttributes = {} }) {
  const all = attributes.all ?? [];
  const perElement = new Map(
    Object.entries(attributes)
      .filter(([name]) => name !== "all")
      .map(([name, list]) => [name, new Set([...list, ...all])]),
  );
  return {
    elements: new Set(elements),
    all: attributes.all ? new Set(all) : null,
    perElement,
    protocols,
    addAttributes,
    removeContents: REMOVE_CONTENTS,
  };
}

/** Strips every tag: used by AO3 for plain-text parameters, including CSS. */
export const PLAIN = config({});
export const ARCHIVE = config(html);
export const CSS_ALLOWED = config({
  ...html,
  attributes: { ...html.attributes, all: [...html.attributes.all, "class"] },
});

const MEDIA = config({
  elements: ["audio", "video", "source", "track", ...html.elements],
  attributes: { ...html.attributes, ...html.media.attributes },
  protocols: { ...html.protocols, ...html.media.protocols },
  addAttributes: { ...html.addAttributes, ...html.media.addAttributes },
});

const IFRAME_ATTRIBUTES = ["allow", "allowfullscreen", "frameborder", "height", "src", "title", "class", "type", "width"];
const EMBED_ATTRIBUTES = ["allowfullscreen", "height", "src", "type", "width"];
const EMBEDS = html.embeds.sources.map(({ name, pattern }) => ({ name, pattern: new RegExp(pattern, "m") }));

const describe = (node) => `<${node.name}>`;

function cleanElement(node, rules, report) {
  const name = node.name.toLowerCase();

  if (!rules.elements.has(name) && node.parent) {
    const removesContent = rules.removeContents.has(name) && node.children.length > 0;
    report?.push({ type: "element", element: name, removedContent: removesContent });
    if (WHITESPACE.has(name)) {
      node.before(node.constructor.text(" "));
      if (node.children.length) node.after(node.constructor.text(" "));
    }
    if (node.children.length && !rules.removeContents.has(name)) node.before(...node.children);
    node.unlink();
    return;
  }

  const allowed = rules.perElement.get(name) ?? rules.all;
  for (const [key, value] of [...node.attrs]) {
    const attribute = key.toLowerCase();
    if (!allowed?.has(attribute)) {
      node.attrs.delete(key);
      report?.push({ type: "attribute", element: name, attribute, value });
      continue;
    }
    const protocols = rules.protocols[name]?.[attribute];
    let current = value;
    if (protocols) {
      const protocol = current.match(PROTOCOL);
      if (protocol ? !protocols.includes(protocol[1].toLowerCase()) : !protocols.includes(":relative")) {
        node.attrs.delete(key);
        report?.push({ type: "protocol", element: name, attribute, value, allowed: protocols });
        continue;
      }
      current = strip(current);
    }
    if (["action", "href", "src"].includes(attribute) || (name === "a" && attribute === "name")) {
      current = current.replaceAll(" ", "%20").replaceAll('"', "%22");
    }
    node.attrs.set(key, current);
  }

  for (const [key, value] of Object.entries(rules.addAttributes[name] ?? {})) {
    if (node.attrs.get(key) !== value) report?.push({ type: "added", element: name, attribute: key, value });
    node.attrs.set(key, value);
  }

  if (name === "iframe") for (const child of [...node.children]) child.unlink();
  if (name === "noscript") node.unlink();
}

// ---- otwarchive transformers ----

function openAttribute({ node }) {
  if (node.name === "details" && node.attrs.has("open")) node.attrs.set("open", "open");
}

// Ruby's URI.join refuses anything outside the RFC 3986 character set.
const URI_SAFE = /^(?:[A-Za-z0-9\-._~:/?#@!$&'()*+,;=]|%[0-9A-Fa-f]{2})*$/;

function relativeImagePath({ node, report }) {
  if (node.name !== "img" || !node.attrs.has("src")) return;
  const src = node.attrs.get("src");
  if (!URI_SAFE.test(src)) return;
  const scheme = src.match(/^[A-Za-z][A-Za-z0-9+.-]*(?=:)/)?.[0];
  if (scheme) {
    node.attrs.set("src", scheme.toLowerCase() + src.slice(scheme.length));
    return;
  }
  let absolute;
  try {
    absolute = src === "" ? data.appUrl : new URL(src, data.appUrl).href;
  } catch {
    return;
  }
  node.attrs.set("src", absolute);
  report?.push({ type: "absolute", element: "img", value: src, result: absolute });
}

// The parts of Addressable::URI#normalize that can change which allowed source
// a URL matches: decoding unreserved characters and resolving "." and "..".
function normalizeUrl(url) {
  const decoded = url.trim().replace(/%([0-9A-Fa-f]{2})/g, (escape, hex) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return /[A-Za-z0-9\-._~]/.test(char) ? char : escape.toUpperCase();
  });
  const end = decoded.search(/[?#]|$/);
  const segments = decoded.slice(0, end).split("/");
  const path = [];
  for (const [index, segment] of segments.entries()) {
    if (segment !== "." && segment !== "..") {
      path.push(segment);
      continue;
    }
    if (segment === ".." && path.length) {
      path.pop();
      // Going above the first segment leaves a leading slash (RFC 3986 5.2.4).
      if (!path.length) path.push("");
    }
    if (index === segments.length - 1) path.push("");
  }
  return path.join("/") + decoded.slice(end);
}

function embed({ node, allowlisted, allow, report }) {
  if (allowlisted) return;
  const name = node.name;
  const parent = node.parent;
  const inObject = name === "param" && parent?.name === "object";
  if (!inObject && name !== "embed" && name !== "iframe") return;

  const src = inObject
    ? parent.children.find((c) => c.name === "param" && c.attrs.get("name") === "movie")?.attrs.get("value")
    : node.attrs.get("src");
  if (src === undefined) return;
  const url = normalizeUrl(src.replace(/^(?:https?:)?\/\/(?:www\.)?/gim, ""));
  const source = EMBEDS.find(({ pattern }) => pattern.test(url))?.name;
  if (!source) {
    report?.push({ type: "embed", element: name, value: src, kept: false });
    return;
  }

  const flashvars = html.embeds.allowsFlashvars.includes(source);
  if (html.embeds.supportsHttps.includes(source) && !isBlank(node.attrs.get("src"))) {
    node.attrs.set("src", node.attrs.get("src").replaceAll("http:", "https:"));
    if (flashvars && !isBlank(node.attrs.get("flashvars"))) {
      node.attrs.set("flashvars", node.attrs.get("flashvars").replaceAll("http:", "https:").replaceAll("http%3A", "https%3A"));
    }
  }

  const target = inObject ? parent : node;
  sanitizeTree(
    target,
    config({
      elements: inObject ? ["embed", "object", "param"] : ["embed", "iframe"],
      attributes: inObject
        ? { embed: EMBED_ATTRIBUTES, object: ["height", "width"], param: ["name", "value"] }
        : {
            embed: [...EMBED_ATTRIBUTES, ...(flashvars ? ["wmode", "flashvars"] : [])],
            iframe: IFRAME_ATTRIBUTES,
          },
    }),
    [],
    report,
  );
  if (target.name !== "iframe") {
    target.attrs.set("allowscriptaccess", "never");
    target.attrs.set("allownetworking", "internal");
    if (!inObject && !flashvars) target.attrs.set("flashvars", "");
  } else if (!isBlank(target.attrs.get("allow"))) {
    if (target.attrs.get("allow").split(/[\s;,]+/).includes("fullscreen")) target.attrs.set("allow", "fullscreen");
    else target.attrs.delete("allow");
  }
  report?.push({ type: "embed", element: name, value: src, kept: true });
  allow(node);
  if (inObject) allow(parent);
}

function media({ node, allowlisted, allow, report }) {
  if (allowlisted || !["audio", "video", "source", "track"].includes(node.name)) return;
  sanitizeTree(node, MEDIA, [], report);
  for (const flag of ["default", "loop", "muted"]) {
    if (node.attrs.has(flag)) node.attrs.set(flag, flag);
  }
  allow(node);
}

const CLASS_NAME = new RegExp(html.classNamePattern, "m");

function userClass({ node, report }) {
  const value = node.attrs.get("class");
  if (value === undefined || isBlank(value)) return;
  const names = value.split(/[ \t\n\v\f\r]+/).filter(Boolean);
  const kept = names.filter((name) => CLASS_NAME.test(name));
  for (const name of names) {
    if (!kept.includes(name)) report?.push({ type: "class", element: node.name, value: name });
  }
  node.attrs.set("class", kept.join(" "));
}

/** The transformers HtmlCleaner#sanitize_value picks for a field. */
export function transformersFor(field) {
  const list = [openAttribute, relativeImagePath];
  if (html.fields.allowingMediaEmbeds.includes(field)) list.push(embed, media);
  if (html.fields.allowingCss.includes(field)) list.push(userClass);
  return list;
}

/** Sanitize#node!: cleans a node and its descendants in place, top-down. */
export function sanitizeTree(root, rules, transformers = [], report = null) {
  const allowlist = new Set();
  const allow = (node) => allowlist.add(node);

  const transform = (node) => {
    for (const transformer of transformers) {
      if (node.type !== "element") break;
      transformer({ node, allowlisted: allowlist.has(node), allow, report });
    }
    if (node.type === "element" && !allowlist.has(node)) cleanElement(node, rules, report);
    else if (node.type === "comment") {
      report?.push({ type: "comment" });
      node.unlink();
    }
  };

  const visit = (node, depth) => {
    transform(node);
    // Nokogiri refuses documents deeper than 400 levels.
    if (depth > 400) throw new RangeError("HTML is nested too deeply");
    let child = node.children[0] ?? null;
    while (child) {
      const previous = child.previous;
      visit(child, depth + 1);
      if (child.parent === node) child = child.next;
      else child = previous && previous.parent === node ? previous.next : (node.children[0] ?? null);
    }
  };

  visit(root, 0);
  return root;
}

export { describe };
