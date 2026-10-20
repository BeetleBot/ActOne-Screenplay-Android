import { useEffect, useMemo, useRef, useState } from "react";
import { Compartment, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { parseScreenplay } from "../../parser";
import { outlineMoveMapping } from "../../editor/moveOutlineBlock";
import { reconcileOutline } from "./reconcileOutline";
import { defaultNavigatorOptions, parseProseHeadings, type NavigatorOptions, type OutlineItem } from "./navigatorModel";

export interface NavigatorSession {
  options: NavigatorOptions;
  collapsed: Record<string, boolean>;
  items: OutlineItem[];
  text: string;
  scrollTop: number;
}

export function createNavigatorSession(): NavigatorSession {
  return { options: { ...defaultNavigatorOptions }, collapsed: {}, items: [], text: "", scrollTop: 0 };
}

export function useNavigatorOutline(source: string, editor: EditorView, session: NavigatorSession, prose: boolean) {
  const [options, setOptions] = useState(session.options);
  const [collapsed, setCollapsed] = useState(session.collapsed);
  const previous = useRef({ items: session.items, text: session.text });
  const move = useRef<{ after: string; mapping: Map<number, number> } | null>(null);
  useEffect(() => {
    const compartment = new Compartment();
    editor.dispatch({ effects: StateEffect.appendConfig.of(compartment.of(EditorView.updateListener.of((update) => {
      const mapping = update.transactions.length === 1 ? update.transactions[0].annotation(outlineMoveMapping) : undefined;
      if (mapping) move.current = { after: update.state.doc.toString(), mapping };
    }))) });
    return () => { editor.dispatch({ effects: compartment.reconfigure([]) }); };
  }, [editor]);

  const items = useMemo(() => {
    const mapping = move.current?.after === source ? move.current.mapping : undefined;
    const next = prose ? parseProseHeadings(source) : reconcileOutline(
      previous.current.items, parseScreenplay(source).lines,
      mapping ? (index) => mapping.get(index) ?? index : undefined,
    );
    previous.current = { items: next, text: source };
    move.current = null;
    return next;
  }, [source, prose]);

  useEffect(() => {
    session.options = options;
    session.collapsed = collapsed;
    session.items = items;
    session.text = source;
  }, [session, options, collapsed, items, source]);
  return { items, options, setOptions, collapsed, setCollapsed };
}
