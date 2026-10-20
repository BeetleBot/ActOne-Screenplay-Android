import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";
import { filteredCommands, type WriterCommand } from "./CommandPalette";
import "./commandPaletteDock.css";

export interface EditorBottomBarProps {
  displayName: string;
  isSaving: boolean;
  visible?: boolean;
  commands?: WriterCommand[];
  onOpenActivityBar: () => void;
  onOpenDocumentMenu: (element: HTMLElement) => void;
  onOpenCommandPalette?: () => void;
}

export function EditorBottomBar({
  displayName,
  isSaving,
  visible = true,
  commands,
  onOpenActivityBar,
  onOpenDocumentMenu,
  onOpenCommandPalette,
}: EditorBottomBarProps) {
  const [showSavingFlash, setShowSavingFlash] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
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

  const effectiveVisible = visible || isSearching;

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
        {/* Upward-growing results list (opposite of drop-down) */}
        {isDropUpVisible && (
          <div
            className="dock-dropup-list"
          >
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

        {/* Activity Bar Button (Left - hidden during command search) */}
        <button
          type="button"
          className={`bottom-dock-action-button${isSearching ? " dock-item-hidden" : ""}`}
          aria-label="Activity Bar (Coming soon)"
          disabled
          onClick={onOpenActivityBar}
          title="Activity Bar (Coming soon)"
          style={{ opacity: isSearching ? 0 : 0.35, cursor: "default" }}
        >
          <Icon name="activity" size={22} />
        </button>

        {/* Document Selector Pill (Center - hidden during command search) */}
        <button
          type="button"
          className={`bottom-dock-doc-pill${showSavingFlash ? " saving" : ""}${isSearching ? " dock-item-hidden" : ""}`}
          aria-label="Switch document"
          onClick={(e) => onOpenDocumentMenu(e.currentTarget)}
        >
          <span className="bottom-dock-doc-text">
            {showSavingFlash ? "Saving..." : displayName}
          </span>
        </button>

        {/* Elongated Command Search Bar or Default Trigger */}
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
