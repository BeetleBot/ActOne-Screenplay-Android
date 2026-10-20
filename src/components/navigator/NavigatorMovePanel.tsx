import { useMemo, useState } from "react";
import { LineType } from "../../parser";
import type { OutlineDropTarget } from "../../editor/moveOutlineBlock";
import { buildNavigatorRows, defaultNavigatorOptions, getSceneTitle, outlineBlockEnd, outlineKey, type OutlineItem } from "./navigatorModel";
import { NavigatorPanel } from "./NavigatorPanel";

interface NavigatorMovePanelProps {
  source: OutlineItem;
  items: OutlineItem[];
  lineCount: number;
  onMove: (target: OutlineDropTarget) => boolean;
  onClose: () => void;
}

export function NavigatorMovePanel({ source, items, lineCount, onMove, onClose }: NavigatorMovePanelProps) {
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
        {(["before", "after", "inside"] as const).map((value) => <button type="button" key={value} aria-pressed={placement === value}
          disabled={line === null || (value === "inside" && selected?.line.type !== LineType.section)} onClick={() => setPlacement(value)}>{value}</button>)}
      </fieldset>
      <div className="navigator-destinations" aria-label="Move destination">
        <button type="button" aria-pressed={placement === "root"} onClick={() => { setLine(null); setPlacement("root"); }}>Outside all sections</button>
        {rows.filter(({ item }) => item.line.type !== LineType.synopse).map(({ item, depth }) => (
          <button type="button" key={outlineKey(item)} disabled={item.index >= source.index && item.index < end}
            aria-pressed={line === item.index} style={{ paddingLeft: 12 + Math.min(depth, 5) * 12 }}
            onClick={() => { setLine(item.index); setPlacement(item.line.type === LineType.section ? "inside" : "before"); }}>{getSceneTitle(item.line)}</button>
        ))}
      </div>
      <p className="navigator-muted">Direct scenes sit before subsections. Scenes outside all sections sit before the first section. Section levels adjust automatically.</p>
    </NavigatorPanel>
  );
}
