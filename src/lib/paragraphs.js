// Port of otwarchive's lib/paragraph_maker.rb: turns line breaks into <p> and
// <br> the way AO3 does when a work is saved.
import { Node, parse, serialize } from "./dom.js";
import { data, lstrip, rstrip } from "./ruby.js";

const SKIP = new Set(data.paragraphMaker.skip);
const WRAP = new Set(data.paragraphMaker.wrap);
const UNWRAP = new Set(data.paragraphMaker.unwrap);
const STRIP = new Set(data.paragraphMaker.stripWhitespace);

// [[:space:]] in Ruby, except nbsp (which AO3 sees as the entity "&nbsp;" here).
const SPACE = "[\\t\\n\\v\\f\\r \\u0085\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
const NEWLINES = new RegExp(`(${SPACE}*\\n${SPACE}*)`);

function traverse(node, visit) {
  visit(node);
  if (SKIP.has(node.name)) return;
  for (const child of [...node.children]) traverse(child, visit);
}

const inParagraph = (node) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === "p") return true;
  }
  return false;
};

const split = (long) => Node.element("split", long ? [["long", ""]] : []);

function stripWhitespace(root) {
  traverse(root, (node) => {
    if (node.type !== "text" || !node.parent) return;
    if (STRIP.has((node.previous ?? node.parent).name)) node.value = lstrip(node.value);
    if (STRIP.has((node.next ?? node.parent).name)) node.value = rstrip(node.value);
    if (!node.value) node.unlink();
  });
}

function splitTextAtNewlines(root) {
  traverse(root, (node) => {
    if (node.type !== "text" || !node.parent) return;
    const pieces = node.value.split(NEWLINES);
    if (pieces.length === 1) return;
    const replacements = [];
    for (const piece of pieces) {
      if (!piece) continue;
      const newlines = piece.split("\n").length - 1;
      if (newlines === 0) replacements.push(Node.text(piece));
      else if (newlines === 1) replacements.push(Node.element("br"), Node.text("\n"));
      else replacements.push(split(newlines > 2));
    }
    node.before(...replacements);
    node.unlink();
  });
}

function mergeBreaks(root) {
  traverse(root, (node) => {
    if (node.name !== "br" || !node.parent) return;
    if (node.next?.name === "br" || node.previous?.name !== "br") return;
    let count = 1;
    while (node.previous?.name === "br") {
      node.previous.unlink();
      count++;
    }
    node.before(split(count > 2));
    node.unlink();
  });
}

function wrapAll(root) {
  if (SKIP.has(root.name) || inParagraph(root) || root.name === "p") return;
  const chunks = [];
  for (const node of root.children) {
    const wrap = node.type === "text" || WRAP.has(node.name);
    if (chunks.at(-1)?.wrap === wrap) chunks.at(-1).nodes.push(node);
    else chunks.push({ wrap, nodes: [node] });
  }
  for (const { wrap, nodes } of chunks) {
    if (wrap) {
      const paragraph = Node.element("p");
      nodes[0].before(paragraph);
      paragraph.append(...nodes);
    } else {
      for (const node of nodes) wrapAll(node);
    }
  }
}

function splitParent(node) {
  const parent = node.parent;
  if (!node.previous) return parent.before(node);
  if (!node.next) return parent.after(node);
  const copy = Node.element(parent.name, parent.attrs);
  parent.after(copy);
  while (node.next) copy.append(node.next);
  parent.after(node);
}

function extractFromParagraph(node) {
  while (inParagraph(node)) splitParent(node);
}

function replaceSplits(root) {
  const found = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (node.name === "split") found.push(node);
    stack.push(...[...node.children].reverse());
  }
  for (const node of found) {
    extractFromParagraph(node);
    if (node.attrs.has("long")) {
      const blank = Node.element("p");
      blank.append(Node.text(" "));
      node.before(Node.text("\n"), blank, Node.text("\n"));
    } else {
      node.before(Node.text("\n"));
    }
    node.unlink();
  }
}

export function addParagraphs(text) {
  const root = parse(`<myroot>${text}</myroot>`).children[0];
  if (!root) return "";
  stripWhitespace(root);
  splitTextAtNewlines(root);
  mergeBreaks(root);
  wrapAll(root);
  traverse(root, (node) => {
    if (UNWRAP.has(node.name) && node.parent) extractFromParagraph(node);
  });
  replaceSplits(root);
  traverse(root, (node) => {
    if (node.name === "p" && !node.children.length) node.unlink();
  });
  return serialize(root.children);
}
