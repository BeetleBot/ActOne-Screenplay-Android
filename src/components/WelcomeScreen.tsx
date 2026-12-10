import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { version as packageVersion } from "../../package.json";
import type { RecentProject } from "../document/storage";
import { Icon } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";

import "./welcome.css";

interface WelcomeScreenProps {
  recent: RecentProject[];
  onNew: () => void;
  onOpen: () => void;
  onImport: () => void;
  onTemplates?: () => void;
  onRecent: (id: string) => void;
  onRemoveRecent?: (id: string) => void;
  busy: boolean;
}

const SEARCH_THRESHOLD = 3;

function relativeDate(timestamp: number): string {
  const diff = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(diff / 86_400_000);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getLocationHint(filePath?: string): string {
  if (!filePath) return "On device";
  const normalized = filePath.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return "Saved file";
}

function RecentThumbnail({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="welcome-script-thumb" aria-hidden="true">
      {src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} /> : (
        <>
          <span className="thumb-line short" />
          <span className="thumb-line" />
          <span className="thumb-line medium" />
        </>
      )}
    </span>
  );
}

export function WelcomeScreen({
  recent,
  onNew,
  onOpen,
  onImport,
  onTemplates,
  onRecent,
  onRemoveRecent,
  busy,
}: WelcomeScreenProps) {
  const [version, setVersion] = useState(packageVersion);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const recentListRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const list = recentListRef.current;
    if (list) list.scrollTop = 0;
  }, [recent, searchQuery]);

  useEffect(() => {
    if (recent.length < SEARCH_THRESHOLD && (searchOpen || searchQuery)) {
      setSearchOpen(false);
      setSearchQuery("");
    }
  }, [recent.length, searchOpen, searchQuery]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    let active = true;
    void getVersion()
      .then((value) => {
        if (active) setVersion(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const sortedRecents = useMemo(
    () => [...recent].sort((a, b) => b.updatedAt - a.updatedAt),
    [recent]
  );

  const filteredRecents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedRecents;
    return sortedRecents.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.filePath && item.filePath.toLowerCase().includes(q))
    );
  }, [sortedRecents, searchQuery]);

  const showSearchToggle = recent.length >= SEARCH_THRESHOLD;
  const isFiltering = searchQuery.trim().length > 0;

  return (
    <main className="welcome-screen">
      {/* Minimal Studio Top Bar */}
      <header className="welcome-hero">
        <div className="welcome-brand">
          <div className="welcome-logo-badge">
            <ThemeLogo size={26} />
          </div>
          <div className="welcome-brand-text">
            <h1>
              ActOne <span>Screenplay</span>
            </h1>
          </div>
        </div>

        <a
          className="welcome-family welcome-website"
          href="https://iyal.ink"
          target="_blank"
          rel="noopener noreferrer"
          title="Visit iyal.ink"
        >
          <img
            className="welcome-iyal-logo"
            src="/brand/iyal-logo.png"
            alt=""
            width={14}
            height={14}
          />
          <span className="brand-iyal">iyal.ink</span>
        </a>
      </header>

      {/* Center Stage: Recent Scripts Spotlight or Cinematic Empty Slate */}
      <section className="welcome-recents" aria-label="Recent projects">
        <div className="welcome-section-heading">
          <div className="welcome-section-title">
            <span className="welcome-eyebrow">Workspace</span>
            <div className="welcome-heading-row">
              <h2>Recent Scripts</h2>
              {recent.length > 0 && (
                <span className="recents-counter">{recent.length}</span>
              )}
            </div>
          </div>

          {showSearchToggle && (
            <button
              type="button"
              className={`welcome-search-toggle${searchOpen ? " is-active" : ""}`}
              aria-label={searchOpen ? "Close search" : "Search recent projects"}
              aria-expanded={searchOpen}
              disabled={busy}
              onClick={() => {
                setSearchOpen((prev) => {
                  if (prev) setSearchQuery("");
                  return !prev;
                });
              }}
            >
              <Icon name={searchOpen ? "close" : "search"} size={15} />
            </button>
          )}
        </div>

        {searchOpen && showSearchToggle && (
          <div className="welcome-search-bar">
            <Icon name="search" size={15} className="welcome-search-icon" />
            <input
              ref={searchInputRef}
              type="search"
              className="welcome-search-input"
              placeholder="Search scripts by title or folder..."
              aria-label="Filter recent projects"
              value={searchQuery}
              disabled={busy}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="welcome-search-clear"
                aria-label="Clear search"
                disabled={busy}
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
              >
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
        )}

        {sortedRecents.length === 0 ? (
          <div className="welcome-empty">
            <div className="welcome-stage-card" aria-hidden="true">
              <div className="stage-card-back" />
              <div className="stage-card-front">
                <span className="stage-slug">FADE IN:</span>
                <span className="stage-heading">INT. OPENING SCENE - DAY</span>
                <div className="stage-lines">
                  <span className="stage-line w-85" />
                  <span className="stage-line w-65" />
                  <span className="stage-line w-45 center" />
                </div>
              </div>
            </div>
            <strong>Ready for Act One</strong>
            <span>
              Start a fresh screenplay below, open an .actone project, or pick a
              story template.
            </span>
          </div>
        ) : filteredRecents.length === 0 ? (
          <div className="welcome-empty welcome-empty-search">
            <strong>No matching scripts</strong>
            <span>Nothing matched &ldquo;{searchQuery.trim()}&rdquo;.</span>
            <button
              type="button"
              className="welcome-empty-reset"
              disabled={busy}
              onClick={() => setSearchQuery("")}
            >
              Clear filter
            </button>
          </div>
        ) : (
          <div ref={recentListRef} className="welcome-recent-list">
            {filteredRecents.map((item, index) => {
              const isSpotlight = index === 0 && !isFiltering;
              return (
                <div
                  className={`welcome-recent-item${isSpotlight ? " is-spotlight" : ""}`}
                  key={item.id}
                  style={{ "--item-index": index } as CSSProperties}
                >
                  <button
                    type="button"
                    className="recent-row"
                    onClick={() => onRecent(item.id)}
                    disabled={busy}
                  >
                    {isSpotlight ? (
                      <div className="spotlight-content">
                        <div className="spotlight-project">
                          <RecentThumbnail key={item.thumbnailSrc} src={item.thumbnailSrc} />
                          <div className="spotlight-project-info">
                            <div className="spotlight-top">
                              <span className="welcome-latest-badge">Continue Writing</span>
                              <span className="spotlight-time">{relativeDate(item.updatedAt)}</span>
                            </div>
                            <span className="welcome-recent-name spotlight-title">{item.name}</span>
                            {item.genre && <span className="welcome-project-genre">{item.genre}</span>}
                            {item.logline && <span className="welcome-project-logline">{item.logline}</span>}
                            <div className="spotlight-bottom">
                              <span className="welcome-recent-location">
                                <Icon name="folder" size={12} />
                                {getLocationHint(item.filePath)}
                              </span>
                              <span className="spotlight-resume-pill" aria-hidden="true">
                                <span>Resume</span>
                                <Icon name="arrow" size={13} />
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <RecentThumbnail key={item.thumbnailSrc} src={item.thumbnailSrc} />
                        <div className="welcome-recent-details">
                          <span className="welcome-recent-name">{item.name}</span>
                          {item.genre && <span className="welcome-project-genre">{item.genre}</span>}
                          {item.logline && <span className="welcome-project-logline">{item.logline}</span>}
                          <span className="welcome-recent-meta">
                            <span>{relativeDate(item.updatedAt)}</span>
                            <span className="welcome-meta-dot" aria-hidden="true">·</span>
                            <span className="welcome-recent-location">
                              {getLocationHint(item.filePath)}
                            </span>
                          </span>
                        </div>
                      </>
                    )}
                  </button>
                  {onRemoveRecent && (
                    <button
                      type="button"
                      className="welcome-remove"
                      aria-label={`Remove ${item.name} from recent`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveRecent(item.id);
                      }}
                      disabled={busy}
                      title="Remove from recents"
                    >
                      <Icon name="close" size={15} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Thumb-Zone Studio Dock */}
      <div className="welcome-dock">
        <section className="welcome-project-actions" aria-label="Project actions">
          <button
            type="button"
            className="welcome-new-project"
            onClick={onNew}
            disabled={busy}
            aria-label="New project"
          >
            <span className="welcome-btn-icon primary">
              <Icon name="plus" size={20} />
            </span>
            <span className="welcome-btn-text">
              <strong>New Project</strong>
              <span>Create a new .actone project</span>
            </span>
            <span className="welcome-btn-caret-pill" aria-hidden="true">
              <Icon name="arrow" size={16} />
            </span>
          </button>

          <div className="welcome-file-actions">
            <button
              type="button"
              className="welcome-dock-pill"
              onClick={onOpen}
              disabled={busy}
              aria-label="Open .actone"
            >
              <Icon name="folder" size={17} />
              <span>Open</span>
            </button>

            <button
              type="button"
              className="welcome-dock-pill"
              onClick={onImport}
              disabled={busy}
              aria-label="Import screenplay"
            >
              <Icon name="import" size={17} />
              <span>Import</span>
            </button>

            {onTemplates && (
              <button
                type="button"
                className="welcome-dock-pill welcome-templates-btn"
                onClick={onTemplates}
                disabled={busy}
                aria-label="Story structures and beat sheets"
              >
                <Icon name="navigator" size={17} />
                <span>Templates</span>
              </button>
            )}
          </div>
        </section>

        <footer className="welcome-meta">
          <a
            className="welcome-discord"
            href="https://discord.gg/zpFPpdAxnW"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="discord" size={14} />
            <span>Community</span>
          </a>
          <div className="welcome-version">
            <span>Version {version}</span>
            <span>© {new Date().getFullYear()} iyal.ink</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
