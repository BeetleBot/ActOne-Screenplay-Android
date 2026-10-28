import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Compartment, StateEffect, Transaction, type EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { isolateHistory, undo } from "@codemirror/commands";
import { SearchQuery, search, setSearchQuery } from "@codemirror/search";
import { Icon } from "../Icons";
import { DockButton, DockField } from "../ActionDock";
import { searchHighlightPlugin, searchMargin } from "./searchHighlights";
import "./findReplace.css";

interface Match { from: number; to: number }
interface Results { doc: EditorState["doc"]; query: SearchQuery; matches: Match[] }
interface FindReplaceControlsProps { editor: EditorView; keyboardVisible: boolean; onClose: () => void }

/** Yield between batches, and discard obsolete scans when the query or document changes. */
export function scanMatches(state: EditorState, query: SearchQuery, publish: (matches: Match[]) => void): () => void {
  const matches: Match[] = [];
  let position = 0;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout>;
  const step = () => {
    if (cancelled) return;
    if (!query.valid || !query.search) { publish([]); return; }
    const deadline = performance.now() + 3;
    do {
      const end = Math.min(state.doc.length, position + 4096);
      const cursor = query.getCursor(state, position, Math.min(state.doc.length, end + searchMargin(query)));
      let nextPosition = end;
      for (let next = cursor.next(); !next.done; next = cursor.next()) {
        if (next.value.from >= end && end < state.doc.length) break;
        matches.push({ from: next.value.from, to: next.value.to });
        nextPosition = Math.max(nextPosition, next.value.to);
      }
      position = nextPosition;
      if (position >= state.doc.length) { publish(matches); return; }
    } while (performance.now() < deadline);
    timer = setTimeout(step, 0);
  };
  timer = setTimeout(step, 100);
  return () => { cancelled = true; clearTimeout(timer); };
}

export function FindReplaceControls({ editor, keyboardVisible, onClose }: FindReplaceControlsProps) {
  const [queryText, setQueryText] = useState(() => {
    const selection = editor.state.selection.main;
    const selected = editor.state.sliceDoc(selection.from, selection.to);
    return selected.includes("\n") ? "" : selected;
  });
  const [replacement, setReplacement] = useState("");
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [notice, setNotice] = useState("");
  const [canUndo, setCanUndo] = useState(false);
  const [state, setState] = useState(editor.state);
  const [results, setResults] = useState<Results | null>(null);
  const [composing, setComposing] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const replaceId = useId();
  const findRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const pendingNext = useRef<number | null>(null);
  const lastQuery = useRef<SearchQuery | null>(null);
  const query = useMemo(() => new SearchQuery({ search: queryText, literal: true, caseSensitive: matchCase, wholeWord }), [queryText, matchCase, wholeWord]);
  const current = results?.doc === state.doc && results.query.eq(query);
  const matches = current ? results.matches : [];
  const selection = state.selection.main;
  const activeIndex = matches.findIndex((match) => match.from === selection.from && match.to === selection.to);
  const ready = current && matches.length > 0 && !composing;

  useEffect(() => {
    const compartment = new Compartment();
    editor.dom.classList.add("find-dock-editor");
    editor.dispatch({ effects: StateEffect.appendConfig.of(compartment.of([
      search(),
      searchHighlightPlugin,
      EditorView.scrollMargins.of(() => ({ bottom: (dockRef.current?.closest(".editor-bottom-dock")?.getBoundingClientRect().height || 52) + 48 })),
      EditorView.updateListener.of((update) => {
        if (update.docChanged || update.selectionSet) setState(update.state);
        if (update.docChanged) {
          if (!update.transactions.some((transaction) => transaction.isUserEvent("input.replace"))) pendingNext.current = null;
          setConfirmAll(false); setNotice(""); setCanUndo(false);
        }
      }),
    ])) });
    findRef.current?.focus({ preventScroll: true });
    findRef.current?.select();
    return () => {
      editor.dom.classList.remove("find-dock-editor");
      editor.dispatch({ effects: [setSearchQuery.of(new SearchQuery({ search: "" })), compartment.reconfigure([])] });
    };
  }, [editor]);

  function reveal(match: Match) {
    editor.dispatch({ selection: { anchor: match.from, head: match.to }, effects: EditorView.scrollIntoView(match.from, { y: "center" }) });
  }

  useEffect(() => {
    if (composing) return;
    editor.dispatch({ effects: setSearchQuery.of(query) });
    setConfirmAll(false);
    return scanMatches(state, query, (found) => {
      if (editor.state.doc !== state.doc) return;
      setResults({ doc: state.doc, query, matches: found });
      const changedQuery = !lastQuery.current?.eq(query);
      lastQuery.current = query;
      const from = pendingNext.current ?? editor.state.selection.main.from;
      if (found.length && (pendingNext.current !== null || (changedQuery && dockRef.current?.contains(document.activeElement)))) {
        const next = found.find((match) => match.from >= from) ?? found[0];
        editor.dispatch({ selection: { anchor: next.from, head: next.to }, effects: EditorView.scrollIntoView(next.from, { y: "center" }) });
      }
      pendingNext.current = null;
    });
  }, [editor, state.doc, query, composing]);

  useEffect(() => {
    const dismiss = (event: Event) => {
      event.preventDefault();
      if (confirmAll) setConfirmAll(false);
      else if (optionsOpen) setOptionsOpen(false);
      else if (keyboardVisible && dockRef.current?.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      else onClose();
    };
    window.addEventListener("actone:back-pressed", dismiss);
    return () => window.removeEventListener("actone:back-pressed", dismiss);
  }, [confirmAll, optionsOpen, keyboardVisible, onClose]);

  useEffect(() => {
    if (!optionsOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !dockRef.current?.contains(event.target)) setOptionsOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [optionsOpen]);

  function navigate(direction: number) {
    if (!ready || results?.doc !== editor.state.doc || editor.composing) return;
    const liveSelection = editor.state.selection.main;
    const liveIndex = matches.findIndex((match) => match.from === liveSelection.from && match.to === liveSelection.to);
    let index = liveIndex >= 0 ? (liveIndex + direction + matches.length) % matches.length
      : matches.findIndex((match) => match.from >= liveSelection.to);
    if (liveIndex < 0 && direction < 0) {
      index = -1;
      for (let i = matches.length - 1; i >= 0; i--) {
        if (matches[i].to <= liveSelection.from) { index = i; break; }
      }
    }
    reveal(matches[index < 0 ? direction > 0 ? 0 : matches.length - 1 : index]);
  }

  function replace(all: boolean) {
    // Re-check the live document, including during the interval before React receives an edit.
    if (!ready || results?.doc !== editor.state.doc || editor.composing) return;
    const liveSelection = editor.state.selection.main;
    const target = matches.find((match) => match.from === liveSelection.from && match.to === liveSelection.to);
    const targets = all ? matches : target ? [target] : [];
    if (!targets.length) return;
    pendingNext.current = all ? null : targets[0].from + replacement.length;
    editor.dispatch({
      changes: targets.map((match) => ({ ...match, insert: replacement })),
      selection: all ? undefined : { anchor: targets[0].from + replacement.length },
      annotations: [isolateHistory.of("full"), Transaction.userEvent.of("input.replace")],
    });
    setConfirmAll(false);
    setNotice(`${targets.length} ${targets.length === 1 ? "replacement" : "replacements"}`);
    setCanUndo(true);
  }

  const disabled = !ready || editor.composing;
  return <div ref={dockRef} className={`find-replace-controls${replaceOpen ? " replace-open" : ""}`} role="group" aria-label="Find and replace"
    onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
    onKeyDown={(event) => {
      if (event.nativeEvent.isComposing || composing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (confirmAll) setConfirmAll(false); else if (optionsOpen) setOptionsOpen(false); else onClose();
      } else if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
        event.preventDefault();
        if (event.target === replaceRef.current) replace(false); else navigate(event.shiftKey ? -1 : 1);
      }
    }}>
    {optionsOpen && <div className="find-options" role="group" aria-label="Search options">
      <DockButton label="Match case" type="button" aria-pressed={matchCase} onClick={() => setMatchCase(!matchCase)}>Match case {matchCase && <Icon name="check" size={16} />}</DockButton>
      <DockButton label="Whole word" type="button" aria-pressed={wholeWord} onClick={() => setWholeWord(!wholeWord)}>Whole word {wholeWord && <Icon name="check" size={16} />}</DockButton>
      <DockButton type="button" label="Close find and replace" onClick={onClose}>Close find <Icon name="close" size={18} /></DockButton>
    </div>}
    <div id={replaceId} className="find-replace-tier" role="group" aria-label="Replace controls" aria-hidden={!replaceOpen} inert={!replaceOpen}>
      {confirmAll ? <div className="find-confirm" role="group" aria-label="Confirm replace all">
        <p title={`Replace all ${matches.length} matches of ${queryText} with ${replacement || "empty text (delete matches)"}?`}>Replace all {matches.length} matches of <strong>{queryText}</strong> with <strong>{replacement || "empty text (delete matches)"}</strong>?</p>
        <DockButton type="button" className="find-icon" label="Cancel" onClick={() => setConfirmAll(false)}><Icon name="close" size={18} /></DockButton>
        <DockButton label="Replace all" tone="primary" type="button" className="find-primary" disabled={disabled} onClick={() => replace(true)}>Replace all</DockButton>
      </div> : <>
        <DockField className="find-field"><input ref={replaceRef} aria-label="Replace with" placeholder="Replace with…" value={replacement} onChange={(event) => { setReplacement(event.target.value); setConfirmAll(false); }} autoComplete="off" autoCapitalize="off" spellCheck={false} /></DockField>
        <DockButton type="button" className="find-icon" label="Replace next" title="Replace next" disabled={disabled || activeIndex < 0} onPointerDown={(event) => event.preventDefault()} onClick={() => replace(false)}><Icon name="replace" size={20} /></DockButton>
        <DockButton type="button" label={`Replace all (${matches.length})`} title={`Replace all (${matches.length})`} disabled={disabled} onPointerDown={(event) => event.preventDefault()} onClick={() => { setOptionsOpen(false); setConfirmAll(true); }}>All</DockButton>
      </>}
    </div>
    <div className="find-input-row">
      <DockButton type="button" className="find-icon find-replace-toggle" title={replaceOpen ? "Hide replace" : "Show replace"} aria-expanded={replaceOpen} label="Toggle replace" aria-controls={replaceId} onPointerDown={(event) => event.preventDefault()} onClick={() => {
        if (replaceOpen && dockRef.current?.querySelector(".find-replace-tier")?.contains(document.activeElement)) findRef.current?.focus({ preventScroll: true });
        setReplaceOpen(!replaceOpen); setConfirmAll(false);
      }}><Icon name="chevronDown" size={18} /></DockButton>
      <DockField className="find-field"><input ref={findRef} aria-label="Find in screenplay" placeholder="Find…" value={queryText} onChange={(event) => { pendingNext.current = null; setQueryText(event.target.value); setNotice(""); }} autoComplete="off" autoCapitalize="off" spellCheck={false} />
        <span className="find-count" role="status" aria-live="polite"><span className="find-sr-only">{!queryText ? "Find text" : !current || composing ? "Searching…" : !matches.length ? "No matches" : activeIndex < 0 ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : `${activeIndex + 1} of ${matches.length}`}</span><span aria-hidden="true">{!queryText ? "" : !current || composing ? "…" : activeIndex < 0 ? matches.length : `${activeIndex + 1}/${matches.length}`}</span></span>
      </DockField>
      <DockButton type="button" className="find-icon" label="Previous match" disabled={disabled} onPointerDown={(event) => event.preventDefault()} onClick={() => navigate(-1)}><Icon name="arrowUp" size={20} /></DockButton>
      <DockButton type="button" className="find-icon" label="Next match" disabled={disabled} onPointerDown={(event) => event.preventDefault()} onClick={() => navigate(1)}><Icon name="arrowDown" size={20} /></DockButton>
      <DockButton type="button" className="find-icon" label="Search options" title="Search options and close" aria-expanded={optionsOpen} onPointerDown={(event) => event.preventDefault()} onClick={() => { setOptionsOpen(!optionsOpen); setConfirmAll(false); }}><Icon name="more" size={20} />{(matchCase || wholeWord) && <span className="find-options-dot" />}</DockButton>
    </div>
    {notice && <div className="find-notice"><span role="status">{notice}</span>{canUndo && <DockButton label="Undo" type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => { if (!editor.composing && undo(editor)) { pendingNext.current = null; setNotice("Replacement undone"); setCanUndo(false); } }}>Undo</DockButton>}</div>}
  </div>;
}
