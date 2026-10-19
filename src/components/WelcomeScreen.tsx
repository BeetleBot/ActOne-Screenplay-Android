import { ButtonBase, IconButton } from "@mui/material";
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
  return (
    <main className="welcome-screen">
      <header className="welcome-brand">
        <ThemeLogo size={68} />
        <h1>ActOne <span>Screenplay</span></h1>
      </header>

      <section className="welcome-actions" aria-label="Project actions">
        <ButtonBase className="welcome-create" onClick={onNew} disabled={busy} aria-label="New project">
          <Icon name="plus" size={20} />
          <span>New project</span>
        </ButtonBase>
        <div className="welcome-secondary">
          <ButtonBase className="welcome-tile" onClick={onOpen} disabled={busy} aria-label="Open .actone">
            <Icon name="folder" size={20} />
            <span>Open project</span>
          </ButtonBase>
          <ButtonBase className="welcome-tile" onClick={onImport} disabled={busy} aria-label="Import screenplay">
            <Icon name="file" size={20} />
            <span>Import screenplay</span>
          </ButtonBase>
        </div>
      </section>

      <section className="welcome-recents" aria-label="Recent projects">
        <div className="welcome-section-heading">
          <h2>Recent projects</h2>
          {recent.length > 0 && <span>{recent.length}</span>}
        </div>
        {recent.length > 0 ? (
          <div className="welcome-recent-list">
            {recent.map((item) => (
              <div className="welcome-recent-item" key={item.id}>
                <ButtonBase className="recent-row" onClick={() => onRecent(item.id)} disabled={busy}>
                  <span className="welcome-document-icon"><Icon name="file" size={23} /></span>
                  <span className="welcome-recent-name">{item.name}<small>{relativeDate(item.updatedAt)}</small></span>
                </ButtonBase>
                {onRemoveRecent && (
                  <IconButton className="welcome-remove" aria-label={`Remove ${item.name} from recent`}
                    onClick={() => onRemoveRecent(item.id)} disabled={busy}>
                    <Icon name="close" size={16} />
                  </IconButton>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="welcome-empty">
            <strong>No recent projects</strong>
            <span>Projects you open will appear here.</span>
          </div>
        )}
      </section>
    </main>
  );
}
