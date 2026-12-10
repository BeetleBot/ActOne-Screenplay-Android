import { markdown, markdownLanguage, insertNewlineContinueMarkup } from "@codemirror/lang-markdown";
import { tables, tabNavigation } from "./table-widget";
import { EditorView, keymap } from "@codemirror/view";
import { inlinePreview, handleMarkdownEnter } from "./inline-preview";
import { proseImagesField, proseMedia, setProseImages } from "./prose-media";
import { formatSelection } from "../touchCommands";
import "./prose.css";

export { setProseImages };

function openProseLink(url: string) {
  if (/^(https?:|mailto:)/i.test(url)) window.open(url, "_blank", "noopener,noreferrer");
}

export function proseExtensions(preview: boolean) {
  return [
    markdown({ base: markdownLanguage }),
    proseImagesField,
    keymap.of([
      { key: "Mod-b", run: (view) => { formatProse(view, "**"); return true; } },
      { key: "Mod-i", run: (view) => { formatProse(view, "*"); return true; } },
    ]),
    ...(preview ? [inlinePreview({ onLinkClick: openProseLink }), proseMedia, tables({ onLinkClick: openProseLink })] : []),
  ];
}

export function formatProse(view: EditorView, format: string) {
  if (view.composing) return;
  if (format === "table") {
    const { from, to } = view.state.selection.main;
    const table = "\n| Column 1 | Column 2 |\n| --- | --- |\n|  |  |\n";
    view.dispatch({ changes: { from, to, insert: table }, selection: { anchor: from + 3 }, userEvent: "input" });
    view.focus(); return;
  }
  if (format === "addRow" || format === "addColumn") {
    const line = view.state.doc.lineAt(view.state.selection.main.head);
    if (!line.text.includes("|")) return;
    let first = line.number, last = line.number;
    while (first > 1 && view.state.doc.line(first - 1).text.includes("|")) first--;
    while (last < view.state.doc.lines && view.state.doc.line(last + 1).text.includes("|")) last++;
    if (format === "addRow") {
      const end = view.state.doc.line(last).to;
      const columns = Math.max(1, view.state.doc.line(first).text.split(/(?<!\\)\|/).length - 2);
      view.dispatch({ changes: { from: end, insert: "\n|" + "  |".repeat(columns) }, selection: { anchor: end + 2 }, userEvent: "input" });
    } else {
      const changes = [];
      for (let n = first; n <= last; n++) {
        const row = view.state.doc.line(n);
        changes.push({ from: row.to, insert: n === first + 1 ? " --- |" : "  |" });
      }
      view.dispatch({ changes, userEvent: "input" });
    }
    view.focus(); return;
  }
  if (format === "nextCell" || format === "previousCell") {
    tabNavigation(format === "nextCell" ? 1 : -1)(view);
    view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { x: "nearest", y: "nearest" }) });
    view.focus(); return;
  }
  if (["**", "*", "`", "~~", "=="].includes(format)) { formatSelection(view, format); return; }
  if (format === "link") {
    const { from, to } = view.state.selection.main;
    const label = view.state.sliceDoc(from, to) || "link text";
    view.dispatch({ changes: { from, to, insert: `[${label}](https://)` }, selection: { anchor: from + label.length + 3, head: from + label.length + 11 }, userEvent: "input" });
  } else {
    const { from, to } = view.state.selection.main;
    const start = view.state.doc.lineAt(from).from;
    const last = view.state.doc.lineAt(to > from && view.state.doc.lineAt(to).from === to ? to - 1 : to).number;
    const changes = [];
    for (let n = view.state.doc.lineAt(from).number; n <= last; n++) {
      const line = view.state.doc.line(n);
      changes.push({ from: line.from, insert: format });
    }
    view.dispatch({ changes, selection: { anchor: start + format.length }, userEvent: "input" });
  }
  view.focus();
}

export function proseSoftwareEnter(view: EditorView, event: InputEvent): boolean {
  if (view.composing || event.isComposing || !["insertParagraph", "insertLineBreak"].includes(event.inputType)) return false;
  const handled = handleMarkdownEnter(view) || insertNewlineContinueMarkup(view);
  if (handled) event.preventDefault();
  return handled;
}
