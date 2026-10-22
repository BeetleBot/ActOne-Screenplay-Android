import { useEffect, useRef } from "react";
import type { EditorView } from "@codemirror/view";
import type { Text } from "@codemirror/state";
import { Icon } from "../Icons";
import { parkSelection, type SelectionRange } from "./activityModel";
import "./activityPages.css";

export interface SelectionMenuState {
  x: number;
  y: number;
  range: SelectionRange;
  doc: Text;
  view: EditorView;
}

/** Bridge Android's existing Cut/Copy selection toolbar to CodeMirror's source positions. */
export function installSelectionActions(view: EditorView, openMenu: (state: SelectionMenuState) => void): () => void {
  const target = window as Window & { __actoneParkingSelection?: (action: string) => boolean };
  let cached: { range: SelectionRange; doc: Text } | null = null;
  const available = () => !view.composing && !view.state.readOnly && !view.dom.closest("[inert]") && view.dom.isConnected;
  const selection = (): SelectionRange | null => {
    if (!available()) return null;
    const native = view.dom.ownerDocument.getSelection();
    if (native && !native.isCollapsed && native.anchorNode && native.focusNode &&
        view.contentDOM.contains(native.anchorNode) && view.contentDOM.contains(native.focusNode)) {
      try {
        const anchor = view.posAtDOM(native.anchorNode, native.anchorOffset);
        const head = view.posAtDOM(native.focusNode, native.focusOffset);
        return { from: Math.min(anchor, head), to: Math.max(anchor, head) };
      } catch { return null; }
    }
    if (!view.hasFocus) return null;
    return view.state.selection.main.empty ? null : view.state.selection.main;
  };
  const bridge = (action: string) => {
    const range = selection();
    if (range && view.state.sliceDoc(range.from, range.to).trim()) cached = { range, doc: view.state.doc };
    if (action === "available") return Boolean(range && view.state.sliceDoc(range.from, range.to).trim());
    if (action !== "park" || !available()) return false;
    const snapshot = range ? { range, doc: view.state.doc } : cached;
    if (!snapshot || snapshot.doc !== view.state.doc) return false;
    const parked = parkSelection(view, snapshot.range);
    cached = null;
    return parked;
  };
  target.__actoneParkingSelection = bridge;
  const contextMenu = (event: MouseEvent) => {
    // Android keeps its native selection toolbar and adds the item there.
    if ("__TAURI_INTERNALS__" in window) return;
    const range = selection();
    if (!range || !view.state.sliceDoc(range.from, range.to).trim()) return;
    event.preventDefault();
    openMenu({ x: event.clientX, y: event.clientY, range, doc: view.state.doc, view });
  };
  view.contentDOM.addEventListener("contextmenu", contextMenu);
  return () => {
    if (target.__actoneParkingSelection === bridge) delete target.__actoneParkingSelection;
    cached = null;
    view.contentDOM.removeEventListener("contextmenu", contextMenu);
  };
}

export function SelectionContextMenu({ menu, onClose }: { menu: SelectionMenuState; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss = (event: Event) => { if (!root.current?.contains(event.target as Node)) onClose(); };
    const back = (event: Event) => { event.preventDefault(); onClose(); };
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("actone:back-pressed", back);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("actone:back-pressed", back);
    };
  }, [onClose]);
  return <div ref={root} role="menu" aria-label="Selected text actions" className="selection-context-menu"
    style={{ left: Math.max(8, Math.min(menu.x, window.innerWidth - 208)), top: Math.max(8, Math.min(menu.y, window.innerHeight - 64)) }}>
    <button type="button" role="menuitem" onPointerDown={(event) => event.preventDefault()} onClick={() => {
      if (menu.view.state.doc === menu.doc) parkSelection(menu.view, menu.range);
      onClose();
    }}><Icon name="parking" size={20} />Add to parking</button>
  </div>;
}
