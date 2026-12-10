import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { WelcomeScreen } from "./WelcomeScreen";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("WelcomeScreen component", () => {
  it("shows website, Discord and the package version without the rotating greeting", async () => {
    const { version } = await import("../../package.json");
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WelcomeScreen
          recent={[]}
          onNew={vi.fn()}
          onOpen={vi.fn()}
          onImport={vi.fn()}
          onRecent={vi.fn()}
          busy={false}
        />
      );
    });
    expect(container.querySelector(".welcome-website")?.getAttribute("href")).toBe("https://iyal.ink");
    expect(container.querySelector(".welcome-discord")?.getAttribute("href")).toBe("https://discord.gg/zpFPpdAxnW");
    expect(container.querySelector(".welcome-meta")?.textContent).toContain(`Version ${version}`);
    expect(container.querySelector(".welcome-meta")?.textContent).toContain(`© ${new Date().getFullYear()} iyal.ink`);
    expect(container.querySelector(".welcome-greeting")).toBeNull();
    expect(container.querySelector(".welcome-empty")?.textContent).toContain("Ready for Act One");
    await act(async () => { root.unmount(); });
  });

  it("shows a project thumbnail and restores the script icon when it fails", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    const recent = [
      { id: "latest", name: "Latest", updatedAt: 3, thumbnailSrc: "/latest-thumbnail.png", genre: "Thriller", logline: "A witness vanishes before dawn." },
      { id: "cover", name: "With cover", updatedAt: 2, thumbnailSrc: "/project-thumbnail.png" },
      { id: "plain", name: "Plain", updatedAt: 1 },
    ];
    await act(async () => root.render(
      <WelcomeScreen recent={recent} onNew={vi.fn()} onOpen={vi.fn()} onImport={vi.fn()} onRecent={vi.fn()} busy={false} />
    ));
    expect(container.textContent).toContain("Thriller");
    expect(container.textContent).toContain("A witness vanishes before dawn.");
    const thumbnails = container.querySelectorAll(".welcome-script-thumb");
    expect(thumbnails[0].querySelector("img")?.getAttribute("src")).toBe("/latest-thumbnail.png");
    const image = thumbnails[1].querySelector("img")!;
    expect(image.getAttribute("src")).toBe("/project-thumbnail.png");
    expect(thumbnails[2].querySelector(".thumb-line")).not.toBeNull();
    await act(async () => { image.dispatchEvent(new Event("error")); });
    expect(thumbnails[1].querySelector("img")).toBeNull();
    expect(thumbnails[1].querySelector(".thumb-line")).not.toBeNull();
    await act(async () => root.unmount());
  });

  it("renders New project, Open, Import, and Templates buttons, handling clicks", async () => {
    const onNew = vi.fn();
    const onOpen = vi.fn();
    const onImport = vi.fn();
    const onTemplates = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <WelcomeScreen
          recent={[]}
          onNew={onNew}
          onOpen={onOpen}
          onImport={onImport}
          onTemplates={onTemplates}
          onRecent={vi.fn()}
          busy={false}
        />
      );
    });

    const buttons = Array.from(container.querySelectorAll("button"));
    const newBtn = buttons.find((b) => b.getAttribute("aria-label") === "New project");
    const openBtn = buttons.find((b) => b.getAttribute("aria-label") === "Open .actone");
    const importBtn = buttons.find((b) => b.getAttribute("aria-label") === "Import screenplay");
    const templatesBtn = buttons.find((b) => b.getAttribute("aria-label") === "Story structures and beat sheets");

    expect(newBtn).toBeDefined();
    expect(openBtn).toBeDefined();
    expect(importBtn).toBeDefined();
    expect(templatesBtn).toBeDefined();
    expect(container.querySelector(".editor-bottom-dock")).toBeNull();

    await act(async () => {
      newBtn?.click();
      openBtn?.click();
      importBtn?.click();
      templatesBtn?.click();
    });
    expect(onNew).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onTemplates).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders recent projects newest-first with location hints and triggers onRecent", async () => {
    const onRecent = vi.fn();
    const recent = [
      { id: "proj-2", name: "Second Story", updatedAt: Date.now() - 5000, filePath: "/storage/Scripts/Second.actone" },
      { id: "proj-1", name: "First Draft", updatedAt: Date.now() - 1000 },
    ];
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <WelcomeScreen
          recent={recent}
          onNew={vi.fn()}
          onOpen={vi.fn()}
          onImport={vi.fn()}
          onRecent={onRecent}
          busy={false}
        />
      );
    });

    const rows = Array.from(container.querySelectorAll(".recent-row"));
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("First Draft");
    expect(rows[0].textContent).toContain("Continue Writing");
    expect(rows[0].textContent).toContain("On device");
    expect(rows[1].textContent).toContain("Second Story");
    expect(rows[1].textContent).toContain("Scripts");

    await act(async () => {
      (rows[0] as HTMLButtonElement).click();
    });
    expect(onRecent).toHaveBeenCalledWith("proj-1");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("disables action buttons when busy is true", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <WelcomeScreen
          recent={[{ id: "1", name: "Doc", updatedAt: 123 }]}
          onNew={vi.fn()}
          onOpen={vi.fn()}
          onImport={vi.fn()}
          onRecent={vi.fn()}
          busy={true}
        />
      );
    });

    const buttons = Array.from(container.querySelectorAll("button"));
    for (const button of buttons) {
      expect(button.disabled).toBe(true);
    }

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("triggers onRemoveRecent when the remove button (X) is clicked", async () => {
    const onRemoveRecent = vi.fn();
    const recent = [
      { id: "proj-1", name: "First Draft", updatedAt: Date.now() - 1000 },
    ];
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <WelcomeScreen
          recent={recent}
          onNew={vi.fn()}
          onOpen={vi.fn()}
          onImport={vi.fn()}
          onRecent={vi.fn()}
          onRemoveRecent={onRemoveRecent}
          busy={false}
        />
      );
    });

    const removeBtn = container.querySelector('button[aria-label="Remove First Draft from recent"]') as HTMLButtonElement | null;
    expect(removeBtn).not.toBeNull();

    await act(async () => {
      removeBtn?.click();
    });

    expect(onRemoveRecent).toHaveBeenCalledWith("proj-1");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("shows search toggle for 4+ recent projects and filters results", async () => {
    const recent = [
      { id: "1", name: "Pilot Episode", updatedAt: Date.now() - 1000 },
      { id: "2", name: "Feature Film", updatedAt: Date.now() - 2000 },
      { id: "3", name: "Short Noir", updatedAt: Date.now() - 3000 },
      { id: "4", name: "Comedy Sketch", updatedAt: Date.now() - 4000 },
    ];
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <WelcomeScreen
          recent={recent}
          onNew={vi.fn()}
          onOpen={vi.fn()}
          onImport={vi.fn()}
          onRecent={vi.fn()}
          busy={false}
        />
      );
    });

    const searchToggle = container.querySelector('button[aria-label="Search recent projects"]') as HTMLButtonElement | null;
    expect(searchToggle).not.toBeNull();

    await act(async () => {
      searchToggle?.click();
    });

    const input = container.querySelector('input[aria-label="Filter recent projects"]') as HTMLInputElement | null;
    expect(input).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "noir");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });

    let rows = Array.from(container.querySelectorAll(".recent-row"));
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("Short Noir");

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "nonexistent");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(container.querySelector(".welcome-empty-search")?.textContent).toContain("No matching scripts");

    const resetBtn = container.querySelector(".welcome-empty-reset") as HTMLButtonElement | null;
    await act(async () => {
      resetBtn?.click();
    });

    rows = Array.from(container.querySelectorAll(".recent-row"));
    expect(rows).toHaveLength(4);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
