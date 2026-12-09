import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { addScriptToProject, newProject, openProject, projectBytes, updateProjectText } from "./project";
import { handleMockActoneInvoke } from "../test/mockNativeActone";

const provider = vi.hoisted(() => ({
  pick: vi.fn(),
  write: vi.fn(),
  edit: undefined as ((text: string, cursor: number) => void) | undefined,
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: Record<string, unknown>) => handleMockActoneInvoke(cmd, args) }));
vi.mock("@tauri-apps/plugin-fs", () => ({ writeFile: provider.write }));
vi.mock("../platform/files", async (load) => ({
  ...await load<typeof import("../platform/files")>(),
  pickProject: provider.pick,
}));
vi.mock("../components/WelcomeScreen", () => ({
  WelcomeScreen: ({ onOpen }: { onOpen: () => void }) => <button onClick={onOpen}>Open test project</button>,
}));
vi.mock("../editor/ScreenplayEditor", () => ({
  ScreenplayEditor: ({ initialText, onChange }: {
    initialText: string;
    onChange: (text: string, cursor: number) => void;
  }) => {
    provider.edit = onChange;
    return <output>{initialText}</output>;
  },
}));
vi.mock("../components/DocumentDropdownMenu", () => ({
  DocumentDropdownMenu: ({ onSelectScript }: { onSelectScript: (index: number) => void }) =>
    <button onClick={() => onSelectScript(1)}>Switch to second document</button>,
}));
vi.mock("../components/pagination/DocumentPagination", () => ({ PageNumberPill: () => null }));

const path = "content://com.android.providers.downloads.documents/document/12";
const nativeWindow = window as Window & { __TAURI_INTERNALS__?: unknown };
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let disk: Uint8Array;

async function click(label: string) {
  const button = Array.from(host.querySelectorAll("button")).find((item) => item.textContent === label);
  if (!button) throw new Error("Button missing: " + label);
  await act(async () => button.click());
}

async function edit(text: string) {
  await act(async () => provider.edit?.(text, text.length));
}

async function autosave() {
  await act(async () => vi.advanceTimersByTimeAsync(30_000));
}

async function savedDocuments() {
  const reopened = await openProject(disk, "Film.actone", path);
  return reopened.bundle.scripts.map((script) => script.content);
}

beforeEach(async () => {
  vi.useFakeTimers();
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  nativeWindow.__TAURI_INTERNALS__ = {};
  localStorage.setItem("actone-auto-save-interval", "30000");
  const second = addScriptToProject(updateProjectText(newProject("Film"), "INT. FIRST - DAY", 0), "Notes", "markdown");
  disk = await projectBytes(updateProjectText(second, "Original notes", 0));
  provider.pick.mockImplementation(async () => ({ path, bytes: disk, name: "Film.actone" }));
  provider.write.mockImplementation(async (_path: string, bytes: Uint8Array) => { disk = bytes; });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<App />));
  await click("Open test project");
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  localStorage.clear();
  delete nativeWindow.__TAURI_INTERNALS__;
  delete environment.IS_REACT_ACT_ENVIRONMENT;
  provider.edit = undefined;
  vi.resetAllMocks();
  vi.useRealTimers();
});

describe("Android document provider autosave", () => {
  it("preserves the saved revision and newer edits when switching documents during a write", async () => {
    let finishWrite: (() => void) | undefined;
    provider.write.mockImplementationOnce((_path: string, bytes: Uint8Array) => new Promise<void>((resolve) => {
      finishWrite = () => { disk = bytes; resolve(); };
    }));
    await edit("INT. FIRST REVISION - DAY");
    const previousEditor = provider.edit;
    await autosave();
    expect(provider.write).toHaveBeenCalledTimes(1);
    expect(finishWrite).toBeDefined();

    await click("Switch to second document");
    await act(async () => previousEditor?.("STALE EDITOR EVENT", 0));
    expect(host.querySelector("output")?.textContent).toBe("Original notes");
    await edit("Revised notes");
    await act(async () => finishWrite?.());
    expect(await savedDocuments()).toEqual(["INT. FIRST REVISION - DAY", "Original notes"]);

    await autosave();
    expect(provider.write).toHaveBeenCalledTimes(2);
    expect(await savedDocuments()).toEqual(["INT. FIRST REVISION - DAY", "Revised notes"]);
  });

  it("keeps edits available for retry when a provider denies overwrite", async () => {
    provider.write.mockRejectedValueOnce(new Error("Permission Denial"));
    await edit("INT. UNSAVED REVISION - NIGHT");
    await autosave();
    expect(provider.write).toHaveBeenCalledTimes(1);
    expect(await savedDocuments()).toEqual(["INT. FIRST - DAY", "Original notes"]);
    expect(host.querySelector("output")?.textContent).toBe("INT. UNSAVED REVISION - NIGHT");

    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(provider.write).toHaveBeenCalledTimes(2);
    expect(await savedDocuments()).toEqual(["INT. UNSAVED REVISION - NIGHT", "Original notes"]);
  });
});

