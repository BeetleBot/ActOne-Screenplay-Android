import { memo, type CSSProperties, type PointerEvent, type TouchEvent } from "react";
import { LineType } from "../../parser";
import { Icon } from "../Icons";
import { getSceneColor, getSceneTitle, outlineKey, type NavigatorNode, type OutlineItem } from "./navigatorModel";
import type { OutlineDropTarget } from "../../editor/moveOutlineBlock";

interface NavigatorRowProps {
  node: NavigatorNode;
  selected: boolean;
  collapsed: boolean;
  dragging: boolean;
  drop?: OutlineDropTarget["placement"];
  showStorylines: boolean;
  prose: boolean;
  onJump: (line: number) => void;
  onToggle: (key: string) => void;
  onActions: (item: OutlineItem) => void;
  onPointerDown: (event: PointerEvent, item: OutlineItem) => void;
  onTouchStart: (event: TouchEvent, item: OutlineItem) => void;
}

export const NavigatorRow = memo(function NavigatorRow({ node, selected, collapsed, dragging, drop, showStorylines, prose,
  onJump, onToggle, onActions, onPointerDown, onTouchStart }: NavigatorRowProps) {
  const { item } = node;
  const section = item.line.type === LineType.section;
  const synopsis = item.line.type === LineType.synopse;
  const color = getSceneColor(item.line.color);
  const title = getSceneTitle(item.line);
  return (
    <div
      role="treeitem"
      aria-level={node.depth + 1}
      aria-selected={selected}
      aria-expanded={section ? !collapsed : undefined}
      aria-label={title}
      tabIndex={selected ? 0 : -1}
      data-nav-key={outlineKey(item)}
      data-nav-line={item.index}
      data-nav-section={section ? "true" : undefined}
      className={`navigator-row${section ? " navigator-section" : ""}${synopsis ? " navigator-standalone-synopsis" : ""}${selected ? " selected" : ""}${dragging ? " dragging" : ""}${drop ? ` drop-${drop}` : ""}`}
      style={{ "--nav-depth": Math.min(node.depth, 5) } as CSSProperties}
      onPointerDown={section ? undefined : (event) => onPointerDown(event, item)}
      onTouchStart={section ? undefined : (event) => onTouchStart(event, item)}
      onClick={(event) => { if (!(event.target as Element).closest("button")) onJump(item.index); }}
      onContextMenu={(event) => {
        event.preventDefault();
        if (!dragging && !synopsis && !prose && !section) onActions(item);
      }}
    >
      <div className="navigator-row-top">
        {section ? (
          <button type="button" data-no-drag className={`navigator-collapse${collapsed ? " collapsed" : ""}`}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${title}`} onClick={() => onToggle(outlineKey(item))}>
            <Icon name="chevronDown" size={18} />
          </button>
        ) : (
          <span className="navigator-scene-number" style={{ "--scene-badge-color": color } as CSSProperties}
            data-colored={color ? "true" : undefined} title={item.line.color ? `Scene color: ${item.line.color}` : undefined}>
            {item.line.sceneNumber ?? (synopsis ? "·" : "—")}
          </span>
        )}
        <button type="button" tabIndex={-1} data-nav-main className="navigator-row-main" onClick={() => onJump(item.index)}>
          <span className="navigator-row-title">{title}</span>
          {showStorylines && Boolean(item.line.storylines?.length) && (
            <span className="navigator-storylines">{item.line.storylines!.map((tag) => <span key={tag}>{tag}</span>)}</span>
          )}
          {node.synopses.length > 0 && (
            <div className="navigator-synopses">
              {node.synopses.map((synopsisItem) => (
                <span key={outlineKey(synopsisItem)} className="navigator-synopsis">
                  {synopsisItem.line.text.replace(/^=\s*/, "")}
                </span>
              ))}
            </div>
          )}
        </button>
        {!synopsis && !prose && !section && (
          <button type="button" data-no-drag className="navigator-icon-button navigator-row-actions"
            aria-label={`Actions for ${title}`} onClick={() => onActions(item)}><Icon name="more" size={20} /></button>
        )}
      </div>
      {drop === "inside" && <span className="navigator-inside-label">Move inside</span>}
    </div>
  );
});
