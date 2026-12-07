import { basicSetup } from "codemirror";
import { indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";

// Colours come from CSS variables, so both themes work.
const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.tagName, tags.definitionKeyword], color: "var(--code-keyword)" },
  { tag: [tags.propertyName, tags.attributeName], color: "var(--code-property)" },
  { tag: [tags.string, tags.attributeValue], color: "var(--code-string)" },
  { tag: [tags.number, tags.unit, tags.color, tags.atom], color: "var(--code-number)" },
  { tag: [tags.className, tags.labelName], color: "var(--code-class)" },
  { tag: tags.comment, color: "var(--code-comment)", fontStyle: "italic" },
]);

export function createEditor({ parent, language, label, value, onChange }) {
  let silent = false;
  const extensions = [
    basicSetup,
    keymap.of([indentWithTab]),
    indentUnit.of("  "),
    language === "css" ? css() : html(),
    syntaxHighlighting(highlight),
    lintGutter(),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ "aria-label": `${label}. Press Escape then Tab to leave the editor.` }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged && !silent) onChange(update.state.doc.toString());
    }),
  ];
  const view = new EditorView({ parent, state: EditorState.create({ doc: value, extensions }) });

  const lineAt = (number) => view.state.doc.line(Math.min(Math.max(number, 1), view.state.doc.lines));

  return {
    set(text) {
      silent = true;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
      silent = false;
    },
    mark(problems) {
      const diagnostics = problems.map(({ line, message, severity }) => {
        const { from, to } = lineAt(line);
        return { from, to, message, severity };
      });
      view.dispatch(setDiagnostics(view.state, diagnostics.sort((a, b) => a.from - b.from)));
    },
    goTo(number) {
      const { from, to } = lineAt(number);
      view.dispatch({ selection: { anchor: from, head: to }, effects: EditorView.scrollIntoView(from, { y: "center" }) });
      view.focus();
    },
  };
}
