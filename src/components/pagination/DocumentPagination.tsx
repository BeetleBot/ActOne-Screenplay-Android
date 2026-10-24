import { railPaginationEffect } from "../../editor/rail";
import { useEffect, useRef, useState } from "react";
import { Compartment, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import type { EditorPreferences } from "../settings/editorPreferences";
import { pdfSettingsFromProject, type ElementFormats } from "../../pdf/pdfSettings";
import type { Project } from "../../document/project";

export interface PaginationSettings {
  paperSize: "letter" | "a4";
  fontFamily: EditorPreferences["fontFamily"];
  autoContd: boolean;
  elementFormats: ElementFormats;
  scriptFonts: Record<string, string>;
}
export interface PaginationResult { breaks: number[]; hasTitlePage: boolean }
interface LayoutSnapshot { key: string; result?: PaginationResult; error?: string }

export function pageAtLine(result: PaginationResult, line: number) {
  const passed = result.breaks.filter((start) => start <= line).length;
  // Desktop numbers screenplay body pages independently of the title page.
  const total = Math.max(1, result.breaks.length + (result.hasTitlePage ? 0 : 1));
  return { current: Math.min(total, Math.max(1, passed + (result.hasTitlePage ? 0 : 1))), total };
}

export async function calculatePagination(text: string, settings: PaginationSettings): Promise<PaginationResult> {
  const request = { fountainText: text, settings };
  if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<PaginationResult>("get_page_breaks", request);
  }
  if (import.meta.env.DEV) {
    const response = await fetch("/__actone/pdf/pagination", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json() as Promise<PaginationResult>;
  }
  throw new Error("Precise page numbers require the Android app.");
}

/** Debounce edits and serialize native layout requests, keeping only the latest queued revision. */
export function useDocumentPagination(documentKey: string, text: string, settings: PaginationSettings) {
  const key = JSON.stringify([documentKey, text, settings]);
  const [snapshot, setSnapshot] = useState<LayoutSnapshot | null>(null);
  const running = useRef(false);
  const pending = useRef<(() => Promise<void>) | null>(null);
  useEffect(() => {
    let cancelled = false;
    const [, revision, layout] = JSON.parse(key) as [string, string, PaginationSettings];
    const job = async () => {
      try {
        const result = await calculatePagination(revision, layout);
        if (!cancelled) setSnapshot({ key, result });
      } catch (error) {
        if (!cancelled) setSnapshot({ key, error: error instanceof Error ? error.message : "Page number calculation failed." });
      }
    };
    const drain = async () => {
      if (running.current) return;
      running.current = true;
      try {
        while (pending.current) {
          const next = pending.current;
          pending.current = null;
          await next();
        }
      } finally { running.current = false; }
    };
    const timer = window.setTimeout(() => { pending.current = job; void drain(); }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (pending.current === job) pending.current = null;
    };
  }, [key]);
  return snapshot?.key === key ? snapshot : null;
}

interface PageNumberPillProps {
  project: Project;
  preferences: EditorPreferences;
  editor: EditorView | null;
  dimmed: boolean;
}

export function PageNumberPill({ project, preferences, editor, dimmed }: PageNumberPillProps) {
  const document = project.bundle.scripts[project.activeScript];
  const text = document.content;
  const exportSettings = pdfSettingsFromProject(project.bundle.settings);
  const settings: PaginationSettings = {
    paperSize: preferences.paginationPaperSize,
    fontFamily: preferences.fontFamily,
    autoContd: preferences.autoContdEnabled,
    elementFormats: exportSettings.elementFormats,
    scriptFonts: exportSettings.scriptFonts,
  };
  const snapshot = useDocumentPagination(`${project.id}:${document.fileName}`, text, settings);
  useEffect(() => {
    if (!editor || !editor.dom.isConnected) return;
    editor.dispatch({ effects: railPaginationEffect.of(snapshot?.result ? { source: text, ...snapshot.result } : null) });
  }, [editor, snapshot, text]);
  const [selection, setSelection] = useState<{ editor: EditorView; line: number } | null>(null);
  useEffect(() => {
    if (!editor) return;
    const compartment = new Compartment();
    const updateLine = () => setSelection({ editor, line: editor.state.doc.lineAt(editor.state.selection.main.head).number });
    updateLine();
    editor.dispatch({ effects: StateEffect.appendConfig.of(compartment.of(EditorView.updateListener.of((update) => {
      if (update.selectionSet || update.docChanged) updateLine();
    }))) });
    return () => { if (editor.dom.isConnected) editor.dispatch({ effects: compartment.reconfigure([]) }); };
  }, [editor]);
  const line = selection?.editor === editor ? selection.line : 1;
  const pages = snapshot?.result ? pageAtLine(snapshot.result, line) : null;
  const size = settings.paperSize === "a4" ? "A4" : "US Letter";
  const label = pages ? `Page ${pages.current} of ${pages.total}, ${size}`
    : snapshot?.error ? `Page number unavailable: ${snapshot.error}` : `Calculating page number for ${size}`;
  return <div className={`pagination-pill${dimmed ? " is-dimmed" : ""}`} role="status" aria-live="off" aria-label={label}
    aria-busy={!snapshot} title={label}>
    <span>{pages ? `Page ${pages.current} / ${pages.total}` : snapshot?.error ? "Page —" : "Page …"}</span>
  </div>;
}
