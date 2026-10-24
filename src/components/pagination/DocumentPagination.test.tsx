import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { newProject } from "../../document/project";
import { defaultEditorPreferences } from "../settings/editorPreferences";
import { defaultPdfSettings } from "../../pdf/pdfSettings";
import { PageNumberPill, pageAtLine, useDocumentPagination, type PaginationSettings } from "./DocumentPagination";

// @ts-expect-error React testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const layout: PaginationSettings = { paperSize: "letter", fontFamily: "courier-prime-sans", autoContd: true,
  elementFormats: defaultPdfSettings().elementFormats, scriptFonts: {} };
function response(breaks: number[]) { return { ok: true, json: async () => ({ breaks, hasTitlePage: false }) }; }

describe("exact mobile pagination", () => {
  it("maps one-based break lines and excludes title pages from numbered pages", () => {
    expect(pageAtLine({ breaks: [], hasTitlePage: false }, 1)).toEqual({ current: 1, total: 1 });
    expect(pageAtLine({ breaks: [7, 15], hasTitlePage: false }, 6)).toEqual({ current: 1, total: 3 });
    expect(pageAtLine({ breaks: [7, 15], hasTitlePage: false }, 7)).toEqual({ current: 2, total: 3 });
    expect(pageAtLine({ breaks: [4, 10], hasTitlePage: true }, 1)).toEqual({ current: 1, total: 2 });
    expect(pageAtLine({ breaks: [4, 10], hasTitlePage: true }, 10)).toEqual({ current: 2, total: 2 });
  });
  it("coalesces rapid changes, serializes requests and rejects stale document results", async () => {
    vi.useFakeTimers();
    let finishFirst!: (value: ReturnType<typeof response>) => void;
    const fetchMock = vi.fn().mockImplementationOnce(() => new Promise((resolve) => { finishFirst = resolve; })).mockResolvedValue(response([3]));
    vi.stubGlobal("fetch", fetchMock);
    const host = document.createElement("div"); const root = createRoot(host);
    function Harness({ id, text, paper = "letter" }: { id: string; text: string; paper?: "letter" | "a4" }) {
      const result = useDocumentPagination(id, text, { ...layout, paperSize: paper });
      return <span>{result?.result ? result.result.breaks.join(",") : "pending"}</span>;
    }
    try {
      await act(async () => root.render(<Harness id="first" text="Old" />));
      await act(async () => vi.advanceTimersByTimeAsync(200));
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await act(async () => root.render(<Harness id="second" text="New" />));
      await act(async () => root.render(<Harness id="second" text="Newest" paper="a4" />));
      await act(async () => vi.advanceTimersByTimeAsync(200));
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(host.textContent).toBe("pending");
      await act(async () => finishFirst(response([99])));
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(host.textContent).toBe("3");
      const body = JSON.parse(fetchMock.mock.calls[1][1].body);
      expect(body.fountainText).toBe("Newest"); expect(body.settings.paperSize).toBe("a4");
    } finally { await act(async () => root.unmount()); }
  });
  it("follows the cursor and dims the pill without hiding it or changing export size", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([3])));
    const project = newProject("Film"); project.bundle.scripts[0].content = "Action.\n\nMore action.";
    project.bundle.settings.paperSize = "letter";
    const host = document.createElement("div"); document.body.appendChild(host);
    const editorHost = document.createElement("div"); document.body.appendChild(editorHost);
    const editor = new EditorView({ parent: editorHost, state: EditorState.create({ doc: project.bundle.scripts[0].content }) });
    const root = createRoot(host);
    const render = (dimmed: boolean) => root.render(<PageNumberPill project={project} preferences={{ ...defaultEditorPreferences, paginationPaperSize: "a4" }} editor={editor} dimmed={dimmed} />);
    try {
      await act(async () => render(false));
      await act(async () => vi.advanceTimersByTimeAsync(200));
      expect(host.textContent).toBe("Page 1 / 2");
      await act(async () => editor.dispatch({ selection: { anchor: editor.state.doc.line(3).from } }));
      expect(host.textContent).toBe("Page 2 / 2");
      await act(async () => render(true));
      expect(host.querySelector(".pagination-pill.is-dimmed")).not.toBeNull();
      expect(host.textContent).toBe("Page 2 / 2");
      expect(project.bundle.settings.paperSize).toBe("letter");
    } finally { await act(async () => root.unmount()); editor.destroy(); editorHost.remove(); host.remove(); }
  });
  it("shows unavailable on Rust failure instead of a JavaScript estimate", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, text: async () => "Renderer unavailable" }));
    const host = document.createElement("div"); const root = createRoot(host);
    try {
      await act(async () => root.render(<PageNumberPill project={newProject()} preferences={defaultEditorPreferences} editor={null} dimmed={false} />));
      await act(async () => vi.advanceTimersByTimeAsync(200));
      expect(host.textContent).toBe("Page —");
      expect(host.querySelector('[role="status"]')?.getAttribute("aria-label")).toContain("Renderer unavailable");
    } finally { await act(async () => root.unmount()); }
  });
});
