import { markdownLanguage } from "@codemirror/lang-markdown";
import { Annotation, EditorSelection, type EditorState, type TransactionSpec } from "@codemirror/state";
import { isolateHistory } from "@codemirror/commands";
import { LineType, stripFormatting, type ParsedLine, parseScreenplay } from "../../parser";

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
  const lines = text.split(/\r?\n/);
  const offsets: number[] = []; let offset = 0;
  for (const line of lines) { offsets.push(offset); offset += line.length + 1; }
  const items: OutlineItem[] = [];
  markdownLanguage.parser.parse(text).iterate({ enter(node) {
    const match = node.name.match(/^(?:ATX|Setext)Heading([1-6])$/);
    if (!match) return;
    let index = 0;
    while (index + 1 < offsets.length && offsets[index + 1] <= node.from) index++;
    const depth = Number(match[1]);
    const title = lines[index].replace(/^#{1,6}\s+/, "").replace(/\s+#+\s*$/, "");
    items.push({ index, key: `prose-${index}`, line: { id: `prose-${index}`, text: `${"#".repeat(depth)} ${title}`, type: LineType.section, sectionDepth: depth, isOutlineElement: true } });
    return false;
  } });
  return items;
}

let nextKey = 0;
export function reconcileOutline(
  previous: OutlineItem[],
  lines: ParsedLine[],
  mapPreviousIndex?: (index: number) => number,
): OutlineItem[] {
  const byContent = new Map<string, OutlineItem[]>();
  const contentKey = (line: ParsedLine) => `${line.type}:${line.text}`;
  for (const item of previous) {
    const key = contentKey(item.line);
    const bucket = byContent.get(key) ?? [];
    bucket.push(item);
    byContent.set(key, bucket);
  }
  const byPosition = new Map<number, OutlineItem[]>();
  for (const item of previous) {
    const index = mapPreviousIndex ? mapPreviousIndex(item.index) : item.index;
    const bucket = byPosition.get(index) ?? [];
    bucket.push(item);
    byPosition.set(index, bucket);
  }
  const used = new Set<OutlineItem>();
  const next: OutlineItem[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.isOutlineElement && line.type !== LineType.synopse) continue;
    const bucket = byContent.get(contentKey(line));
    const positioned = mapPreviousIndex
      ? byPosition.get(index)?.find((item) => !used.has(item) && item.line.type === line.type)
      : undefined;
    const match = mapPreviousIndex ? positioned : bucket?.find((item) => !used.has(item));
    const old = match ?? byPosition.get(index)?.find((item) => !used.has(item) && item.line.type === line.type);
    if (old) used.add(old);
    next.push(
      old && old.index === index && JSON.stringify(old.line) === JSON.stringify(line)
        ? old
        : { line, index, key: old?.key ?? `outline-${++nextKey}` },
    );
  }
  return next.length === previous.length && next.every((item, index) => item === previous[index]) ? previous : next;
}

export interface OutlineDropTarget {
  line: number | null;
  placement: "before" | "after" | "inside" | "root";
}

export const outlineMoveMapping = Annotation.define<Map<number, number>>();

interface SourceLine {
  text: string;
  source?: number;
}
interface Block {
  line: number;
  depth: number;
  section: boolean;
  lines: SourceLine[];
  children: Block[];
  parent: Block | null;
}

export function moveOutlineBlock(
  state: EditorState,
  sourceLine: number,
  target: OutlineDropTarget,
): TransactionSpec | null {
  const parsed = parseScreenplay(state.doc.toString()).lines;
  const roots: Block[] = [];
  const blocks: Block[] = [];
  const stack: Block[] = [];
  const preamble: SourceLine[] = [];
  let current: Block | undefined;
  parsed.forEach((line, index) => {
    if (line.isOutlineElement && line.type !== LineType.synopse) {
      const section = line.type === LineType.section;
      const depth = line.sectionDepth ?? 1;
      if (section) while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
      const parent = stack.at(-1) ?? null;
      current = { line: index, depth, section, parent, lines: [], children: [] };
      (parent ? parent.children : roots).push(current);
      blocks.push(current);
      if (section) stack.push(current);
    }
    (current ? current.lines : preamble).push({ text: line.text, source: index });
  });
  const source = blocks.find((block) => block.line === sourceLine);
  const destination = blocks.find((block) => block.line === target.line);
  if (!source || (target.placement !== "root" && !destination) || source === destination) return null;

  const inside =
    destination?.section && (target.placement === "inside" || (target.placement === "after" && !source.section));
  const parent = target.placement === "root" ? null : inside ? destination! : destination!.parent;
  for (let ancestor = parent; ancestor; ancestor = ancestor.parent) if (ancestor === source) return null;
  const siblings = parent ? parent.children : roots;
  let insertion =
    inside || target.placement === "root"
      ? siblings.length
      : siblings.indexOf(destination!) + (target.placement === "after" ? 1 : 0);
  const oldSiblings = source.parent ? source.parent.children : roots;
  const oldIndex = oldSiblings.indexOf(source);
  oldSiblings.splice(oldIndex, 1);
  if (siblings === oldSiblings && oldIndex < insertion) insertion--;

  const firstSection = siblings.findIndex((block) => block.section);
  const boundary = firstSection < 0 ? siblings.length : firstSection;
  insertion = source.section ? Math.max(boundary, insertion) : Math.min(boundary, insertion);
  if (siblings === oldSiblings && insertion === oldIndex) return null;
  const depthDelta = source.section ? (parent ? parent.depth + 1 : 1) - source.depth : 0;
  const relevel = (block: Block) => {
    if (block.section) {
      block.depth += depthDelta;
      block.lines[0].text = block.lines[0].text.replace(/^#+/, "#".repeat(block.depth));
    }
    block.children.forEach(relevel);
  };
  relevel(source);
  siblings.splice(insertion, 0, source);

  const output: SourceLine[] = [];
  preamble.forEach((line) => {
    output.push(line);
  });

  const write = (block: Block) => {
    while (output.length > 0 && !output[output.length - 1].text.trim()) {
      output.pop();
    }
    if (output.length > 0) {
      output.push({ text: "" });
    }

    let startIdx = 0;
    while (startIdx < block.lines.length && !block.lines[startIdx].text.trim()) {
      startIdx++;
    }
    let endIdx = block.lines.length;
    while (endIdx > startIdx && !block.lines[endIdx - 1].text.trim()) {
      endIdx--;
    }

    const trimmedLines = block.lines.slice(startIdx, endIdx);
    output.push(...trimmedLines);

    block.children.forEach(write);
  };
  roots.forEach(write);

  while (output.length > 0 && !output[output.length - 1].text.trim()) {
    output.pop();
  }
  const text = output.map((line) => line.text).join("\n");
  if (text === state.doc.toString()) return null;
  const lineMap = new Map<number, number>();
  const offsets: number[] = [];
  let offset = 0;
  output.forEach((line, index) => {
    offsets.push(offset);
    if (line.source !== undefined) lineMap.set(line.source, index);
    offset += line.text.length + 1;
  });
  const mapPosition = (position: number) => {
    const line = state.doc.lineAt(position);
    const index = lineMap.get(line.number - 1);
    if (index === undefined) return Math.min(position, text.length);
    const column = position - line.from + output[index].text.length - line.length;
    return offsets[index] + Math.max(0, Math.min(column, output[index].text.length));
  };
  return {
    changes: { from: 0, to: state.doc.length, insert: text },
    selection: EditorSelection.create(
      state.selection.ranges.map((range) => EditorSelection.range(mapPosition(range.anchor), mapPosition(range.head))),
      state.selection.mainIndex,
    ),
    annotations: [outlineMoveMapping.of(lineMap), isolateHistory.of("full")],
    userEvent: "move.scene",
  };
}
