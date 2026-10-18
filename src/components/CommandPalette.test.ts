import { describe, expect, it, vi } from "vitest";
import { filteredCommands, type WriterCommand } from "./CommandPalette";

describe("CommandPalette filtering", () => {
  const sampleCommands: WriterCommand[] = [
    { id: "home", label: "Go to Welcome screen", keywords: "home recent documents", run: vi.fn() },
    { id: "new", label: "New project", keywords: "create draft project", run: vi.fn() },
    { id: "save", label: "Save", keywords: "save write disk", run: vi.fn() },
    { id: "saveCopy", label: "Save .actone copy", keywords: "download file save as copy", run: vi.fn() },
    { id: "pdf", label: "Export PDF", keywords: "print document", run: vi.fn() },
  ];

  it("returns no commands when query is empty and showAll is false", () => {
    expect(filteredCommands(sampleCommands, "", false)).toEqual([]);
    expect(filteredCommands(sampleCommands, "   ", false)).toEqual([]);
  });

  it("returns all commands when showAll is true even with empty query", () => {
    expect(filteredCommands(sampleCommands, "", true)).toHaveLength(sampleCommands.length);
  });

  it("filters commands by matching terms in label or keywords", () => {
    const saveMatches = filteredCommands(sampleCommands, "save", false);
    expect(saveMatches.map(c => c.id)).toEqual(["save", "saveCopy"]);

    const newMatches = filteredCommands(sampleCommands, "project", false);
    expect(newMatches.map(c => c.id)).toEqual(["new"]);

    const multiTermMatches = filteredCommands(sampleCommands, "save copy", false);
    expect(multiTermMatches.map(c => c.id)).toEqual(["saveCopy"]);
  });

  it("returns empty array when no commands match query", () => {
    expect(filteredCommands(sampleCommands, "nonexistent xyz", false)).toEqual([]);
  });
});
