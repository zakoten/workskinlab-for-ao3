/** Tiny element builder. Text is always inserted as text, never as HTML. */
export function h(tag, props = {}, ...children) {
  const element = (props.doc ?? document).createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "doc" || value === undefined || value === false) continue;
    if (key.startsWith("on")) element.addEventListener(key.slice(2), value);
    else element.setAttribute(key, value === true ? "" : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== false && child !== undefined));
  return element;
}

/** Renders `backticked` words as <code>. */
export const rich = (text) =>
  text.split(/`([^`]+)`/).map((part, index) => (index % 2 ? h("code", {}, part) : part));
