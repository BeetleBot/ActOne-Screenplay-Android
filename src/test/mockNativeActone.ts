import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { ActoneBundle, ScriptInfo } from "../document/desktopBundle";

const ACTONE_MAGIC = new Uint8Array([0x41, 0x43, 0x54, 0x31]);

export function mockPackActoneBundle(scripts: ScriptInfo[], settings: Record<string, unknown>): number[] {
  const {
    genders, todos, parking, notepad, sprintHistory: sprintData, promptChats, ...restSettings
  } = settings || {};

  const resolvePerScript = (key: string): unknown => {
    const val = (settings || {})[key];
    if (!val || scripts.length <= 1) return val;
    const isKeyed = typeof val === "object" && !Array.isArray(val) &&
      Object.keys(val).some((k) => scripts.some((s) => s.fileName === k));
    const result: Record<string, unknown> = {};
    for (const s of scripts) {
      if (isKeyed) {
        const fallback = key === "todos" || key === "parking" ? [] : key === "notepad" ? "" : key === "genders" ? {} : undefined;
        result[s.fileName] = (val as Record<string, unknown>)[s.fileName] ?? fallback;
      } else {
        result[s.fileName] = val;
      }
    }
    return result;
  };

  const manifest = scripts.map((s) => ({ name: s.name, file: s.fileName, type: s.type || "fountain" }));
  const entries: Record<string, Uint8Array> = {
    "project.json": strToU8(JSON.stringify(manifest, null, 2)),
    "settings.json": strToU8(JSON.stringify(restSettings || {}, null, 2)),
    "sprint_data.json": strToU8(JSON.stringify(sprintData || [], null, 2)),
    "muse.json": strToU8(JSON.stringify(promptChats || { conversations: [], activeConversationId: null }, null, 2)),
  };

  if (scripts.length > 1) {
    entries["characters.json"] = strToU8(JSON.stringify(resolvePerScript("genders") ?? {}, null, 2));
    entries["todos.json"] = strToU8(JSON.stringify(resolvePerScript("todos") ?? {}, null, 2));
    entries["parking.json"] = strToU8(JSON.stringify(resolvePerScript("parking") ?? {}, null, 2));
    entries["notepad.json"] = strToU8(JSON.stringify(resolvePerScript("notepad") ?? {}, null, 2));
  } else {
    const genderVal = genders && typeof genders === "object" && !Array.isArray(genders) && !Object.keys(genders).some((k) => scripts.some((s) => s.fileName === k))
      ? { genders }
      : genders;
    entries["characters.json"] = strToU8(JSON.stringify(genderVal || {}, null, 2));
    entries["todos.json"] = strToU8(JSON.stringify(todos || [], null, 2));
    entries["parking.json"] = strToU8(JSON.stringify(parking || [], null, 2));
    entries["notepad.json"] = strToU8(JSON.stringify(notepad || "", null, 2));
  }

  for (const script of scripts) {
    entries[script.fileName] = strToU8(script.content);
  }

  const zipped = zipSync(entries);
  const result = new Uint8Array(ACTONE_MAGIC.length + zipped.length);
  result.set(ACTONE_MAGIC);
  result.set(zipped, ACTONE_MAGIC.length);
  return Array.from(result);
}

export function mockUnpackActoneBundle(bytesInput: number[], bundleName = "Untitled"): ActoneBundle {
  const bytes = new Uint8Array(bytesInput);
  const hasStart = bytes.length >= 4 && strFromU8(bytes.slice(0, 4)) === "ACT1";
  const hasEnd = !hasStart && bytes.length >= 4 && strFromU8(bytes.slice(-4)) === "ACT1";
  const zipBytes = hasStart ? bytes.slice(4) : hasEnd ? bytes.slice(0, -4) : bytes;
  const unzipped = unzipSync(zipBytes);

  const settings: Record<string, unknown> = unzipped["settings.json"]
    ? JSON.parse(strFromU8(unzipped["settings.json"]))
    : {};
  const parseJson = (key: string, fallback: unknown) =>
    unzipped[key] ? JSON.parse(strFromU8(unzipped[key])) : fallback;

  let scripts: ScriptInfo[] = [];
  const manifestBytes = unzipped["project.json"] ?? unzipped["fountain.json"];
  if (manifestBytes) {
    const manifest = JSON.parse(strFromU8(manifestBytes)) as Array<{ name: string; file: string; type?: "fountain" | "markdown" }>;
    if (!Array.isArray(manifest) || !manifest.every((m) => m && typeof m.name === "string" && typeof m.file === "string" && (unzipped[m.file] || unzipped[`files/${m.file}`]))) {
      throw new Error("This .actone file has an invalid project manifest or missing script.");
    }
    scripts = manifest.map((m) => {
      const key = unzipped[m.file] ? m.file : `files/${m.file}`;
      const content = strFromU8(unzipped[key]);
      return { name: m.name, fileName: key, type: m.type || "fountain", content, savedContent: content };
    });
  } else {
    const fountainKey = Object.keys(unzipped).find((k) => k.endsWith(".fountain"));
    if (!fountainKey) throw new Error("This archive does not contain a screenplay.");
    const content = strFromU8(unzipped[fountainKey]);
    scripts = [{ name: bundleName, fileName: fountainKey, type: "fountain", content, savedContent: content }];
  }

  const charData = parseJson("characters.json", {});
  if (scripts.length <= 1 && charData && typeof charData === "object" && "genders" in charData) {
    settings.genders = (charData as Record<string, unknown>).genders;
  } else if (Object.keys(charData || {}).length > 0) {
    settings.genders = charData;
  }
  const todos = parseJson("todos.json", []);
  if (Array.isArray(todos) ? todos.length > 0 : Object.keys(todos || {}).length > 0) settings.todos = todos;
  const parking = parseJson("parking.json", []);
  if (Array.isArray(parking) ? parking.length > 0 : Object.keys(parking || {}).length > 0) settings.parking = parking;
  const notepad = parseJson("notepad.json", "");
  if (typeof notepad === "string" ? notepad.length > 0 : Object.keys(notepad || {}).length > 0) settings.notepad = notepad;

  return { scripts, settings, isLegacy: false };
}

export function handleMockActoneInvoke(cmd: string, args: Record<string, unknown>): unknown {
  if (cmd === "pack_actone_bundle") {
    return mockPackActoneBundle(args.scripts as ScriptInfo[], args.settings as Record<string, unknown>);
  }
  if (cmd === "unpack_actone_bundle") {
    return mockUnpackActoneBundle(args.bytes as number[], args.bundleName as string | undefined);
  }
  throw new Error(`Unexpected invoke in test: ${cmd}`);
}
