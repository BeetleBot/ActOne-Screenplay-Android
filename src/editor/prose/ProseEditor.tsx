import { markdown, markdownLanguage, insertNewlineContinueMarkup } from "@codemirror/lang-markdown";
import { treeGrowthEffect } from "./tree-progress";
import { tables, tabNavigation } from "./table-widget";
import { StateField } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import { Decoration, WidgetType, EditorView, keymap, type DecorationSet } from "@codemirror/view";
import { inlinePreview, handleMarkdownEnter } from "./inline-preview";
import { formatSelection } from "../touchCommands";
import "./prose.css";

function openProseLink(url: string) {
  if (/^(https?:|mailto:)/i.test(url)) window.open(url, "_blank", "noopener,noreferrer");
}

export function proseExtensions(preview: boolean) {
  return [markdown({ base: markdownLanguage }), keymap.of([{ key: "Mod-b", run: (view) => { formatProse(view, "**"); return true; } }, { key: "Mod-i", run: (view) => { formatProse(view, "*"); return true; } }]), ...(preview ? [inlinePreview({ onLinkClick: openProseLink }), tablePreview, tables({ onLinkClick: openProseLink })] : [])];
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

/** Keep Markdown as source of truth. Tap a preview cell to edit its source. */
class ProseTableWidget extends WidgetType {
  constructor(readonly source: string, readonly from: number) { super(); }
  eq(other: ProseTableWidget) { return this.source === other.source && this.from === other.from; }
  toDOM(view: EditorView) {
    const wrap = document.createElement("div");
    wrap.className = "mobile-prose-table";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Markdown table. Tap a cell to edit.");
    const table = document.createElement("table");
    let offset = this.from;
    this.source.split("\n").forEach((line, row) => {
      if (row === 1 && /^\s*\|?\s*:?-/.test(line)) { offset += line.length + 1; return; }
      const tr = document.createElement("tr");
      const start = line.startsWith("|") ? 1 : 0;
      const end = line.endsWith("|") ? line.length - 1 : line.length;
      const parts = line.slice(start, end).split(/(?<!\\)\|/);
      let column = start;
      parts.forEach((part) => {
        const cell = document.createElement(row === 0 ? "th" : "td");
        cell.textContent = part.trim().replace(/\\\|/g, "|");
        cell.tabIndex = 0;
        const position = offset + column;
        const edit = () => { view.dispatch({ selection: { anchor: Math.min(position, view.state.doc.length) }, scrollIntoView: true }); view.focus(); };
        cell.addEventListener("click", edit);
        cell.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); edit(); } });
        tr.appendChild(cell); column += part.length + 1;
      });
      table.appendChild(tr); offset += line.length + 1;
    });
    wrap.appendChild(table); return wrap;
  }
  ignoreEvent() { return true; }
}

const tablePreview = StateField.define<DecorationSet>({
  create: (state) => buildTablePreview(state),
  update: (value, transaction) => transaction.docChanged || transaction.selection || transaction.effects.some((effect) => effect.is(treeGrowthEffect)) || syntaxTree(transaction.startState) !== syntaxTree(transaction.state)
    ? buildTablePreview(transaction.state) : value,
  provide: (field) => EditorView.decorations.from(field),
});

function buildTablePreview(state: import("@codemirror/state").EditorState): DecorationSet {
  const ranges: import("@codemirror/state").Range<Decoration>[] = [];
  syntaxTree(state).iterate({ enter(node) {
    if (node.name !== "Table") return;
    const active = state.selection.ranges.some((range) => range.from <= node.to && range.to >= node.from);
    if (!active) ranges.push(Decoration.replace({ widget: new ProseTableWidget(state.sliceDoc(node.from, node.to), node.from), block: true }).range(node.from, node.to));
    else for (let n = state.doc.lineAt(node.from).number; n <= state.doc.lineAt(node.to).number; n++) {
      ranges.push(Decoration.line({ class: "mobile-prose-table-source" }).range(state.doc.line(n).from));
    }
    return false;
  } });
  return Decoration.set(ranges, true);
}
