// A tiny mutable DOM over parse5, with the same operations and serialisation as
// Nokogiri::HTML5. parse5 runs in the browser and in Node, so tests exercise
// exactly the code the app runs.
import { defaultTreeAdapter, html, parseFragment } from "parse5";

const VOID = new Set(
  "area base basefont bgsound br col embed frame hr img input keygen link meta param source track wbr".split(" "),
);
const RAW_TEXT = new Set("iframe noembed noframes plaintext script style xmp".split(" "));
const KEEPS_NEWLINE = new Set(["pre", "textarea", "listing"]);

export class Node {
  constructor(type, name, value = "") {
    this.type = type; // "element" | "text" | "comment" | "fragment"
    this.name = name;
    this.value = value;
    this.attrs = new Map();
    this.children = [];
    this.parent = null;
  }

  static element(name, attrs = []) {
    const node = new Node("element", name);
    for (const [key, value] of attrs) node.attrs.set(key, value);
    return node;
  }

  static text(value) {
    return new Node("text", "text", value);
  }

  get index() {
    return this.parent.children.indexOf(this);
  }
  get previous() {
    return this.parent?.children[this.index - 1] ?? null;
  }
  get next() {
    return this.parent?.children[this.index + 1] ?? null;
  }

  unlink() {
    if (this.parent) {
      this.parent.children.splice(this.index, 1);
      this.parent = null;
    }
    return this;
  }

  insert(index, nodes) {
    for (const node of nodes) node.parent = this;
    this.children.splice(index, 0, ...nodes);
  }

  append(...nodes) {
    for (const node of nodes) node.unlink();
    this.insert(this.children.length, nodes);
  }

  before(...nodes) {
    for (const node of nodes) node.unlink();
    this.parent.insert(this.index, nodes);
  }

  after(...nodes) {
    for (const node of nodes) node.unlink();
    this.parent.insert(this.index + 1, nodes);
  }
}

function convert(source) {
  if (source.nodeName === "#text") return Node.text(source.value);
  if (source.nodeName === "#comment") return new Node("comment", "comment", source.data);
  const node = source.tagName ? Node.element(source.tagName) : new Node("fragment", "#document-fragment");
  for (const { name, prefix, value } of source.attrs ?? []) {
    node.attrs.set(prefix ? `${prefix}:${name}` : name, value);
  }
  return node;
}

/** Parses an HTML fragment in a <body> context. Iterative: input may be deeply nested. */
export function parse(text) {
  const context = defaultTreeAdapter.createElement("body", html.NS.HTML, []);
  const source = parseFragment(context, text, { scriptingEnabled: false });
  const root = convert(source);
  const queue = [[source, root]];
  while (queue.length) {
    const [from, to] = queue.pop();
    for (const child of (from.content ?? from).childNodes ?? []) {
      if (child.nodeName === "#documentType") continue;
      const node = convert(child);
      node.parent = to;
      to.children.push(node);
      queue.push([child, node]);
    }
  }
  return root;
}

export const escapeText = (text) =>
  text.replaceAll("&", "&amp;").replaceAll(" ", "&nbsp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const escapeAttribute = (text) =>
  text.replaceAll("&", "&amp;").replaceAll(" ", "&nbsp;").replaceAll('"', "&quot;");

/** Serialises nodes the way Nokogiri's to_html does. */
export function serialize(nodes, { preserveNewline = false } = {}) {
  let out = "";
  const stack = [...nodes].reverse();
  while (stack.length) {
    const node = stack.pop();
    if (typeof node === "string") {
      out += node;
    } else if (node.type === "text") {
      const raw = node.parent?.type === "element" && RAW_TEXT.has(node.parent.name);
      out += raw ? node.value : escapeText(node.value);
    } else if (node.type === "comment") {
      out += `<!--${node.value}-->`;
    } else if (node.type === "fragment") {
      stack.push(...[...node.children].reverse());
    } else {
      out += `<${node.name}`;
      for (const [key, value] of node.attrs) out += ` ${key}="${escapeAttribute(value)}"`;
      out += ">";
      if (VOID.has(node.name)) continue;
      if (preserveNewline && KEEPS_NEWLINE.has(node.name) && node.children[0]?.value?.startsWith("\n")) out += "\n";
      stack.push(`</${node.name}>`);
      stack.push(...[...node.children].reverse());
    }
  }
  return out;
}
