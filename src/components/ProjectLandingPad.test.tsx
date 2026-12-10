import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ProjectLandingPad } from "./ProjectLandingPad";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it("offers screenplay, prose, Canvas and import actions", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const onCreateScript = vi.fn();
  const onImport = vi.fn();
  const onCreateCanvas = vi.fn();
  await act(async () => root.render(<ProjectLandingPad projectName="My Film" onCreateProse={vi.fn()} onCreateScript={onCreateScript} onImport={onImport} onCreateCanvas={onCreateCanvas} />));
  const buttons = container.querySelectorAll("button");
  expect(buttons).toHaveLength(4);
  expect(container.textContent).toContain("My Film");
  expect(container.querySelector("h1")?.textContent).toBe("Create a file to start writing");
  expect(container.textContent).not.toContain("ActOne Screenplay");
  expect(buttons[1].disabled).toBe(false);
  expect(buttons[1].textContent).toContain(".md");
  await act(async () => { buttons[0].click(); buttons[1].click(); buttons[2].click(); buttons[3].click(); });
  expect(onCreateScript).toHaveBeenCalledTimes(1);
  expect(onCreateCanvas).toHaveBeenCalledTimes(1);
  expect(onImport).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
});
