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
  onRecent: (id: string) => void;
  onRemoveRecent?: (id: string) => void;
  busy: boolean;
}

function relativeDate(timestamp: number): string {
  const days = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function WelcomeScreen({ recent, onNew, onOpen, onImport, onRecent, onRemoveRecent, busy }: WelcomeScreenProps) {
  const [version, setVersion] = useState(packageVersion);
  const recentListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = recentListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [recent]);

  useEffect(() => {
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    let active = true;
    void getVersion().then(value => { if (active) setVersion(value); }).catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <main className="welcome-screen">
      <header className="welcome-hero">
        <div className="welcome-brand">
          <ThemeLogo size={76} />
          <h1>ActOne <span>Screenplay</span></h1>
        </div>
        <a className="welcome-family welcome-website" href="https://iyal.ink" target="_blank" rel="noopener noreferrer">
          <span>A part of</span>
          <img className="welcome-iyal-logo" src="/brand/iyal-logo.png" alt="" width={18} height={18} />
          <span>iyal.ink</span>
          <span>family</span>
        </a>
      </header>
      <section className="welcome-project-actions" aria-label="Project actions">
        <button type="button" className="welcome-new-project" onClick={onNew} disabled={busy} aria-label="New project">
          <Icon name="plus" size={22} /><span>New project</span><Icon name="arrow" size={20} />
        </button>
        <div className="welcome-file-actions">
          <button type="button" onClick={onOpen} disabled={busy} aria-label="Open .actone">
            <Icon name="folder" size={21} /><span>Open project</span>
          </button>
          <button type="button" onClick={onImport} disabled={busy} aria-label="Import screenplay">
            <Icon name="import" size={21} /><span>Import screenplay</span>
          </button>
        </div>
      </section>
      <section className="welcome-recents" aria-label="Recent projects">
        <div className="welcome-section-heading">
          <h2>Recent projects</h2>
          {recent.length > 0 && <span>{recent.length}</span>}
        </div>
        {recent.length > 0 ? (
          <div ref={recentListRef} className="welcome-recent-list">
            {[...recent].sort((a, b) => a.updatedAt - b.updatedAt).map((item) => (
              <div className="welcome-recent-item" key={item.id}>
                <button type="button" className="recent-row" onClick={() => onRecent(item.id)} disabled={busy}>
                  <span className="welcome-document-icon"><Icon name="file" size={23} /></span>
                  <span className="welcome-recent-name">{item.name}<small>{relativeDate(item.updatedAt)}</small></span>
                </button>
                {onRemoveRecent && (
                  <button type="button" className="welcome-remove" aria-label={`Remove ${item.name} from recent`}
                    onClick={() => onRemoveRecent(item.id)} disabled={busy}>
                    <Icon name="close" size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="welcome-empty">
            <strong>A place for your next story.</strong>
            <span>Create a project or open a screenplay to begin.</span>
          </div>
        )}
      </section>
      <footer className="welcome-meta">
        <a className="welcome-discord" href="https://discord.gg/zpFPpdAxnW" target="_blank" rel="noopener noreferrer">
          <Icon name="discord" size={18} /><span>Discord</span>
        </a>
        <div className="welcome-version">
          <span>Version {version}</span>
          <span>© {new Date().getFullYear()} iyal.ink</span>
        </div>
      </footer>
    </main>
  );
}
