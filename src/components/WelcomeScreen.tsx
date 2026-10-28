import { useEffect, useRef, useState } from "react";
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

function relativeDate(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const days = Math.floor(diff / 86_400_000);
  if (days < 1) {
    const hours = Math.floor(diff / 3_600_000);
    if (hours < 1) return "Just now";
    return `${hours}h ago`;
  }
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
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
  const recentListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = recentListRef.current;
    if (list) list.scrollTop = 0;
  }, [recent]);

  useEffect(() => {
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    let active = true;
    void getVersion().then((value) => {
      if (active) setVersion(value);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const sortedRecents = [...recent].sort((a, b) => a.updatedAt - b.updatedAt);

  return (
    <main className="welcome-screen">
      {/* Brand & Hero Banner */}
      <header className="welcome-hero">
        <div className="welcome-brand">
          <div className="welcome-logo-badge">
            <ThemeLogo size={60} />
          </div>
          <div className="welcome-brand-text">
            <h1>ActOne <span>Screenplay</span></h1>
            <p className="welcome-tagline">Craft your screenplay with distraction-free precision</p>
          </div>
        </div>

        <a
          className="welcome-family welcome-website"
          href="https://iyal.ink"
          target="_blank"
          rel="noopener noreferrer"
          title="Visit iyal.ink"
        >
          <span>Crafted by</span>
          <img className="welcome-iyal-logo" src="/brand/iyal-logo.png" alt="" width={16} height={16} />
          <span className="brand-iyal">iyal.ink</span>
        </a>
      </header>

      {/* Primary Action Suite */}
      <section className="welcome-project-actions" aria-label="Project actions">
        <button
          type="button"
          className="welcome-new-project"
          onClick={onNew}
          disabled={busy}
          aria-label="New project"
        >
          <div className="welcome-btn-icon primary">
            <Icon name="plus" size={20} />
          </div>
          <div className="welcome-btn-text">
            <strong>New Screenplay</strong>
            <span>Start a fresh blank script</span>
          </div>
          <Icon name="arrow" size={18} className="welcome-btn-caret" />
        </button>

        <div className="welcome-file-actions">
          <button
            type="button"
            onClick={onOpen}
            disabled={busy}
            aria-label="Open .actone"
          >
            <Icon name="folder" size={20} />
            <span>Open Project</span>
          </button>

          <button
            type="button"
            onClick={onImport}
            disabled={busy}
            aria-label="Import screenplay"
          >
            <Icon name="import" size={20} />
            <span>Import</span>
          </button>

          {onTemplates && (
            <button
              type="button"
              onClick={onTemplates}
              disabled={busy}
              aria-label="Story structures and beat sheets"
              className="welcome-templates-btn"
            >
              <Icon name="activity" size={20} />
              <span>Templates</span>
            </button>
          )}
        </div>
      </section>

      {/* Recent Projects Section */}
      <section className="welcome-recents" aria-label="Recent projects">
        <div className="welcome-section-heading">
          <h2>Recent Projects</h2>
          {recent.length > 0 && <span className="recents-counter">{recent.length}</span>}
        </div>

        {sortedRecents.length > 0 ? (
          <div ref={recentListRef} className="welcome-recent-list">
            {sortedRecents.map((item) => (
              <div className="welcome-recent-item" key={item.id}>
                <button
                  type="button"
                  className="recent-row"
                  onClick={() => onRecent(item.id)}
                  disabled={busy}
                >
                  <span className="welcome-document-icon">
                    <Icon name="file" size={20} />
                  </span>
                  <div className="welcome-recent-details">
                    <span className="welcome-recent-name">{item.name}</span>
                    <span className="welcome-recent-time">{relativeDate(item.updatedAt)}</span>
                  </div>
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
            ))}
          </div>
        ) : (
          <div className="welcome-empty">
            <div className="welcome-empty-icon">
              <Icon name="edit" size={28} />
            </div>
            <strong>No recent projects</strong>
            <span>Create a new screenplay or pick a narrative template above to begin.</span>
          </div>
        )}
      </section>

      {/* Footer Meta & Community */}
      <footer className="welcome-meta">
        <a
          className="welcome-discord"
          href="https://discord.gg/zpFPpdAxnW"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="discord" size={16} />
          <span>Join Community</span>
        </a>
        <div className="welcome-version">
          <span>Version {version}</span>
          <span>© {new Date().getFullYear()} iyal.ink</span>
        </div>
      </footer>
    </main>
  );
}
