import type { CSSProperties } from "react";
import { Icon } from "../Icons";
import { getSceneColor, type NavigatorOptions, type outlineStats } from "./navigatorModel";

interface NavigatorPreferencesProps {
  kind: "filters" | "display";
  options: NavigatorOptions;
  stats: ReturnType<typeof outlineStats>;
  onChange: (patch: Partial<NavigatorOptions>) => void;
}

export function NavigatorPreferences({ kind, options, stats, onChange }: NavigatorPreferencesProps) {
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
    <>
      <div className="navigator-setting-group"><h3>Show in outline</h3>
        {([ ["sections", "Sections"], ["scenes", "Scenes"], ["synopses", "Synopses"], ["storylines", "Storylines"] ] as const).map(([key, label]) => (
          <button type="button" key={key} className="navigator-setting" role="checkbox" aria-checked={options[key]} onClick={() => onChange({ [key]: !options[key] })}>
            {label}<span className="navigator-checkbox">{options[key] && <Icon name="check" size={16} />}</span>
          </button>
        ))}
      </div>
    </>
  );
}
