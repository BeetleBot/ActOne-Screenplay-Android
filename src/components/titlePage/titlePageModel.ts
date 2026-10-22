// Title-page parsing and serialization ported from desktop.
import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
const TITLE_PAGE_STANDARD_KEYS = new Set([
  "title", "credit", "credits", "author", "authors", "source", "notes",
  "contact", "draft date", "date", "copyright", "watermark", "revision",
  "format", "episode", "season", "series", "status", "version",
  "writer", "writers", "adaptation", "translator", "translation",
  "based on", "story by", "screenplay by", "rights", "header", "footer",
  "tl", "tr", "bl", "br", "cc"
]);

function isTransitionOrHeading(line: string): boolean {
  const trimmed = line.trim();
  if (/^(?:INT|EXT|INT\/EXT|I\/E|EST)\b/i.test(trimmed) || trimmed.startsWith(".")) {
    return true;
  }
  if (/^(?:[A-Z\s]+ TO:|FADE IN:?|FADE OUT:?)$/i.test(trimmed)) {
    return true;
  }
  return false;
}

export function extractTitlePage(text: string): { header: string; body: string; fields: Record<string, string> } {
  const lines = text.split(/\r?\n/);
  let firstContentIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== "") {
      firstContentIdx = i;
      break;
    }
  }

  if (firstContentIdx === -1) {
    return { header: "", body: text, fields: {} };
  }

  let titleBlockEnd = -1;
  let hasRecognizedKey = false;
  let currentKey = "";
  const candidateFields: Record<string, string[]> = {};

  for (let i = firstContentIdx; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (trimmed === "") {
      titleBlockEnd = i;
      break;
    }

    if (isTransitionOrHeading(raw)) {
      titleBlockEnd = i;
      break;
    }

    const colonIdx = trimmed.indexOf(":");
    if (colonIdx !== -1) {
      const keyCandidate = trimmed.substring(0, colonIdx).trim().toLowerCase();
      if (/^[a-z0-9][a-z0-9 _-]*$/.test(keyCandidate)) {
        currentKey = keyCandidate;
        if (TITLE_PAGE_STANDARD_KEYS.has(currentKey)) {
          hasRecognizedKey = true;
        }
        if (!candidateFields[currentKey]) {
          candidateFields[currentKey] = [];
        }
        const val = trimmed.substring(colonIdx + 1).trim();
        if (val) {
          candidateFields[currentKey].push(val);
        }
        continue;
      }
    }

    if (currentKey && (raw.startsWith(" ") || raw.startsWith("\t"))) {
      candidateFields[currentKey].push(trimmed);
      continue;
    }

    titleBlockEnd = i;
    break;
  }

  if (!hasRecognizedKey) {
    return { header: "", body: text, fields: {} };
  }

  const headerEndIdx = titleBlockEnd >= 0 ? titleBlockEnd : lines.length;
  const header = lines.slice(firstContentIdx, headerEndIdx).join("\n");

  let bodyStartIdx = headerEndIdx;
  while (bodyStartIdx < lines.length && lines[bodyStartIdx].trim() === "") {
    bodyStartIdx++;
  }
  const body = lines.slice(bodyStartIdx).join("\n");

  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(candidateFields)) {
    if (v.length > 0) {
      fields[k] = v.join("\n");
    }
  }

  return { header, body, fields };
}

export function buildTitlePage(fields: Record<string, string>): string {
  const lines: string[] = [];
  const order = ["title", "credit", "author", "source", "notes", "contact", "draft date", "date"];

  for (const key of order) {
    const val = fields[key];
    if (val && val.trim()) {
      const label = key === "draft date" ? "Draft date" : key.charAt(0).toUpperCase() + key.slice(1);
      const valLines = val.split(/\r?\n/);
      lines.push(`${label}: ${valLines[0]}`);
      for (let i = 1; i < valLines.length; i++) {
        lines.push("  " + valLines[i]);
      }
    }
  }

  const customKeys = Object.keys(fields).filter(k => !order.includes(k));
  for (const key of customKeys) {
    const val = fields[key];
    if (val && val.trim()) {
      const label = key.charAt(0).toUpperCase() + key.slice(1);
      const valLines = val.split(/\r?\n/);
      lines.push(`${label}: ${valLines[0]}`);
      for (let i = 1; i < valLines.length; i++) {
        lines.push("  " + valLines[i]);
      }
    }
  }

  if (lines.length === 0) return "";
  return lines.join("\n") + "\n\n";
}

/** Replace only the title-page prefix, preserving body selection and undo history. */
export function applyTitlePage(view: EditorView, fields: Record<string, string>): boolean {
  if (view.composing || view.state.readOnly) return false;
  const source = view.state.doc.toString();
  const current = extractTitlePage(source);
  const built = buildTitlePage(fields).trimEnd();
  const prefix = built ? built + (current.body ? "\n\n" : "\n") : "";
  const end = source.length - current.body.length;
  if (source.slice(0, end) === prefix) return true;
  view.dispatch({ changes: { from: 0, to: end, insert: prefix }, annotations: isolateHistory.of("full"), userEvent: "input.titlePage" });
  return true;
}

