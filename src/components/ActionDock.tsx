import React, { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { CircularProgress } from "@mui/material";
import { Icon, type IconName } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";
import { commandCategoryHeading, filteredCommands, type WriterCommand } from "./CommandPalette";
import "./commandPaletteDock.css";
import "./actionDock.css";

interface DockSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  label: string;
  /** Selector for the scroll area this dock floats over, relative to their shared parent. */
  scrollTarget?: string;
}
interface DockFieldProps extends React.HTMLAttributes<HTMLDivElement> { children: React.ReactNode }
interface DockButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: IconName;
  tone?: "neutral" | "primary";
  ref?: React.Ref<HTMLButtonElement>;
}

/** Shared anatomy for every editor, search, composer and page-action dock. */
export function DockSurface({ label, className = "", children, scrollTarget, ...props }: DockSurfaceProps) {
  const dockRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const dock = dockRef.current;
    const parent = dock?.parentElement;
    const scroll = scrollTarget && parent?.querySelector<HTMLElement>(scrollTarget);
    if (!dock || !parent || !scroll) return;

    const measure = () => {
      const bar = dock.getBoundingClientRect();
      const viewport = scroll.getBoundingClientRect();
      const overlaps = bar.width > 0 && bar.height > 0 && bar.right > viewport.left
        && bar.left < viewport.right && bar.bottom > viewport.top && bar.top < viewport.bottom;
      scroll.toggleAttribute("data-dock-clearance", overlaps);
      if (overlaps) scroll.style.setProperty("--dock-overlap", `${Math.ceil(viewport.bottom - bar.top)}px`);
      else scroll.style.removeProperty("--dock-overlap");
    };

    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(dock);
    observer?.observe(scroll);
    observer?.observe(parent);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      scroll.removeAttribute("data-dock-clearance");
      scroll.style.removeProperty("--dock-overlap");
    };
  }, [scrollTarget]);

  return <nav {...props} ref={dockRef} className={`action-dock ${className}`.trim()} aria-label={label}>{children}</nav>;
}

export function DockField({ className = "", children, ...props }: DockFieldProps) {
  return <div {...props} className={`dock-field ${className}`.trim()}>{children}</div>;
}

export function DockButton({ label, icon, tone = "neutral", className = "", children, type = "button", ...props }: DockButtonProps) {
  return <button {...props} type={type} aria-label={label} title={props.title ?? label}
    className={`dock-control${tone === "primary" ? " dock-control-primary" : ""}${icon && !children ? " dock-control-icon" : ""} ${className}`.trim()}>
    {icon && <Icon name={icon} size={20} />}{children}
  </button>;
}

const activities: { icon: IconName; label: string }[] = [
  { icon: "navigator", label: "Navigator" },
  { icon: "markers", label: "Marker list" },
  { icon: "notepad", label: "Notepad" },
  { icon: "parking", label: "Parking" },
  { icon: "tasks", label: "Tasks" },
];

export interface ActivityButtonsProps {
  open: boolean;
  hidden: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenNavigator?: () => void;
  onOpenMarkers?: () => void;
  onOpenNotepad?: () => void;
  onOpenParking?: () => void;
  onOpenTasks?: () => void;
}

export function ActivityButtons({ open, hidden, onOpenChange, onOpenNavigator, onOpenMarkers, onOpenNotepad, onOpenParking, onOpenTasks }: ActivityButtonsProps) {
  const handlers: Partial<Record<IconName, () => void>> = { navigator: onOpenNavigator, markers: onOpenMarkers, notepad: onOpenNotepad, parking: onOpenParking, tasks: onOpenTasks };
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const hintId = useId();
  const focusOnOpen = useRef(false);

  useEffect(() => {
    if (!open) return;
    if (focusOnOpen.current) {
      listRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      focusOnOpen.current = false;
    }
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        onOpenChange(false);
      }
    };
    const dismissOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      onOpenChange(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [open, onOpenChange]);

  const navigateButtons = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : (current + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  return (
    <div
      ref={rootRef}
      className={`activity-buttons${open ? " activity-buttons-open" : ""}${hidden ? " dock-item-hidden" : ""}`}
      inert={hidden}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onOpenChange(false);
      }}
    >
      <div
        ref={listRef}
        id={listId}
        className="activity-buttons-list"
        role="group"
        aria-label="Activity Buttons"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={navigateButtons}
      >
        <span id={hintId} className="activity-buttons-hint">Coming soon</span>
        {activities.map((activity, index) => (
          <button
            key={activity.icon}
            type="button"
            className="activity-button"
            aria-label={activity.label}
            aria-disabled={handlers[activity.icon] ? undefined : true}
            aria-describedby={handlers[activity.icon] ? undefined : hintId}
            title={handlers[activity.icon] ? activity.label : `${activity.label} (Coming soon)`}
            style={{
              "--activity-rise": `${(activities.length - index) * 56 + 2}px`,
              "--activity-enter-delay": `${(activities.length - index - 1) * 12}ms`,
              "--activity-exit-delay": `${index * 10}ms`,
            } as CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              const handler = handlers[activity.icon];
              if (handler) {
                onOpenChange(false);
                handler();
              }
            }}
          >
            <span className="activity-button-orb">
              <Icon name={activity.icon} size={22} />
            </span>
            <span className="activity-button-label">{activity.label}</span>
          </button>
        ))}
      </div>

      <DockButton
        ref={triggerRef}
        type="button"
        className="bottom-dock-action-button activity-buttons-trigger"
        label="Activity Buttons"
        aria-expanded={open}
        aria-controls={listId}
        title="Activity Buttons"
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          focusOnOpen.current = !open && event.detail === 0;
          onOpenChange(!open);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            focusOnOpen.current = true;
            if (open) {
              listRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
              focusOnOpen.current = false;
            } else onOpenChange(true);
          }
        }}
      >
        <Icon name={open ? "close" : "activity"} size={22} />
      </DockButton>
    </div>
  );
}

export interface DockAction {
  label: string;
  icon: IconName;
  text?: string;
  emphasis?: boolean;
  disabled?: boolean;
  run: () => void;
  secondary?: DockAction;
}

export interface ActionDockProps {
  content?: React.ReactNode;
  leftContent?: React.ReactNode;
  middleContent?: React.ReactNode;
  displayName?: string;
  isSaving?: boolean;
  actions?: DockAction[];
  label?: string;
  visible?: boolean;
  showActivityButtons?: boolean;
  commands?: WriterCommand[];
  onOpenDocumentMenu?: (element: HTMLElement) => void;
  onCloseOverlays?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenNavigator?: () => void;
  onOpenMarkers?: () => void;
  onOpenNotepad?: () => void;
  onOpenParking?: () => void;
  onOpenTasks?: () => void;
  onInsertTable?: () => void;
  onInsertImage?: () => void;
}

export function ActionDock({
  content,
  leftContent,
  middleContent,
  displayName,
  isSaving = false,
  actions,
  label = "Editor controls",
  visible = true,
  showActivityButtons = true,
  commands,
  onOpenDocumentMenu,
  onCloseOverlays,
  onOpenCommandPalette,
  onOpenNavigator,
  onOpenMarkers,
  onOpenNotepad,
  onOpenParking,
  onOpenTasks,
  onInsertTable,
  onInsertImage,
}: ActionDockProps) {
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [isSearching, setIsSearching] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [isInsertOpen, setIsInsertOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const wasSavingRef = useRef(false);

  useEffect(() => {
    let timer: number | undefined;
    if (isSaving) {
      setSaveStatus("saving");
      wasSavingRef.current = true;
    } else if (wasSavingRef.current) {
      wasSavingRef.current = false;
      setSaveStatus("saved");
      timer = window.setTimeout(() => {
        setSaveStatus("idle");
      }, 1500);
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [isSaving]);

  useEffect(() => {
    if (isSearching) {
      inputRef.current?.focus();
    }
  }, [isSearching]);

  const closeSearch = () => {
    setIsSearching(false);
    setQuery("");
    setShowAll(false);
    setSelectedIndex(0);
  };

  const options = filteredCommands(commands ?? [], query, showAll);
  const isDropUpVisible = isSearching && Boolean(query.trim() || showAll);

  const executeCommand = (command: WriterCommand) => {
    closeSearch();
    command.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, options.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (options[selectedIndex]) {
        executeCommand(options[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
    }
  };

  const effectiveVisible = Boolean(content) || visible || isSearching || isActivityOpen || isInsertOpen;
  const hasInsertActions = Boolean(onInsertTable || onInsertImage);

  return (
    <>
      {!content && (isSearching || isInsertOpen) && (
        <div
          className="dock-search-backdrop"
          onClick={() => { closeSearch(); setIsInsertOpen(false); }}
          aria-hidden="true"
        />
      )}

      <DockSurface
        className={`editor-bottom-dock${effectiveVisible ? "" : " dock-hidden"}${isSearching ? " search-active" : ""}${isInsertOpen ? " insert-active" : ""}`}
        label={label}
        scrollTarget=".editor-host"
      >
        {content ?? (actions ? actions.map(action => action.secondary ? (
          <div key={action.label} className="bottom-dock-doc-pill dock-split-pill">
            {[action, action.secondary].map(part => (
              <DockButton key={part.label} type="button" label={part.label} title={part.label}
                disabled={part.disabled} onClick={part.run}>
                <span className="bottom-dock-doc-text">{part.text}</span>
              </DockButton>
            ))}
          </div>
        ) : (
          <DockButton key={action.label} type="button"
            className={action.text ? "bottom-dock-doc-pill" : `bottom-dock-action-button${action.emphasis ? " command" : ""}`}
            label={action.label} title={action.label} disabled={action.disabled} onClick={action.run}>
            {action.text ? <span className="bottom-dock-doc-text">{action.text}</span> : <Icon name={action.icon} size={22} />}
          </DockButton>
        )) : <>
        {isDropUpVisible && (
          <div className="dock-dropup-list">
            <div className="dock-dropup-header">
              <span>Command Palette</span>
            </div>
            <div className="dock-dropup-results" role="listbox" aria-label="Command suggestions">
              {options.length > 0 ? (
                options.map((command, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <Fragment key={command.id}>
                    {commandCategoryHeading(options, idx, showAll) && <div className="command-category-heading" role="presentation">{commandCategoryHeading(options, idx, showAll)}</div>}
                    <DockButton label={command.label}
                      key={command.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`dock-dropup-item${isSelected ? " selected" : ""}`}
                      onClick={() => executeCommand(command)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                    >
                      <span className="dock-dropup-item-label">{command.label}</span>
                      <Icon name="arrow" size={15} className="dock-dropup-item-arrow" />
                    </DockButton>
                    </Fragment>
                  );
                })
              ) : (
                <div className="dock-dropup-empty">No matching commands</div>
              )}
            </div>
          </div>
        )}

        {isInsertOpen && hasInsertActions && !isDropUpVisible && (
          <div className="dock-dropup-list">
            <div className="dock-dropup-header">
              <span>Insert</span>
            </div>
            <div className="dock-dropup-results" role="menu" aria-label="Insert prose element">
              {onInsertImage && (
                <DockButton
                  label="Insert Image"
                  type="button"
                  role="menuitem"
                  className="dock-dropup-item"
                  onClick={() => { setIsInsertOpen(false); onInsertImage(); }}
                >
                  <span className="dock-dropup-item-label">Insert Image…</span>
                  <Icon name="arrow" size={15} className="dock-dropup-item-arrow" />
                </DockButton>
              )}
              {onInsertTable && (
                <DockButton
                  label="Insert Table"
                  type="button"
                  role="menuitem"
                  className="dock-dropup-item"
                  onClick={() => { setIsInsertOpen(false); onInsertTable(); }}
                >
                  <span className="dock-dropup-item-label">Insert Table</span>
                  <Icon name="arrow" size={15} className="dock-dropup-item-arrow" />
                </DockButton>
              )}
            </div>
          </div>
        )}

        {!isSearching && leftContent}

        {showActivityButtons && <ActivityButtons
          open={isActivityOpen}
          hidden={isSearching || !effectiveVisible}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setIsInsertOpen(false);
              onCloseOverlays?.();
            }
            setIsActivityOpen(nextOpen);
          }}
          onOpenNavigator={onOpenNavigator}
          onOpenMarkers={onOpenMarkers}
          onOpenNotepad={onOpenNotepad}
          onOpenParking={onOpenParking}
          onOpenTasks={onOpenTasks}
        />}

        {hasInsertActions && !isSearching && (
          <DockButton
            type="button"
            className={`bottom-dock-action-button${isInsertOpen ? " active" : ""}`}
            label="Insert table or image"
            aria-expanded={isInsertOpen}
            onClick={() => {
              setIsActivityOpen(false);
              onCloseOverlays?.();
              setIsInsertOpen((open) => !open);
            }}
            title="Insert"
          >
            <Icon name="plus" size={20} />
          </DockButton>
        )}

        {!isSearching && middleContent ? middleContent : (
          <DockButton
            type="button"
            className={`bottom-dock-doc-pill${saveStatus !== "idle" ? ` ${saveStatus}` : ""}${isSearching ? " dock-item-hidden" : ""}`}
            label="Switch document"
            onClick={(e) => {
              setIsActivityOpen(false);
              onOpenDocumentMenu?.(e.currentTarget);
            }}
          >
            {saveStatus === "saved" && <Icon name="check" size={14} className="bottom-dock-status-icon" />}
            <span className="bottom-dock-doc-text">
              {saveStatus === "saving" ? "Saving..." : saveStatus === "saved" ? "Saved Successfully" : displayName}
            </span>
          </DockButton>
        )}

        {isSearching ? (
          <DockField className="bottom-dock-search-container">
            <div className="bottom-dock-search-icon" aria-hidden="true">
              <ThemeLogo size={20} />
            </div>

            <input
              ref={inputRef}
              type="text"
              className="bottom-dock-search-input"
              placeholder="Search commands…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              aria-label="Search commands"
            />

            <div className="bottom-dock-search-actions">
              <DockButton
                type="button"
                className={`dock-search-action-btn${showAll ? " active" : ""}`}
                label="Show all commands"
                aria-pressed={showAll}
                onClick={() => { setShowAll((v) => !v); setSelectedIndex(0); }}
                title="Show all commands"
              >
                <Icon name="all" size={18} />
              </DockButton>

              <DockButton
                type="button"
                className="dock-search-action-btn"
                label="Close command search"
                onClick={closeSearch}
                title="Close search"
              >
                <Icon name="close" size={17} />
              </DockButton>
            </div>
          </DockField>
        ) : (
          <DockButton
            type="button"
            className="bottom-dock-action-button command"
            label="Open command palette"
            onClick={() => {
              setIsActivityOpen(false);
              if (onCloseOverlays) {
                onCloseOverlays();
              }
              if (commands && commands.length > 0) {
                setIsSearching(true);
              } else if (onOpenCommandPalette) {
                onOpenCommandPalette();
              }
            }}
            title="Command Palette"
          >
            <ThemeLogo size={20} />
          </DockButton>
        )}
        </>)}
      </DockSurface>
    </>
  );
}

// Backward compatibility alias
export const EditorBottomBar = ActionDock;
export type EditorBottomBarProps = ActionDockProps;

/* -------------------------------------------------------------------------- */
/* Button Action Dock (for Export Pages)                                      */
/* -------------------------------------------------------------------------- */

export interface ButtonActionDockProps {
  label: string;
  scrollTarget?: string;
  loadingLabel?: string;
  successLabel?: string;
  isLoading?: boolean;
  isSuccess?: boolean;
  disabled?: boolean;
  icon?: IconName;
  onClick: () => void;
}

export function ButtonActionDock({
  label,
  scrollTarget,
  loadingLabel = "Exporting…",
  successLabel = "Export Successful",
  isLoading = false,
  isSuccess = false,
  disabled = false,
  icon = "file",
  onClick,
}: ButtonActionDockProps) {
  return (
    <DockSurface className="action-dock-button" label="Action Dock" scrollTarget={scrollTarget}>
      <DockButton label={isLoading ? loadingLabel : isSuccess ? successLabel : label} tone="primary" aria-busy={isLoading}
        type="button"
        className={`action-dock-submit-btn${isSuccess ? " success" : ""}`}
        disabled={disabled || isLoading || isSuccess}
        onClick={onClick}
      >
        {isLoading ? (
          <CircularProgress size={18} color="inherit" />
        ) : isSuccess ? (
          <Icon name="check" size={20} />
        ) : (
          <Icon name={icon} size={20} />
        )}
        <span>{isLoading ? loadingLabel : isSuccess ? successLabel : label}</span>
      </DockButton>
    </DockSurface>
  );
}

/* -------------------------------------------------------------------------- */
/* Navigator Action Dock                                                      */
/* -------------------------------------------------------------------------- */

export interface NavigatorActionDockProps {
  query: string;
  scrollTarget?: string;
  placeholder?: string;
  activeFiltersCount?: number;
  onQueryChange: (query: string) => void;
  onOpenFilters: () => void;
  onOpenDisplayOptions: () => void;
}

export function NavigatorActionDock({
  query,
  scrollTarget,
  placeholder = "Search outline…",
  activeFiltersCount = 0,
  onQueryChange,
  onOpenFilters,
  onOpenDisplayOptions,
}: NavigatorActionDockProps) {
  return (
    <DockSurface className="action-dock-navigator" label="Outline navigation controls" scrollTarget={scrollTarget}>
      <DockButton
        type="button"
        className={`bottom-dock-action-button navigator-dock-filter-btn navigator-filter-button${activeFiltersCount > 0 ? " active" : ""}`}
        label={`Filter outline${activeFiltersCount ? ` (${activeFiltersCount} active)` : ""}`} aria-pressed={activeFiltersCount > 0}
        onClick={onOpenFilters}
        title="Filter outline"
      >
        <Icon name="filters" size={20} />
        {activeFiltersCount > 0 && <span className="navigator-dock-badge">{activeFiltersCount}</span>}
      </DockButton>

      <DockField className="navigator-dock-search-container">
        <Icon name="search" size={18} className="navigator-dock-search-icon" />
        <input
          type="search"
          className="navigator-dock-search-input"
          value={query}
          placeholder={placeholder}
          aria-label="Search outline"
          onChange={(e) => onQueryChange(e.target.value)}
        />
        {query && (
          <DockButton
            type="button"
            className="navigator-dock-clear-btn"
            label="Clear search"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onQueryChange("")}
          >
            <Icon name="close" size={16} />
          </DockButton>
        )}
      </DockField>

      <DockButton
        type="button"
        className="bottom-dock-action-button navigator-dock-display-btn"
        label="Navigator display options"
        onClick={onOpenDisplayOptions}
        title="Navigator display options"
      >
        <Icon name="more" size={20} />
      </DockButton>
    </DockSurface>
  );
}
