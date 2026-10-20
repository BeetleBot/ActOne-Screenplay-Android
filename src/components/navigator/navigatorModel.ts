import { LineType, stripFormatting, type ParsedLine } from "../../parser";

export interface OutlineItem {
  line: ParsedLine;
  index: number;
  key?: string;
}

export interface NavigatorNode {
  item: OutlineItem;
  depth: number;
  children: NavigatorNode[];
  synopses: OutlineItem[];
}

export interface NavigatorOptions {
  query: string;
  color: string | null;
  storyline: string | null;
  sections: boolean;
  scenes: boolean;
  synopses: boolean;
  storylines: boolean;
}

export const defaultNavigatorOptions: NavigatorOptions = {
  query: "", color: null, storyline: null,
  sections: true, scenes: true, synopses: false, storylines: true,
};

export function outlineKey(item: OutlineItem): string { return item.key ?? item.line.id; }

export function getSceneTitle(line: Pick<ParsedLine, "text">): string {
  return stripFormatting(line.text.replace(/\[\[.*?\]\]/g, "").replace(/#[^#\s]+#\s*/g, "").trim())
    .replace(/^[.#= ]+/, "").trim();
}

export function getSceneColor(color?: string): string | undefined {
  if (!color || color === "none") return undefined;
  return /^#[0-9a-f]{6}$/i.test(color) ? color : `var(--scene-color-${color})`;
}

/** Same section/synopsis ownership and filter semantics as the desktop outline. */
export function buildNavigatorRows(items: OutlineItem[], options: NavigatorOptions, collapsed: Record<string, boolean>): NavigatorNode[] {
  const filtered: OutlineItem[] = [];
  let hiddenDepth: number | null = null;
  let parentScene: ParsedLine | null = null;
  const query = options.query.trim().toLowerCase();
  for (const item of items) {
    const section = item.line.type === LineType.section;
    const synopsis = item.line.type === LineType.synopse;
    if (hiddenDepth !== null) {
      if (section && (item.line.sectionDepth ?? 1) <= hiddenDepth) hiddenDepth = null;
      else continue;
    }
    if (section) {
      parentScene = null;
      if (options.sections && collapsed[outlineKey(item)]) hiddenDepth = item.line.sectionDepth ?? 1;
    } else if (!synopsis) parentScene = item.line;
    if ((!options.sections && section) || (!options.scenes && !section && !synopsis) || (!options.synopses && synopsis)) continue;
    const metadata = synopsis ? parentScene : item.line;
    if (!section && options.color && metadata?.color !== options.color) continue;
    if (!section && options.storyline && !metadata?.storylines?.includes(options.storyline)) continue;
    if (query && !item.line.text.replace(/^[.#= ]+/, "").trim().toLowerCase().includes(query)) continue;
    filtered.push(item);
  }
  const roots: NavigatorNode[] = [];
  const stack: { node: NavigatorNode; depth: number }[] = [];
  let previous: NavigatorNode | undefined;
  for (const item of filtered) {
    if (item.line.type === LineType.synopse && previous) { previous.synopses.push(item); continue; }
    const section = item.line.type === LineType.section;
    const depth = item.line.sectionDepth ?? 1;
    if (section) while (stack.length && stack.at(-1)!.depth >= depth) stack.pop();
    const node: NavigatorNode = { item, depth: stack.length, children: [], synopses: [] };
    (stack.at(-1)?.node.children ?? roots).push(node);
    if (section) stack.push({ node, depth });
    previous = node;
  }
  const rows: NavigatorNode[] = [];
  const flatten = (nodes: NavigatorNode[]) => nodes.forEach((node) => {
    rows.push(node);
    if (!collapsed[outlineKey(node.item)]) flatten(node.children);
  });
  flatten(roots);
  return rows;
}

export function outlineStats(items: OutlineItem[]) {
  const colors: Record<string, number> = {};
  const storylines: Record<string, number> = {};
  let scenes = 0;
  let sections = 0;
  for (const { line } of items) {
    if (line.type === LineType.section) sections++;
    if (line.type !== LineType.heading) continue;
    scenes++;
    if (line.color && line.color !== "none") colors[line.color] = (colors[line.color] ?? 0) + 1;
    for (const storyline of line.storylines ?? []) storylines[storyline] = (storylines[storyline] ?? 0) + 1;
  }
  return { colors, storylines, scenes, sections };
}

export function outlineBlockEnd(items: OutlineItem[], source: OutlineItem, lineCount: number): number {
  return items.find((item) => item.index > source.index && item.line.type !== LineType.synopse &&
    (source.line.type !== LineType.section || (item.line.type === LineType.section &&
      (item.line.sectionDepth ?? 1) <= (source.line.sectionDepth ?? 1))))?.index ?? lineCount;
}

export function parseProseHeadings(text: string): OutlineItem[] {
  return text.split(/\r?\n/).flatMap((text, index) => {
    const match = text.match(/^(#{1,6})\s+(.+)$/);
    return match ? [{ index, key: `prose-${index}`, line: {
      id: `prose-${index}`, text, type: LineType.section, sectionDepth: match[1].length, isOutlineElement: true,
    } }] : [];
  });
}
