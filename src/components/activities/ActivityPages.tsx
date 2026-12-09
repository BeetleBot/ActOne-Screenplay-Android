import { ToggleSwitch } from "../ToggleSwitch";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import type { EditorView } from "@codemirror/view";
import { redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import { Icon } from "../Icons";
import { collectMarkers, deleteParkedItem, filterMarkers, markerColor, restoreParkedItem, type ActivityPage, type ParkedItem, type TaskItem } from "./activityModel";
import "./activityPages.css";
import { DockButton, DockField, DockSurface } from "../ActionDock";

interface ActivityPagesProps {
  page: ActivityPage;
  title: string;
  source: string;
  notepad: string;
  parking: ParkedItem[];
  tasks: TaskItem[];
  onTasksChange: (tasks: TaskItem[]) => void;
  editor: EditorView;
  saveStatus: string;
  onNotepadChange: (text: string) => void;
  onNavigate: (line: number) => void;
  onClose: () => void;
}

const titles: Record<ActivityPage, string> = { markers: "Marker list", notepad: "Notepad", parking: "Parking", tasks: "Tasks" };

function TaskList({ tasks, onChange }: { tasks: TaskItem[]; onChange: (tasks: TaskItem[]) => void }) {
  const [input, setInput] = useState("");
  const [showCompleted, setShowCompleted] = useState(true);
  const composing = useRef(false);
  const active = tasks.filter((task) => !task.completed);
  const completed = tasks.filter((task) => task.completed);
  const toggle = (id: string, completed: boolean) => onChange(tasks.map((task) => task.id === id
    ? { ...task, completed, completedAt: completed ? Date.now() : undefined } : task));
  const row = (task: TaskItem) => <li key={task.id} className={`task-row${task.completed ? " task-completed" : ""}`}>
    <label className="task-toggle">
      <ToggleSwitch label={task.text} checked={task.completed} onChange={(checked) => toggle(task.id, checked)} />
      <span className="task-text">{task.text}</span><span className="task-status">{task.completed ? "Completed" : "Pending"}</span>
    </label>
    <button type="button" className="activity-icon-button" aria-label={`Delete task: ${task.text}`} onClick={() => onChange(tasks.filter((item) => item.id !== task.id))}><Icon name="close" size={18} /></button>
  </li>;
  return <div className="activity-tasks-body">
    <div className="task-lists">
      <ul className="task-list" aria-label="Pending tasks">{active.map(row)}</ul>
      {active.length === 0 && <p className="task-empty">No tasks yet</p>}
      {completed.length > 0 && <section className="task-completed-section">
        <button type="button" className="task-completed-heading" aria-expanded={showCompleted} onClick={() => setShowCompleted((value) => !value)}>
          <Icon name={showCompleted ? "chevronDown" : "chevronLeft"} size={16} />Completed ({completed.length})
        </button>
        {showCompleted && <ul className="task-list" aria-label="Completed tasks">{completed.map(row)}</ul>}
      </section>}
    </div>
    <DockSurface className="task-composer" label="Task action dock" scrollTarget=".task-lists">
      <DockField>
        <input type="text" aria-label="New task" placeholder="Add a task…" value={input} onChange={(event) => setInput(event.target.value)}
          onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} />
      </DockField>
      <DockButton type="button" className="bottom-dock-action-button" label="Add task" disabled={!input.trim()} onPointerDown={(event) => event.preventDefault()} onClick={() => {
        const text = input.trim();
        if (!text || composing.current) return;
        onChange([...tasks, { id: crypto.randomUUID(), text, completed: false, createdAt: Date.now() }]);
        setInput("");
      }}><Icon name="plus" size={20} /></DockButton>
    </DockSurface>
  </div>;
}

export function ActivityPages({ page, title, source, notepad, parking, tasks, onTasksChange, editor, saveStatus, onNotepadChange, onNavigate, onClose }: ActivityPagesProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const noteId = useId();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [color, setColor] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [message, setMessage] = useState("");
  const markers = useMemo(() => page === "markers" ? collectMarkers(source) : [], [page, source]);
  const visibleMarkers = useMemo(() => filterMarkers(markers, deferredQuery, color), [markers, deferredQuery, color]);
  const colorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    markers.forEach((marker) => counts.set(marker.color, (counts.get(marker.color) ?? 0) + 1));
    return [...counts];
  }, [markers]);
  const visibleParking = useMemo(() => parking.filter((item) => item.text.toLocaleLowerCase().includes(deferredQuery.trim().toLocaleLowerCase())), [parking, deferredQuery]);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (filtersOpen) setFiltersOpen(false); else onClose();
    };
    window.addEventListener("actone:back-pressed", back);
    return () => window.removeEventListener("actone:back-pressed", back);
  }, [filtersOpen, onClose]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  return <div className={`activity-page activity-page-${page}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <header className="activity-page-header">
      <button ref={closeRef} type="button" className="activity-icon-button" aria-label={`Close ${titles[page]}`} onClick={onClose}><Icon name="chevronLeft" size={22} /></button>
      <div><h1 id={titleId}>{titles[page]}</h1><p>{title}</p></div>
      {page === "parking" && <div className="activity-history">
        <button type="button" className="activity-icon-button" aria-label="Undo parking change" disabled={undoDepth(editor.state) === 0} onClick={() => { undo(editor); setMessage("Undone."); }}><Icon name="undo" /></button>
        <button type="button" className="activity-icon-button" aria-label="Redo parking change" disabled={redoDepth(editor.state) === 0} onClick={() => { redo(editor); setMessage("Redone."); }}><Icon name="redo" /></button>
      </div>}
    </header>
    {page === "tasks" ? <TaskList tasks={tasks} onChange={onTasksChange} /> : page === "notepad" ? <div className="activity-notepad-body">
      <label className="activity-field-label" htmlFor={noteId}>Notes for this screenplay</label>
      <textarea id={noteId} className="activity-notepad" value={notepad} placeholder="Draft goals, beats, ideas, or a note for later…" onChange={(event) => onNotepadChange(event.target.value)} spellCheck />
    </div> : <>
      <DockSurface className="activity-toolbar" scrollTarget=".activity-list" label={page === "markers" ? "Marker action dock" : "Parking action dock"}>
        {page === "markers" && <DockButton label="Filter marker colors" className="activity-filter-button" aria-pressed={Boolean(color)} aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((previous) => !previous)}><Icon name="filters" size={20} />{color && <b className="navigator-dock-badge">1</b>}</DockButton>}
        <DockField className="activity-search"><Icon name="search" size={18} />
          <input type="search" aria-label={page === "markers" ? "Search markers" : "Search parking"} value={query} placeholder={page === "markers" ? "Search markers…" : "Search parked text…"}
            onChange={(event) => setQuery(event.target.value)} />
          {query && <DockButton label="Clear search" icon="close" onPointerDown={(event) => event.preventDefault()} onClick={() => setQuery("")} />}
        </DockField>
      </DockSurface>
      {page === "markers" && filtersOpen && <><button type="button" className="activity-filter-backdrop" aria-label="Close marker colors" onClick={() => setFiltersOpen(false)} /><div className="activity-color-filters" role="group" aria-label="Marker colors">
        <DockButton label="All colors" type="button" aria-pressed={!color} onClick={() => setColor(null)}>All colors <span>{markers.length}</span></DockButton>
        {colorCounts.map(([value, count]) => <DockButton label={`${value} (${count})`} key={value} type="button" aria-pressed={color === value} onClick={() => setColor(color === value ? null : value)}>
          <i style={{ background: markerColor(value) }} />{value}<span>{count}</span></DockButton>)}
      </div></>}
      <div className="activity-list-summary"><span>{page === "markers" ? `${visibleMarkers.length} of ${markers.length} markers` : `${visibleParking.length} of ${parking.length} parked items`}</span>
        {page === "markers" && color && <button type="button" onClick={() => setColor(null)}>Clear {color} filter <Icon name="close" size={12} /></button>}
      </div>
      <div className="activity-list">
        {page === "markers" ? visibleMarkers.map((marker) => <button key={marker.id} type="button" className="marker-card" aria-label={`${marker.description}, line ${marker.index + 1}`}
          style={{ "--marker-color": markerColor(marker.color) ?? "var(--border-strong)" } as CSSProperties}
          onClick={() => onNavigate(marker.index)}>
          <span className="marker-line-number">L{marker.index + 1}</span><span className="marker-card-details">
          <span className="marker-card-heading"><strong>{marker.description}</strong>{marker.sceneNumber && <span className="activity-tag">#{marker.sceneNumber}</span>}</span>
          <span className="marker-card-context" title={marker.context}>{marker.context}</span>
          {marker.storylines.length > 0 && <span className="activity-tags">{marker.storylines.map((tag) => <span className="activity-tag" key={tag}>{tag}</span>)}</span>}</span>
        </button>) : visibleParking.map((item) => <article key={item.id} className="parking-card">
          <pre>{item.text}</pre><div className="parking-card-actions">
            <button type="button" aria-label={`Insert parked text: ${item.text.slice(0, 40)}`} onClick={() => {
              if (restoreParkedItem(editor, item.id)) setMessage("Inserted at the writing cursor. Undo is available above.");
              else setMessage("Finish composing your current text before inserting this item.");
            }}><Icon name="arrow" size={16} />Insert at cursor</button>
            <button type="button" aria-label={`Delete parked text: ${item.text.slice(0, 40)}`} onClick={() => {
              if (deleteParkedItem(editor, item.id)) setMessage("Parked item deleted. Undo is available above.");
            }}><Icon name="trash" size={16} />Delete</button>
          </div>
        </article>)}
        {(page === "markers" ? visibleMarkers.length === 0 : visibleParking.length === 0) && <div className="activity-empty">
          <Icon name={page} size={32} /><h2>{page === "markers" ? (markers.length ? "No matching markers" : "No markers yet") : (parking.length ? "No matching parked text" : "A place for text you might need later")}</h2>
          <p>{page === "markers" ? (markers.length ? "Try another search or color filter." : "Add a Fountain marker such as [[marker orange: A beat to revisit]] in your screenplay.")
            : (parking.length ? "Try a different search." : "Select text in your screenplay, hold the selection, and choose Add to parking. Insert it back here whenever you need it.")}</p>
        </div>}
      </div>
    </>}
    {saveStatus.includes("failed") && <div className="activity-message" role="alert">{saveStatus}</div>}
    <div className="activity-message" role="status" aria-live="polite">{message}</div>
  </div>;
}
