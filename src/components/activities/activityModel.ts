import { StateEffect, StateField, type Extension } from "@codemirror/state";
import { invertedEffects, isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import type { Project } from "../../document/project";
import { LineType, parseScreenplay, stripFormatting } from "../../parser";

export type ActivityPage = "markers" | "notepad" | "parking" | "tasks";
export interface TaskItem { id: string; text: string; completed: boolean; createdAt: number; completedAt?: number }
export type ActivityDataKey = "notepad" | "parking" | "todos";
export interface ParkedItem { id: string; text: string; createdAt: number }
export interface MarkerItem {
  id: string;
  index: number;
  description: string;
  color: string;
  context: string;
  sceneNumber?: string;
  storylines: string[];
}

function scriptValue(project: Project, key: ActivityDataKey): unknown {
  const value: unknown = project.bundle.settings[key];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return (value as Record<string, unknown>)[project.bundle.scripts[project.activeScript].fileName];
  }
  return value;
}

export function readNotepad(project: Project): string {
  const value = scriptValue(project, "notepad");
  return typeof value === "string" ? value : "";
}

export function readParking(project: Project): ParkedItem[] {
  const value = scriptValue(project, "parking");
  return Array.isArray(value) ? value.filter((item): item is ParkedItem => Boolean(item) &&
    typeof item.id === "string" && typeof item.text === "string" && typeof item.createdAt === "number") : [];
}

export function readTasks(project: Project): TaskItem[] {
  const value = scriptValue(project, "todos");
  return Array.isArray(value) ? value.filter((item): item is TaskItem => Boolean(item) &&
    typeof item.id === "string" && typeof item.text === "string" && typeof item.completed === "boolean" &&
    typeof item.createdAt === "number") : [];
}

/** Keep the desktop's filename-keyed bundle format, including legacy shared values. */
export function updateActivityData(project: Project, key: ActivityDataKey, value: string | ParkedItem[] | TaskItem[]): Project {
  const previous: unknown = project.bundle.settings[key];
  const keyed = previous && typeof previous === "object" && !Array.isArray(previous)
    ? previous as Record<string, unknown>
    : Object.fromEntries(project.bundle.scripts.map((script) => [script.fileName, previous ?? (key === "notepad" ? "" : [])]));
  const fileName = project.bundle.scripts[project.activeScript].fileName;
  return { ...project, updatedAt: Date.now(), bundle: { ...project.bundle, settings: {
    ...project.bundle.settings, [key]: { ...keyed, [fileName]: value },
  } } };
}

/** One forward pass: context stops at a section, matching the desktop marker list. */
export function collectMarkers(source: string): MarkerItem[] {
  const result: MarkerItem[] = [];
  let context = "Introduction";
  let sceneNumber: string | undefined;
  let storylines: string[] = [];
  parseScreenplay(source).lines.forEach((line, index) => {
    if (line.type === LineType.heading || line.type === LineType.section) {
      context = stripFormatting(line.text.replace(/#[^#\s]+#\s*/g, "")).replace(/^[.#= ]+/, "").trim();
      sceneNumber = line.type === LineType.heading ? line.sceneNumber : undefined;
      storylines = line.type === LineType.heading ? line.storylines ?? [] : [];
    }
    if (line.marker) result.push({ id: line.id, index, context, sceneNumber, storylines,
      description: line.marker.description.replace(/\s+/g, " ").trim() || "Marker",
      color: line.marker.color || "orange" });
  });
  return result;
}

export function markerColor(color: string): string | undefined {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  return ["blue", "brown", "cyan", "green", "magenta", "orange", "pink", "purple", "red", "yellow"].includes(color)
    ? `var(--scene-color-${color})` : undefined;
}

export function filterMarkers(markers: MarkerItem[], query: string, color: string | null): MarkerItem[] {
  const search = query.trim().toLocaleLowerCase();
  return markers.filter((marker) => (!color || marker.color === color) && (!search ||
    [marker.description, marker.context, marker.sceneNumber ?? "", ...marker.storylines].some((value) => value.toLocaleLowerCase().includes(search))));
}

export const parkingEffect = StateEffect.define<ParkedItem[]>();
export const parkingField = StateField.define<ParkedItem[]>({
  create: () => [],
  update(items, transaction) {
    for (const effect of transaction.effects) if (effect.is(parkingEffect)) items = effect.value;
    return items;
  },
});

/** Text and bundle metadata travel through the same undo transaction. */
export function parkingHistory(initial: ParkedItem[]): Extension {
  return [parkingField.init(() => initial), invertedEffects.of((transaction) =>
    transaction.effects.some((effect) => effect.is(parkingEffect))
      ? [parkingEffect.of(transaction.startState.field(parkingField))] : [])];
}

export interface SelectionRange { from: number; to: number }

export function parkSelection(view: EditorView, range: SelectionRange = view.state.selection.main): boolean {
  if (view.composing || view.state.readOnly || range.from < 0 || range.to > view.state.doc.length || range.to <= range.from) return false;
  const text = view.state.sliceDoc(range.from, range.to);
  if (!text.trim()) return false;
  const item: ParkedItem = { id: `parked-${crypto.randomUUID()}`, text, createdAt: Date.now() };
  view.dispatch({ changes: { from: range.from, to: range.to, insert: "" }, selection: { anchor: range.from },
    effects: parkingEffect.of([item, ...view.state.field(parkingField)]), annotations: isolateHistory.of("full"), userEvent: "parking.add" });
  return true;
}

export function restoreParkedItem(view: EditorView, id: string): boolean {
  if (view.composing || view.state.readOnly) return false;
  const items = view.state.field(parkingField);
  const item = items.find((entry) => entry.id === id);
  if (!item) return false;
  const position = view.state.selection.main.from;
  const text = item.text.endsWith("\n") ? item.text : `${item.text}\n`;
  view.dispatch({ changes: { from: position, insert: text }, selection: { anchor: position + text.length },
    effects: parkingEffect.of(items.filter((entry) => entry.id !== id)), annotations: isolateHistory.of("full"), userEvent: "parking.restore" });
  return true;
}

export function deleteParkedItem(view: EditorView, id: string): boolean {
  if (view.composing || view.state.readOnly) return false;
  const items = view.state.field(parkingField);
  if (!items.some((item) => item.id === id)) return false;
  view.dispatch({ effects: parkingEffect.of(items.filter((item) => item.id !== id)), annotations: isolateHistory.of("full"), userEvent: "parking.delete" });
  return true;
}
