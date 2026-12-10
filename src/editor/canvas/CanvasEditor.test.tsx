import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import type { ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { CanvasEditor, panEditedElementIntoView } from "./CanvasEditor";

const drawing = vi.hoisted(() => ({
  load: vi.fn(),
  serialize: vi.fn(),
  version: 1,
  change: undefined as ExcalidrawProps["onChange"],
  api: undefined as ExcalidrawImperativeAPI | undefined,
  exportPng: vi.fn(),
  exportSvg: vi.fn(),
  writeDocument: vi.fn(),
}));

vi.mock("../../platform/files", () => ({ writeDocument: drawing.writeDocument }));
vi.mock("@excalidraw/excalidraw", () => ({
  Excalidraw: ({ onChange, excalidrawAPI, children }: ExcalidrawProps) => {
    drawing.change = onChange;
    if (drawing.api) excalidrawAPI?.(drawing.api);
    return <div>{children}</div>;
  },
  MainMenu: Object.assign(({ children }: { children: React.ReactNode }) => <>{children}</>, {
    Item: ({ onSelect, children }: { onSelect: () => void; children: React.ReactNode }) =>
      <button type="button" onClick={onSelect}>{children}</button>,
    DefaultItems: { ClearCanvas: () => null },
  }),
  loadFromBlob: drawing.load,
  getSceneVersion: () => drawing.version,
  serializeAsJSON: drawing.serialize,
  exportToBlob: drawing.exportPng,
  exportToSvg: drawing.exportSvg,
  CaptureUpdateAction: { NEVER: "never" },
  newElementWith: (element: object, patch: object) => ({ ...element, ...patch }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

it("keeps the editor opened by a canvas tap focused without swallowing ordinary taps", async () => {
  drawing.load.mockResolvedValue({ elements: [] });
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  environment.IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(<CanvasEditor title="Storyboard" source="{}" onChange={vi.fn()} onPendingChange={vi.fn()} />));
    const section = host.querySelector("section")!;
    const surface = section.appendChild(document.createElement("canvas"));
    const tap = () => {
      const event = new TouchEvent("touchstart", {
        bubbles: true, cancelable: true, touches: [{} as Touch],
      });
      surface.dispatchEvent(event);
      return event;
    };

    expect(tap().defaultPrevented).toBe(false);
    const editor = document.createElement("textarea");
    editor.className = "excalidraw-wysiwyg";
    surface.addEventListener("touchstart", () => section.appendChild(editor), { once: true });
    expect(tap().defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(editor);
    expect(tap().defaultPrevented).toBe(false);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete environment.IS_REACT_ACT_ENVIRONMENT;
  }
});

it("flushes pending canvas changes synchronously without marking the initial scene edited", async () => {
  const source = '{"type":"excalidraw","version":2,"elements":[]}';
  const updated = '{"type":"excalidraw","version":2,"elements":[{"type":"rectangle"}]}';
  drawing.load.mockResolvedValue({ elements: [] });
  drawing.serialize.mockReturnValue(updated);
  const change = vi.fn();
  let pending: (() => void) | null = null;
  const track = (callback: (() => void) | null) => { pending = callback; };
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await act(async () => root.render(<CanvasEditor title="Storyboard" source={source} onChange={change} onPendingChange={track} />));
    expect(drawing.load).toHaveBeenCalledOnce();
    const empty = [] as const;
    const state = {} as Parameters<NonNullable<ExcalidrawProps["onChange"]>>[1];
    const files = {};
    drawing.change?.(empty, state, files);
    expect(pending).toBeNull();
    drawing.version++;
    drawing.change?.(empty, state, files);
    expect(change).not.toHaveBeenCalled();
    expect(pending).toBeTypeOf("function");
    (pending as (() => void) | null)?.();
    expect(change).toHaveBeenCalledExactlyOnceWith(updated);
    expect(pending).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete environment.IS_REACT_ACT_ENVIRONMENT;
  }
});

it("exports Canvas images through the Android document writer", async () => {
  drawing.load.mockResolvedValue({ elements: [] });
  drawing.writeDocument.mockResolvedValue(true);
  drawing.exportPng.mockResolvedValue({ arrayBuffer: async () => new Uint8Array([137, 80, 78, 71]).buffer });
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  drawing.exportSvg.mockResolvedValue(svg);
  drawing.api = {
    getSceneElements: () => [{ id: "box", type: "rectangle" }],
    getAppState: () => ({ selectedElementIds: {}, exportBackground: true, exportWithDarkMode: false, exportEmbedScene: false }),
    getFiles: () => ({}),
  } as unknown as ExcalidrawImperativeAPI;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  async function click(label: string) {
    const button = [...document.querySelectorAll("button")].find((item) => item.textContent === label);
    expect(button).toBeDefined();
    await act(async () => button?.click());
  }
  try {
    await act(async () => root.render(<CanvasEditor title="Storyboard" source="{}" onChange={vi.fn()} onPendingChange={vi.fn()} />));
    await act(async () => { window.dispatchEvent(new Event("actone:canvas-export-image")); });
    await click("Save PNG");
    expect(drawing.writeDocument).toHaveBeenLastCalledWith("Storyboard.png", new Uint8Array([137, 80, 78, 71]), "image/png");
    await act(async () => { window.dispatchEvent(new Event("actone:canvas-export-image")); });
    await click("Save SVG");
    expect(drawing.writeDocument).toHaveBeenLastCalledWith("Storyboard.svg", new TextEncoder().encode(svg.outerHTML), "image/svg+xml");
  } finally {
    await act(async () => root.unmount());
    drawing.api = undefined;
    host.remove();
    delete environment.IS_REACT_ACT_ENVIRONMENT;
  }
});

it("keeps the image in place when accepting a resized copy", async () => {
  drawing.load.mockResolvedValue({ elements: [], files: {} });
  const file = { id: "original", dataURL: "data:image/png;base64,AAAA", mimeType: "image/png", created: 1 };
  const element = { id: "image", type: "image", fileId: "original", x: 24, y: 55, width: 120, height: 60 };
  const addFiles = vi.fn();
  const updateScene = vi.fn();
  drawing.api = { addFiles, updateScene, getSceneElements: () => [element] } as unknown as ExcalidrawImperativeAPI;
  vi.stubGlobal("Image", class {
    src = "";
    naturalWidth = 4800;
    naturalHeight = 2400;
    decode = async () => {};
  });
  const draw = vi.fn();
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: draw } as unknown as CanvasRenderingContext2D);
  const data = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/webp;base64,AA");
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  async function click(label: string) {
    const button = [...document.querySelectorAll("button")].find((item) => item.textContent === label);
    expect(button).toBeDefined();
    await act(async () => button?.click());
  }
  try {
    await act(async () => root.render(<CanvasEditor title="Storyboard" source="{}" onChange={vi.fn()} onPendingChange={vi.fn()} />));
    const state = {} as Parameters<NonNullable<ExcalidrawProps["onChange"]>>[1];
    await act(async () => drawing.change?.([], state, {}));
    drawing.version++;
    await act(async () => drawing.change?.(
      [element] as unknown as Parameters<NonNullable<ExcalidrawProps["onChange"]>>[0], state,
      { original: file } as unknown as Parameters<NonNullable<ExcalidrawProps["onChange"]>>[2],
    ));
    await click("Optimize image");
    expect(draw).toHaveBeenCalledWith(expect.anything(), 0, 0, 2400, 1200);
    await click("Use optimized");
    const [asset] = addFiles.mock.calls[0][0];
    expect(asset).toMatchObject({ mimeType: "image/webp", dataURL: "data:image/webp;base64,AA" });
    expect(updateScene).toHaveBeenCalledWith({
      elements: [{ ...element, fileId: asset.id }], captureUpdate: "never",
    });
  } finally {
    await act(async () => root.unmount());
    context.mockRestore();
    data.mockRestore();
    vi.unstubAllGlobals();
    drawing.api = undefined;
    host.remove();
    delete environment.IS_REACT_ACT_ENVIRONMENT;
  }
});

it("pans an edited container shape into view when the canvas shrinks for the keyboard", () => {
  const updateScene = vi.fn();
  const circle = { id: "circle-1", type: "ellipse", y: 400, height: 140, isDeleted: false };
  const text = { id: "text-1", type: "text", y: 450, height: 40, containerId: "circle-1", isDeleted: false };
  const editor = {
    getAppState: () => ({ editingTextElement: text, scrollY: 0, zoom: { value: 1 } }),
    getSceneElements: () => [circle, text],
    updateScene,
  } as unknown as ExcalidrawImperativeAPI;

  panEditedElementIntoView(editor, 360);
  // maxBottom = 360 - 76 = 284; circle bottom is 540 -> scrollY = 284 - 540 = -256
  expect(updateScene).toHaveBeenCalledWith({ appState: { scrollY: -256 }, captureUpdate: "never" });

  updateScene.mockClear();
  const alreadyVisible = {
    getAppState: () => ({ editingTextElement: text, scrollY: -256, zoom: { value: 1 } }),
    getSceneElements: () => [circle, text],
    updateScene,
  } as unknown as ExcalidrawImperativeAPI;
  panEditedElementIntoView(alreadyVisible, 360);
  expect(updateScene).not.toHaveBeenCalled();
});

it("confirms and resets the canvas when requested from the command palette", async () => {
  drawing.load.mockResolvedValue({ elements: [] });
  const resetScene = vi.fn();
  drawing.api = { resetScene } as unknown as ExcalidrawImperativeAPI;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await act(async () => root.render(<CanvasEditor title="Storyboard" source="{}" onChange={vi.fn()} onPendingChange={vi.fn()} />));
    await act(async () => { window.dispatchEvent(new Event("actone:canvas-reset")); });
    const confirm = [...document.querySelectorAll("button")].find((item) => item.textContent === "Reset the canvas");
    expect(confirm).toBeDefined();
    await act(async () => confirm?.click());
    expect(resetScene).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    drawing.api = undefined;
    host.remove();
    delete environment.IS_REACT_ACT_ENVIRONMENT;
  }
});
