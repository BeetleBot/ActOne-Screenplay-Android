import React, { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon, type IconName } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";
import { filteredCommands, type WriterCommand } from "./CommandPalette";
import "./commandPaletteDock.css";

const activities: { icon: IconName; label: string }[] = [
  { icon: "navigator", label: "Scene Navigator" },
  { icon: "markers", label: "Marker list" },
  { icon: "notepad", label: "Notepad" },
  { icon: "parking", label: "Parking" },
];

export interface ActivityButtonsProps {
  open: boolean;
  hidden: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenNavigator?: () => void;
}

export function ActivityButtons({ open, hidden, onOpenChange, onOpenNavigator }: ActivityButtonsProps) {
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
            aria-disabled={activity.icon === "navigator" && onOpenNavigator ? undefined : true}
            aria-describedby={activity.icon === "navigator" && onOpenNavigator ? undefined : hintId}
            title={activity.icon === "navigator" && onOpenNavigator ? activity.label : `${activity.label} (Coming soon)`}
            style={{
              "--activity-rise": `${(activities.length - index) * 56 + 2}px`,
              "--activity-enter-delay": `${(activities.length - index - 1) * 12}ms`,
              "--activity-exit-delay": `${index * 10}ms`,
            } as CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              if (activity.icon === "navigator" && onOpenNavigator) {
                onOpenChange(false);
                onOpenNavigator();
              }
            }}
          >
            <span className="activity-button-orb"><Icon name={activity.icon} size={22} /></span>
            <span className="activity-button-label" aria-hidden="true">{activity.label}</span>
          </button>
        ))}
      </div>
      <button
        ref={triggerRef}
        type="button"
        className="bottom-dock-action-button activity-buttons-trigger"
        aria-label="Activity Buttons"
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
      </button>
    </div>
  );
}

export interface EditorBottomBarProps {
  displayName: string;
  isSaving: boolean;
  visible?: boolean;
  commands?: WriterCommand[];
  onOpenDocumentMenu: (element: HTMLElement) => void;
  onOpenCommandPalette?: () => void;
  onOpenNavigator?: () => void;
}

export function EditorBottomBar({
  displayName,
  isSaving,
  visible = true,
  commands,
  onOpenDocumentMenu,
  onOpenCommandPalette,
  onOpenNavigator,
}: EditorBottomBarProps) {
  const [showSavingFlash, setShowSavingFlash] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let timer: number | undefined;
    if (isSaving) {
      setShowSavingFlash(true);
    } else if (showSavingFlash) {
      timer = window.setTimeout(() => {
        setShowSavingFlash(false);
      }, 1200);
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [isSaving, showSavingFlash]);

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

  const effectiveVisible = visible || isSearching || isActivityOpen;

  return (
    <>
      {isSearching && (
        <div
          className="dock-search-backdrop"
          onClick={closeSearch}
          aria-hidden="true"
        />
      )}

      <nav
        className={`editor-bottom-dock${effectiveVisible ? "" : " dock-hidden"}${isSearching ? " search-active" : ""}`}
        aria-label="Editor controls"
      >
        {isDropUpVisible && (
          <div className="dock-dropup-list">
            <div className="dock-dropup-header">
              <span>Commands</span>
              <span>{options.length} {options.length === 1 ? "result" : "results"}</span>
            </div>
            <div className="dock-dropup-results" role="listbox" aria-label="Command suggestions">
              {options.length > 0 ? (
                options.map((command, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <button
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
                    </button>
                  );
                })
              ) : (
                <div className="dock-dropup-empty">No matching commands</div>
              )}
            </div>
          </div>
        )}

        <ActivityButtons
          open={isActivityOpen}
          hidden={isSearching || !effectiveVisible}
          onOpenChange={setIsActivityOpen}
          onOpenNavigator={onOpenNavigator}
        />

        <button
          type="button"
          className={`bottom-dock-doc-pill${showSavingFlash ? " saving" : ""}${isSearching ? " dock-item-hidden" : ""}`}
          aria-label="Switch document"
          onClick={(e) => {
            setIsActivityOpen(false);
            onOpenDocumentMenu(e.currentTarget);
          }}
        >
          <span className="bottom-dock-doc-text">
            {showSavingFlash ? "Saving..." : displayName}
          </span>
        </button>

        {isSearching ? (
          <div className="bottom-dock-search-container">
            <div className="bottom-dock-search-icon" aria-hidden="true">
              <ThemeLogo size={20} />
            </div>

            <input
              ref={inputRef}
              type="text"
              className="bottom-dock-search-input"
              placeholder="Type a command or search…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              aria-label="Search commands"
            />

            <div className="bottom-dock-search-actions">
              <button
                type="button"
                className={`dock-search-action-btn${showAll ? " active" : ""}`}
                aria-label="Show all commands"
                aria-pressed={showAll}
                onClick={() => setShowAll((v) => !v)}
                title="Show all commands"
              >
                <Icon name="all" size={18} />
              </button>

              <button
                type="button"
                className="dock-search-action-btn"
                aria-label="Close command search"
                onClick={closeSearch}
                title="Close search"
              >
                <Icon name="close" size={17} />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="bottom-dock-action-button command"
            aria-label="Open command palette"
            onClick={() => {
              setIsActivityOpen(false);
              if (commands && commands.length > 0) {
                setIsSearching(true);
              } else if (onOpenCommandPalette) {
                onOpenCommandPalette();
              }
            }}
            title="Command Palette"
          >
            <ThemeLogo size={20} />
          </button>
        )}
      </nav>
    </>
  );
}
