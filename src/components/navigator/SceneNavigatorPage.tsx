import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type TouchEvent } from "react";
import { undo, redo, undoDepth, redoDepth } from "@codemirror/commands";
import { Compartment, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { LineType, parseScreenplay } from "../../parser";
import { copyText } from "../../platform/clipboard";
import { getSceneBlockAtLine } from "../../editor/sceneBlock";
import { Icon } from "../Icons";
import {
  buildNavigatorRows,
  defaultNavigatorOptions,
  getSceneColor,
  getSceneTitle,
  moveOutlineBlock,
  outlineBlockEnd,
  outlineKey,
  outlineMoveMapping,
  outlineStats,
  parseProseHeadings,
  reconcileOutline,
  type NavigatorNode,
  type NavigatorOptions,
  type OutlineDropTarget,
  type OutlineItem,
} from "./navigatorModel";
import { useHoldToDrag } from "./useHoldToDrag";
import "./sceneNavigator.css";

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

function useNavigatorOutline(source: string, editor: EditorView, session: NavigatorSession, prose: boolean) {
  const [options, setOptions] = useState(session.options);
  const [collapsed, setCollapsed] = useState(session.collapsed);
  const previous = useRef({ items: session.items, text: session.text });
  const move = useRef<{ after: string; mapping: Map<number, number> } | null>(null);

  useEffect(() => {
    const compartment = new Compartment();
    editor.dispatch({
      effects: StateEffect.appendConfig.of(compartment.of(EditorView.updateListener.of((update) => {
        const mapping = update.transactions.length === 1 ? update.transactions[0].annotation(outlineMoveMapping) : undefined;
        if (mapping) move.current = { after: update.state.doc.toString(), mapping };
      }))),
    });
    return () => { editor.dispatch({ effects: compartment.reconfigure([]) }); };
  }, [editor]);

  const items = useMemo(() => {
    const mapping = move.current?.after === source ? move.current.mapping : undefined;
    const next = prose ? parseProseHeadings(source) : reconcileOutline(
      previous.current.items,
      parseScreenplay(source).lines,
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

interface NavigatorPanelProps {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}

function NavigatorPanel({ title, children, footer, onClose }: NavigatorPanelProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => {
      requestAnimationFrame(() => {
        if (previous instanceof HTMLElement && previous.isConnected && !previous.closest("[inert]")) previous.focus();
      });
    };
  }, []);

  return (
    <div className="navigator-panel-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="navigator-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header>
          <h2 id={titleId}>{title}</h2>
          <button ref={closeRef} type="button" className="navigator-icon-button" aria-label={`Close ${title}`} onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <div className="navigator-panel-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </section>
    </div>
  );
}

interface NavigatorRowProps {
  node: NavigatorNode;
  selected: boolean;
  collapsed: boolean;
  dragging: boolean;
  drop?: OutlineDropTarget["placement"];
  showStorylines: boolean;
  prose: boolean;
  onJump: (line: number) => void;
  onToggle: (key: string) => void;
  onActions: (item: OutlineItem) => void;
  onPointerDown: (event: PointerEvent, item: OutlineItem) => void;
  onTouchStart: (event: TouchEvent, item: OutlineItem) => void;
}

const NavigatorRow = memo(function NavigatorRow({
  node, selected, collapsed, dragging, drop, showStorylines, prose,
  onJump, onToggle, onActions, onPointerDown, onTouchStart,
}: NavigatorRowProps) {
  const { item } = node;
  const section = item.line.type === LineType.section;
  const synopsis = item.line.type === LineType.synopse;
  const color = getSceneColor(item.line.color);
  const title = getSceneTitle(item.line);

  return (
    <div
      role="treeitem"
      aria-level={node.depth + 1}
      aria-selected={selected}
      aria-expanded={section ? !collapsed : undefined}
      aria-label={title}
      tabIndex={selected ? 0 : -1}
      data-nav-key={outlineKey(item)}
      data-nav-line={item.index}
      data-nav-section={section ? "true" : undefined}
      className={`navigator-row${section ? " navigator-section" : ""}${synopsis ? " navigator-standalone-synopsis" : ""}${selected ? " selected" : ""}${dragging ? " dragging" : ""}${drop ? ` drop-${drop}` : ""}`}
      style={{ "--nav-depth": Math.min(node.depth, 5) } as CSSProperties}
      onPointerDown={section ? undefined : (event) => onPointerDown(event, item)}
      onTouchStart={section ? undefined : (event) => onTouchStart(event, item)}
      onClick={(event) => { if (!(event.target as Element).closest("button")) onJump(item.index); }}
      onContextMenu={(event) => {
        event.preventDefault();
        if (!dragging && !synopsis && !prose && !section) onActions(item);
      }}
    >
      <div className="navigator-row-top">
        {section ? (
          <button type="button" data-no-drag className={`navigator-collapse${collapsed ? " collapsed" : ""}`}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${title}`} onClick={() => onToggle(outlineKey(item))}>
            <Icon name="chevronDown" size={18} />
          </button>
        ) : (
          <span className="navigator-scene-number" style={{ "--scene-badge-color": color } as CSSProperties}
            data-colored={color ? "true" : undefined} title={item.line.color ? `Scene color: ${item.line.color}` : undefined}>
            {item.line.sceneNumber ?? (synopsis ? "·" : "—")}
          </span>
        )}
        <button type="button" tabIndex={-1} data-nav-main className="navigator-row-main" onClick={() => onJump(item.index)}>
          <span className="navigator-row-title">{title}</span>
          {showStorylines && Boolean(item.line.storylines?.length) && (
            <span className="navigator-storylines">{item.line.storylines!.map((tag) => <span key={tag}>{tag}</span>)}</span>
          )}
          {node.synopses.length > 0 && (
            <div className="navigator-synopses">
              {node.synopses.map((synopsisItem) => (
                <span key={outlineKey(synopsisItem)} className="navigator-synopsis">
                  {synopsisItem.line.text.replace(/^=\s*/, "")}
                </span>
              ))}
            </div>
          )}
        </button>
        {!synopsis && !prose && !section && (
          <button type="button" data-no-drag className="navigator-icon-button navigator-row-actions"
            aria-label={`Actions for ${title}`} onClick={() => onActions(item)}><Icon name="more" size={20} /></button>
        )}
      </div>
      {drop === "inside" && <span className="navigator-inside-label">Move inside</span>}
    </div>
  );
});

interface NavigatorPreferencesProps {
  kind: "filters" | "display";
  options: NavigatorOptions;
  stats: ReturnType<typeof outlineStats>;
  onChange: (patch: Partial<NavigatorOptions>) => void;
}

function NavigatorPreferences({ kind, options, stats, onChange }: NavigatorPreferencesProps) {
  if (kind === "filters") return (
    <>
      <fieldset className="navigator-choice-group"><legend>Scene color</legend>
        <button type="button" aria-pressed={!options.color} onClick={() => onChange({ color: null })}>All colors <span>{stats.scenes}</span></button>
        {Object.entries(stats.colors).map(([color, count]) => (
          <button key={color} type="button" aria-pressed={options.color === color} onClick={() => onChange({ color: options.color === color ? null : color })}>
            <i className="navigator-color-dot" style={{ background: getSceneColor(color) } as CSSProperties} />{color}<span>{count}</span>
          </button>
        ))}
        {Object.keys(stats.colors).length === 0 && <p className="navigator-muted">No scene colors in this document.</p>}
      </fieldset>
      <fieldset className="navigator-choice-group"><legend>Storyline</legend>
        <button type="button" aria-pressed={!options.storyline} onClick={() => onChange({ storyline: null })}>All storylines</button>
        {Object.entries(stats.storylines).map(([storyline, count]) => (
          <button key={storyline} type="button" aria-pressed={options.storyline === storyline} onClick={() => onChange({ storyline: options.storyline === storyline ? null : storyline })}>{storyline}<span>{count}</span></button>
        ))}
        {Object.keys(stats.storylines).length === 0 && <p className="navigator-muted">No storylines in this document.</p>}
      </fieldset>
      <button className="navigator-secondary-button" type="button" onClick={() => onChange({ color: null, storyline: null })}>Clear filters</button>
    </>
  );

  return (
    <div className="navigator-setting-group"><h3>Show in outline</h3>
      {([ ["sections", "Sections"], ["scenes", "Scenes"], ["synopses", "Synopses"], ["storylines", "Storylines"] ] as const).map(([key, label]) => (
        <button type="button" key={key} className="navigator-setting" role="checkbox" aria-checked={options[key]} onClick={() => onChange({ [key]: !options[key] })}>
          {label}<span className="navigator-checkbox">{options[key] && <Icon name="check" size={16} />}</span>
        </button>
      ))}
    </div>
  );
}

interface NavigatorMovePanelProps {
  source: OutlineItem;
  items: OutlineItem[];
  lineCount: number;
  onMove: (target: OutlineDropTarget) => boolean;
  onClose: () => void;
}

function NavigatorMovePanel({ source, items, lineCount, onMove, onClose }: NavigatorMovePanelProps) {
  const [line, setLine] = useState<number | null>(null);
  const [placement, setPlacement] = useState<OutlineDropTarget["placement"]>("root");
  const rows = useMemo(() => buildNavigatorRows(items, defaultNavigatorOptions, {}), [items]);
  const end = outlineBlockEnd(items, source, lineCount);
  const selected = items.find((item) => item.index === line);

  return (
    <NavigatorPanel title="Move to…" onClose={onClose} footer={
      <button type="button" className="navigator-primary-button" onClick={() => { if (onMove({ line, placement })) onClose(); }}>Move here</button>
    }>
      <p className="navigator-muted">Moving <strong>{getSceneTitle(source.line)}</strong> with its complete text and synopsis.</p>
      <fieldset className="navigator-choice-group"><legend>Placement</legend>
        {(["before", "after", "inside"] as const).map((value) => (
          <button type="button" key={value} aria-pressed={placement === value}
            disabled={line === null || (value === "inside" && selected?.line.type !== LineType.section)} onClick={() => setPlacement(value)}>
            {value}
          </button>
        ))}
      </fieldset>
      <div className="navigator-destinations" aria-label="Move destination">
        <button type="button" aria-pressed={placement === "root"} onClick={() => { setLine(null); setPlacement("root"); }}>Outside all sections</button>
        {rows.filter(({ item }) => item.line.type !== LineType.synopse).map(({ item, depth }) => (
          <button type="button" key={outlineKey(item)} disabled={item.index >= source.index && item.index < end}
            aria-pressed={line === item.index} style={{ paddingLeft: 12 + Math.min(depth, 5) * 12 }}
            onClick={() => { setLine(item.index); setPlacement(item.line.type === LineType.section ? "inside" : "before"); }}>
            {getSceneTitle(item.line)}
          </button>
        ))}
      </div>
      <p className="navigator-muted">Direct scenes sit before subsections. Scenes outside all sections sit before the first section. Section levels adjust automatically.</p>
    </NavigatorPanel>
  );
}

export interface SceneNavigatorPageProps {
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
  const { items, options, setOptions, collapsed, setCollapsed } = useNavigatorOutline(source, editor, session, prose);
  const rows = useMemo(() => buildNavigatorRows(items, options, collapsed), [items, options, collapsed]);
  const stats = useMemo(() => outlineStats(items), [items]);

  const initialLine = editor.state.doc.lineAt(editor.state.selection.main.head).number - 1;
  const initialItem = useMemo(() => items.reduce<OutlineItem | null>((closest, item) => {
    if (item.index <= initialLine && (!closest || item.index >= closest.index)) return item;
    return closest;
  }, null), [items, initialLine]);

  const restoreScroll = useRef(session.scrollTop > 0);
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
    if (listRef.current) listRef.current.scrollTop = scrollTop;
    session.scrollTop = scrollTop;
    setSelectedKey(outlineKey(item));
    setStatus("");
    return true;
  }, [editor, items, expandSection, session]);

  const hold = useHoldToDrag({
    items, lineCount: editor.state.doc.lines, version: source, listRef,
    enabled: !overlay && !prose, onMove: move, onExpand: expandSection,
  });

  useLayoutEffect(() => {
    closeRef.current?.focus();
    if (restoreScroll.current && listRef.current) listRef.current.scrollTop = session.scrollTop;
    else {
      const row = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-nav-key]") ?? [])
        .find((element) => element.dataset.navKey === selectedKey);
      row?.scrollIntoView?.({ block: "nearest" });
    }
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
    try {
      await copyText(scene.text);
      setStatus("Scene copied as original Fountain text.");
      closeOverlay();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Couldn't copy the scene.");
    } finally {
      setCopying(false);
    }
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
    if (event.key === "ArrowDown" && selectedIndex < rows.length - 1) {
      event.preventDefault(); setSelectedKey(outlineKey(rows[selectedIndex + 1].item));
    } else if (event.key === "ArrowUp" && selectedIndex > 0) {
      event.preventDefault(); setSelectedKey(outlineKey(rows[selectedIndex - 1].item));
    } else if (event.key === "ArrowRight" && selected.item.line.type === LineType.section && collapsed[outlineKey(selected.item)]) {
      event.preventDefault(); toggleSection(outlineKey(selected.item));
    } else if (event.key === "ArrowLeft" && selected.item.line.type === LineType.section && !collapsed[outlineKey(selected.item)]) {
      event.preventDefault(); toggleSection(outlineKey(selected.item));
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
