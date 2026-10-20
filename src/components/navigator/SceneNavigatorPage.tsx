import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { EditorView } from "@codemirror/view";
import { undo, redo, undoDepth, redoDepth } from "@codemirror/commands";
import { LineType } from "../../parser";
import { moveOutlineBlock, type OutlineDropTarget } from "../../editor/moveOutlineBlock";
import { getSceneBlockAtLine } from "../../editor/sceneBlock";
import { copyText } from "../../platform/clipboard";
import { Icon } from "../Icons";
import { buildNavigatorRows, defaultNavigatorOptions, getSceneTitle, outlineKey, outlineStats, type NavigatorOptions, type OutlineItem } from "./navigatorModel";
import { useNavigatorOutline, type NavigatorSession } from "./useNavigatorOutline";
import { useHoldToDrag } from "./useHoldToDrag";
import { NavigatorRow } from "./NavigatorRow";
import { NavigatorPanel } from "./NavigatorPanel";
import { NavigatorPreferences } from "./NavigatorPreferences";
import { NavigatorMovePanel } from "./NavigatorMovePanel";
import "./sceneNavigator.css";

interface SceneNavigatorPageProps {
  title: string;
  source: string;
  editor: EditorView;
  session: NavigatorSession;
  prose?: boolean;
  onClose: () => void;
  onNavigate: (line: number) => void;
}

type NavigatorOverlay = "filters" | "display" | "actions" | "move" | "help" | null;

export function SceneNavigatorPage({ title, source, editor, session, prose = false, onClose, onNavigate }: SceneNavigatorPageProps) {
  const restoreScroll = useRef(session.text === source && session.items.length > 0);
  const { items, options, setOptions, collapsed, setCollapsed } = useNavigatorOutline(source, editor, session, prose);
  const query = useDeferredValue(options.query);
  const rows = useMemo(() => buildNavigatorRows(items, { ...options, query }, collapsed), [items, options, query, collapsed]);
  const stats = useMemo(() => outlineStats(items), [items]);
  const activeLine = editor.state.doc.lineAt(editor.state.selection.main.head).number - 1;
  const initialItem = [...items].reverse().find((item) => item.index <= activeLine && item.line.type !== LineType.synopse);
  const [selectedKey, setSelectedKey] = useState(initialItem ? outlineKey(initialItem) : "");
  const selectedIndex = Math.max(0, rows.findIndex(({ item }) => outlineKey(item) === selectedKey));
  const [overlay, setOverlay] = useState<NavigatorOverlay>(null);
  const [actionItem, setActionItem] = useState<{ item: OutlineItem; version: string } | null>(null);
  const [status, setStatus] = useState("");
  const [copying, setCopying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const activeFilters = Number(Boolean(options.color)) + Number(Boolean(options.storyline));

  const changeOptions = (patch: Partial<NavigatorOptions>) => setOptions((previous) => ({ ...previous, ...patch }));
  const toggleSection = useCallback((key: string) => setCollapsed((previous) => ({ ...previous, [key]: !previous[key] })), [setCollapsed]);
  const expandSection = useCallback((key: string) => setCollapsed((previous) => previous[key] ? { ...previous, [key]: false } : previous), [setCollapsed]);
  const closeOverlay = () => setOverlay(null);

  const move = useCallback((item: OutlineItem, target: OutlineDropTarget, version: string) => {
    if (editor.composing || editor.state.doc.toString() !== version) {
      setStatus("The document changed. Choose the scene again before moving it.");
      return false;
    }
    const transaction = moveOutlineBlock(editor.state, item.index, target);
    if (!transaction) { setStatus("That move would leave the outline unchanged or place a section inside itself."); return false; }
    const scrollTop = listRef.current?.scrollTop ?? 0;
    editor.dispatch(transaction);
    if (target.placement === "inside") {
      const destination = items.find((entry) => entry.index === target.line);
      if (destination) expandSection(outlineKey(destination));
    }
    // Reordering must not follow the cursor or jump the list back to its active scene.
    if (listRef.current) listRef.current.scrollTop = scrollTop;
    session.scrollTop = scrollTop;
    setSelectedKey(outlineKey(item));
    setStatus("");
    return true;
  }, [editor, items, expandSection, session]);

  const hold = useHoldToDrag({ items, lineCount: editor.state.doc.lines, version: source, listRef,
    enabled: !overlay && !prose, onMove: move, onExpand: expandSection });

  useLayoutEffect(() => {
    closeRef.current?.focus();
    if (restoreScroll.current && listRef.current) listRef.current.scrollTop = session.scrollTop;
    else {
      const row = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-nav-key]") ?? [])
        .find((element) => element.dataset.navKey === selectedKey);
      row?.scrollIntoView?.({ block: "nearest" });
    }
    // Restore once on entry; filters and reorder operations keep the user's scroll position.
  }, []);

  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (hold.drag) hold.cancel();
      else if (overlay) closeOverlay();
      else onClose();
    };
    window.addEventListener("actone:navigator-back", back);
    return () => window.removeEventListener("actone:navigator-back", back);
  });

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copyScene() {
    if (!actionItem || copying) return;
    if (editor.state.doc.toString() !== actionItem.version) { setStatus("The document changed. Choose the scene again."); return; }
    const scene = getSceneBlockAtLine(editor.state, actionItem.item.index + 1);
    if (!scene) return;
    setCopying(true);
    try { await copyText(scene.text); setStatus("Scene copied as original Fountain text."); closeOverlay(); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Couldn't copy the scene."); }
    finally { setCopying(false); }
  }

  const openActions = useCallback((item: OutlineItem) => {
    setActionItem({ item, version: editor.state.doc.toString() });
    setOverlay("actions");
  }, [editor]);

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (overlay) closeOverlay(); else onClose();
      return;
    }
    if (event.key === "Tab") {
      const scope = rootRef.current?.querySelector(".navigator-panel") ?? rootRef.current;
      const focusable = Array.from(scope?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]') ?? [])
        .filter((element) => element.tabIndex >= 0 && !element.closest("[inert]"));
      const index = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && index <= 0) { event.preventDefault(); focusable.at(-1)?.focus(); }
      else if (!event.shiftKey && (index === focusable.length - 1 || index < 0)) { event.preventDefault(); focusable[0]?.focus(); }
      return;
    }
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || overlay) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo(editor); else undo(editor);
      return;
    }
    if (!listRef.current?.contains(event.target as Node) || (event.target as Element).closest("[data-no-drag]")) return;
    const selected = rows[selectedIndex];
    if (!selected) return;
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1
        : Math.max(0, Math.min(rows.length - 1, selectedIndex + (event.key === "ArrowDown" ? 1 : -1)));
      const key = outlineKey(rows[next].item);
      setSelectedKey(key);
      const element = Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-nav-key]")).find((row) => row.dataset.navKey === key);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (selected.item.line.type === LineType.section) {
        event.preventDefault();
        setCollapsed((previous) => ({ ...previous, [outlineKey(selected.item)]: event.key === "ArrowLeft" }));
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); onNavigate(selected.item.index);
    }
  }

  return (
    <div ref={rootRef} className="scene-navigator-page" role="dialog" aria-modal="true"
      aria-labelledby="scene-navigator-title" onKeyDown={handleKeys}>
      <div className="navigator-page-content" inert={Boolean(overlay)}>
        <header className="navigator-header">
          <button ref={closeRef} type="button" className="navigator-back-button" aria-label="Close Scene Navigator" onClick={onClose}><Icon name="chevronLeft" size={22} /></button>
          <div className="navigator-header-title"><h1 id="scene-navigator-title">{prose ? "Table of contents" : "Scene Navigator"}</h1><p>{title}</p></div>
          <button type="button" className="navigator-icon-button" aria-label="Using Navigator" onClick={() => setOverlay("help")}><Icon name="info" /></button>
          <button type="button" className="navigator-icon-button" aria-label="Navigator display options" onClick={() => setOverlay("display")}><Icon name="more" /></button>
        </header>
        <div className="navigator-workspace">
          <div className="navigator-toolbar">
            <label className="navigator-search"><Icon name="search" size={20} /><span className="navigator-sr-only">Search outline</span>
              <input type="search" value={options.query} placeholder={prose ? "Search headings…" : "Search outline…"} onChange={(event) => changeOptions({ query: event.target.value })} />
              {options.query && <button type="button" className="navigator-icon-button" aria-label="Clear search" onClick={() => changeOptions({ query: "" })}><Icon name="close" size={18} /></button>}
            </label>
            {!prose && <button type="button" className={`navigator-filter-button${activeFilters ? " active" : ""}`} aria-label={`Filter outline${activeFilters ? ` (${activeFilters} active)` : ""}`}
              onClick={() => setOverlay("filters")}><Icon name="filters" size={20} /><span>Filters</span>{activeFilters > 0 && <b>{activeFilters}</b>}</button>}
          </div>
          {activeFilters > 0 && <div className="navigator-active-filters">
            {options.color && <button type="button" onClick={() => changeOptions({ color: null })}>Color: {options.color}<Icon name="close" size={14} /></button>}
            {options.storyline && <button type="button" onClick={() => changeOptions({ storyline: null })}>{options.storyline}<Icon name="close" size={14} /></button>}
          </div>}
          <div className="navigator-list-heading"><span>{prose ? `${items.length} headings` : `${stats.scenes} scenes · ${stats.sections} sections`}</span>
            <span>{rows.length} shown</span></div>
          <div className="navigator-list-area">
            <div ref={listRef} className={`navigator-list${hold.drag ? " is-dragging" : ""}`} role="tree" aria-label={prose ? "Table of contents" : "Scene navigator"}
              onScroll={(event) => { session.scrollTop = event.currentTarget.scrollTop; }}
              onClickCapture={(event) => { if (hold.suppressClick()) { event.preventDefault(); event.stopPropagation(); } }}>
              {rows.map((node, index) => <NavigatorRow key={outlineKey(node.item)} node={node} selected={index === selectedIndex}
                collapsed={Boolean(collapsed[outlineKey(node.item)])} dragging={hold.drag?.item.key === node.item.key && Boolean(hold.drag)}
                drop={hold.drag?.target?.line === node.item.index ? hold.drag.target.placement : undefined}
                showStorylines={options.storylines} prose={prose} onJump={onNavigate} onToggle={toggleSection} onActions={openActions}
                onPointerDown={hold.onPointerDown} onTouchStart={hold.onTouchStart} />)}
              {rows.length === 0 && <div className="navigator-empty"><Icon name="navigator" size={32} /><h2>{items.length ? "No matching outline items" : prose ? "No headings yet" : "Your outline starts here"}</h2>
                <p>{items.length ? "Try another search or adjust the filters and display options." : prose ? "Add Markdown headings to build a table of contents." : "Add scene headings, # sections, or = synopses to your screenplay."}</p>
                {items.length > 0 && <button type="button" className="navigator-secondary-button" onClick={() => { setOptions({ ...defaultNavigatorOptions }); setCollapsed({}); }}>Reset view</button>}
              </div>}
            </div>
            {hold.drag && <div className={`navigator-root-target${hold.drag.target?.placement === "root" ? " active" : ""}`} data-nav-root>Move outside all sections</div>}
          </div>
        </div>
        <footer className="navigator-footer">
          <span className="navigator-footer-hint">{prose ? "Tap a heading to return to the page." : hold.drag ? "Release to move · Escape to cancel" : "Tap to jump · Hold a row to move"}</span>
          {!prose && <div className="navigator-history-actions">
            <button type="button" className="navigator-icon-button" aria-label="Undo" disabled={undoDepth(editor.state) === 0} onClick={() => undo(editor)}><Icon name="undo" /></button>
            <button type="button" className="navigator-icon-button" aria-label="Redo" disabled={redoDepth(editor.state) === 0} onClick={() => redo(editor)}><Icon name="redo" /></button>
          </div>}
        </footer>
      </div>
      {status && <div className="navigator-status" role="status" aria-live="polite">{status}</div>}
      {hold.drag && <div className="navigator-drag-preview" aria-hidden="true" style={{ transform: `translate(${Math.max(16, Math.min(hold.drag.x + 12, window.innerWidth - 296))}px, ${Math.max(16, hold.drag.y - 52)}px)` }}>{getSceneTitle(hold.drag.item.line)}</div>}
      {(overlay === "filters" || overlay === "display") && <NavigatorPanel title={overlay === "filters" ? "Filter outline" : "Display options"} onClose={closeOverlay}>
        <NavigatorPreferences kind={overlay} options={options} stats={stats} onChange={changeOptions} />
      </NavigatorPanel>}
      {overlay === "actions" && actionItem && <NavigatorPanel title={getSceneTitle(actionItem.item.line)} onClose={closeOverlay}>
        <button type="button" className="navigator-action" disabled={copying} onClick={() => void copyScene()}><Icon name="copy" />{copying ? "Copying…" : "Copy scene"}</button>
        <button type="button" className="navigator-action" onClick={() => setOverlay("move")}><Icon name="move" />Move scene…</button>
      </NavigatorPanel>}
      {overlay === "move" && actionItem && <NavigatorMovePanel source={actionItem.item} items={items} lineCount={editor.state.doc.lines}
        onMove={(target) => move(actionItem.item, target, actionItem.version)} onClose={closeOverlay} />}
      {overlay === "help" && <NavigatorPanel title="Using Navigator" onClose={closeOverlay}>
        <div className="navigator-help"><h3>Find your place</h3><p>Tap a scene, section, or synopsis to return to that line in your screenplay. Search headings and use scene colors or storylines to narrow the outline.</p>
          <h3>Make it yours</h3><p>Display options control sections, scenes, synopses, and storyline tags. Your view stays with this document while you work.</p>
          <h3>Hold, then move</h3><p>Hold a scene row still for a moment, then drag. A line shows placement before or after a row; a highlighted section means move inside. Hold over a collapsed section to expand it, or move near a list edge to scroll.</p>
          <p>Scenes outside all sections sit before the first section. Undo restores a move in one step.</p>
          <h3>More ways to work</h3><p>Use a row’s actions for Copy scene or Move. With a keyboard, use ↑ and ↓ to select, ← and → to collapse or expand, and Enter to jump. Escape cancels a drag or closes the current panel. Ctrl/Cmd+Z undoes a change.</p></div>
      </NavigatorPanel>}
    </div>
  );
}
