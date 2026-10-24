import { StateField, EditorState, StateEffect } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { lineTypesField, LINE_CHARACTER, LINE_DUAL_CHARACTER, LINE_HEADING, LINE_ACTION } from "./fountainSyntax";

// Character, location and extension matching is ported from desktop inlineAutocomplete.
interface SuggestionData {
  ghostText: string;
  pos: number;
  type: "character" | "location" | "extension";
  acceptText: string;
}

const CHARACTER_EXTENSIONS = [
  "(V.O.)",
  "(O.S.)",
  "(O.C.)",
  "(PRE-LAP)",
  "(FILTERED)",
  "(ON CALL)",
  "(PHONE CALL)",
  "(PHONE)",
  "(ON PHONE)",
  "(OVER PHONE)",
  "(CELL)",
  "(ON CELL)",
  "(RADIO)",
  "(ON RADIO)",
  "(OVER RADIO)",
  "(INTERCOM)",
  "(SPEAKER)",
  "(ON SPEAKER)",
  "(PA)",
  "(MEGAPHONE)",
  "(DISTORTED)",
  "(ECHO)",
  "(ROBOTIC)",
  "(DIGITAL)",
  "(ON TV)",
  "(TV)",
  "(NARRATOR)",
  "(WHISPER)",
  "(SINGING)",
];

function extractCharacters(state: EditorState, types: number[], excludeLine?: number): Set<string> {
  const chars = new Set<string>();
  for (let i = 1; i <= state.doc.lines; i++) {
    if (i === excludeLine) continue;
    if (types[i - 1] === LINE_CHARACTER || types[i - 1] === LINE_DUAL_CHARACTER) {
      const lineText = state.doc.line(i).text;
      let clean = lineText.trim();
      clean = clean.replace(/^@/, "").trim();
      clean = clean.replace(/\s*\^$/, "").trim();
      clean = clean.replace(/\s*\(.*?\)$/, "").trim();
      if (clean && !clean.includes("(")) {
        chars.add(clean.toUpperCase());
      }
    }
  }
  return chars;
}

/**
 * Returns character conversation context for the current scene up to line `currentLine`:
 * - `alternatingSpeaker`: The speaker before the most recent speaker in this scene (if they are alternating), or null.
 * - `recentSpeakers`: All speakers in this scene in reverse-chronological order (most recent first).
 */
export function getSceneSpeakerContext(state: EditorState, types: number[], currentLine: number): {
  alternatingSpeaker: string | null;
  recentSpeakers: string[];
} {
  const recentSpeakers: string[] = [];
  const speakerSequence: string[] = [];

  for (let i = currentLine - 1; i >= 1; i--) {
    const t = types[i - 1];
    // Stop at scene boundary
    if (t === LINE_HEADING) break;

    if (t === LINE_CHARACTER || t === LINE_DUAL_CHARACTER) {
      const text = state.doc.line(i).text.trim();
      const name = text.replace(/^@/, "").replace(/\s*\^$/, "").replace(/\s*\(.*\)$/, "").trim().toUpperCase();
      if (name.length > 1) {
        speakerSequence.push(name);
        if (!recentSpeakers.includes(name)) {
          recentSpeakers.push(name);
        }
      }
    }
  }

  // speakerSequence[0] is the most recent speaker (C1).
  // speakerSequence[1] (or first different speaker) is the dialogue partner (C2).
  // In A -> B dialogue, the natural next speaker is A.
  let alternatingSpeaker: string | null = null;
  if (speakerSequence.length >= 2) {
    const lastSpeaker = speakerSequence[0];
    const prevSpeaker = speakerSequence.find(s => s !== lastSpeaker);
    if (prevSpeaker) {
      alternatingSpeaker = prevSpeaker;
    }
  }

  return { alternatingSpeaker, recentSpeakers };
}

/**
 * Sorts/prioritizes character candidates:
 * 1. Alternating speaker (if matching prefix)
 * 2. Recent speakers in current scene (in recency order)
 * 3. All other characters in script (alphabetical)
 */
export function prioritizeCharacters(
  candidates: string[],
  alternatingSpeaker: string | null,
  recentSpeakers: string[]
): string[] {
  const result: string[] = [];
  const remaining = new Set(candidates);

  // 1. Alternating speaker first
  if (alternatingSpeaker && remaining.has(alternatingSpeaker)) {
    result.push(alternatingSpeaker);
    remaining.delete(alternatingSpeaker);
  }

  // 2. Recent scene speakers
  for (const s of recentSpeakers) {
    if (remaining.has(s)) {
      result.push(s);
      remaining.delete(s);
    }
  }

  // 3. Remaining characters sorted alphabetically
  const otherSorted = Array.from(remaining).sort();
  result.push(...otherSorted);

  return result;
}

function extractLocations(state: EditorState, types: number[], excludeLine?: number): Set<string> {
  const locs = new Set<string>();
  for (let i = 1; i <= state.doc.lines; i++) {
    if (i === excludeLine) continue;
    if (types[i - 1] === LINE_HEADING) {
      const lineText = state.doc.line(i).text;
      let clean = lineText.trim();
      clean = clean.replace(/^\./, "").trim();
      clean = clean.replace(/\[\[.*?\]\]/g, "").trim();
      const settingMatch = clean.match(/^(INT\/EXT|EXT\/INT|INT|EXT|I\/E|E\/I)\b\.?\s*/i);
      if (settingMatch) {
        clean = clean.substring(settingMatch[0].length).trim();
      }
      const parts = clean.split(/\s+-\s+/);
      if (parts.length > 0 && parts[0].trim()) {
        locs.add(parts[0].trim().toUpperCase());
      }
    }
  }
  return locs;
}

export const cachedCharactersField = StateField.define<Set<string>>({
  create(state) {
    const types = state.field(lineTypesField, false);
    return types ? extractCharacters(state, types) : new Set();
  },
  update(value, tr) {
    if (!tr.docChanged) return value;
    const types = tr.state.field(lineTypesField, false);
    if (!types) return value;

    let characterLineChanged = false;
    tr.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
      if (characterLineChanged) return;
      const startLine = tr.state.doc.lineAt(fromB).number;
      const endLine = tr.state.doc.lineAt(Math.min(toB, tr.state.doc.length)).number;
      for (let l = startLine; l <= endLine; l++) {
        if (types[l - 1] === LINE_CHARACTER || types[l - 1] === LINE_DUAL_CHARACTER) {
          characterLineChanged = true;
          break;
        }
      }
    });

    if (!characterLineChanged && value.size > 0) return value;
    return extractCharacters(tr.state, types);
  },
});

export const cachedLocationsField = StateField.define<Set<string>>({
  create(state) {
    const types = state.field(lineTypesField, false);
    return types ? extractLocations(state, types) : new Set();
  },
  update(value, tr) {
    if (!tr.docChanged) return value;
    const types = tr.state.field(lineTypesField, false);
    if (!types) return value;

    let headingLineChanged = false;
    tr.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
      if (headingLineChanged) return;
      const startLine = tr.state.doc.lineAt(fromB).number;
      const endLine = tr.state.doc.lineAt(Math.min(toB, tr.state.doc.length)).number;
      for (let l = startLine; l <= endLine; l++) {
        if (types[l - 1] === LINE_HEADING) {
          headingLineChanged = true;
          break;
        }
      }
    });

    if (!headingLineChanged && value.size > 0) return value;
    return extractLocations(tr.state, types);
  },
});

export function computeSuggestion(state: EditorState): SuggestionData | null {
  const { head } = state.selection.main;
  if (!state.selection.main.empty) return null;

  const line = state.doc.lineAt(head);
  if (head !== line.to) return null;

  const text = line.text;
  const trimmed = text.trim();
  if (!trimmed) return null;

  const types = state.field(lineTypesField, false);
  if (!types) return null;
  const type = types[line.number - 1];

  if (type === LINE_CHARACTER || type === LINE_DUAL_CHARACTER) {
    const parenIndex = trimmed.lastIndexOf("(");
    if (parenIndex >= 0) {
      const afterParen = trimmed.substring(parenIndex + 1);
      if (!afterParen.includes(")")) {
        const typed = afterParen.toUpperCase();
        let best: string | null = null;
        for (const ext of CHARACTER_EXTENSIONS) {
          const inner = ext.slice(1, -1);
          if (inner.startsWith(typed) && inner.length > typed.length) {
            best = ext;
            break;
          }
        }
        if (best) {
          const ghostText = best.slice(1 + typed.length);
          return { ghostText, pos: head, type: "extension", acceptText: best };
        }
        return null;
      }
    }

    const prefix = trimmed.startsWith("@") ? trimmed.substring(1).trimStart() : trimmed;
    const upperPrefix = prefix.toUpperCase();
    const chars = state.field(cachedCharactersField, false) || new Set<string>();

    const matching = [...chars].filter(c => c.startsWith(upperPrefix));
    if (matching.length === 0) return null;

    const { alternatingSpeaker, recentSpeakers } = getSceneSpeakerContext(state, types, line.number);
    const prioritized = prioritizeCharacters(matching, alternatingSpeaker, recentSpeakers);

    // Pick top suggestion:
    // If prefix is empty (e.g. just `@`), suggest the prioritized character (e.g. alternating speaker).
    // If prefix is not empty, only suggest candidates longer than prefix.
    const candidate = prefix === "" 
      ? prioritized[0]
      : prioritized.find(c => c.length > upperPrefix.length);

    if (candidate) {
      const suffix = candidate.substring(upperPrefix.length);
      return { ghostText: suffix, pos: head, type: "character", acceptText: candidate };
    }
    return null;
  }

  if (type === LINE_HEADING) {
    let input = trimmed;
    input = input.replace(/^\./, "").trim();
    const settingMatch = input.match(/^(INT\/EXT|EXT\/INT|INT|EXT|I\/E|E\/I)\b\.?\s*/i);
    if (settingMatch) {
      input = input.substring(settingMatch[0].length).trim();
    }
    if (/\s+-\s+/.test(input)) return null;
    const typedLoc = input.trim().toUpperCase();
    if (!typedLoc) return null;

    const locs = state.field(cachedLocationsField, false) || new Set<string>();
    let best: string | null = null;
    for (const l of locs) {
      if (l.startsWith(typedLoc) && l.length > typedLoc.length) {
        if (!best || l.length < best.length) {
          best = l;
        }
      }
    }
    if (best) {
      const suffix = best.substring(typedLoc.length);
      return { ghostText: suffix, pos: head, type: "location", acceptText: suffix };
    }
    return null;
  }

  if (type === LINE_ACTION) {
    const hasForceMarker = trimmed.startsWith("@");
    const prefix = hasForceMarker ? trimmed.substring(1).trimStart() : trimmed;
    if (!hasForceMarker && (!/^[A-Z][A-Z\s.'-]*$/.test(prefix) || prefix.length < 2)) return null;
    const upperPrefix = prefix.toUpperCase();
    const chars = state.field(cachedCharactersField, false) || new Set<string>();

    const matching = [...chars].filter(c => c.startsWith(upperPrefix));
    if (matching.length === 0) return null;

    const { alternatingSpeaker, recentSpeakers } = getSceneSpeakerContext(state, types, line.number);
    const prioritized = prioritizeCharacters(matching, alternatingSpeaker, recentSpeakers);

    const candidate = prefix === "" 
      ? prioritized[0]
      : prioritized.find(c => c.length > upperPrefix.length);

    if (candidate) {
      const suffix = candidate.substring(upperPrefix.length);
      return { ghostText: suffix, pos: head, type: "character", acceptText: candidate };
    }
    return null;
  }

  return null;
}

export function acceptSuggestion(view: EditorView, sug: SuggestionData): boolean {
  if (!sug || view.composing || view.state.readOnly || view.dom.closest("[inert]")) return false;
  const current = computeSuggestion(view.state);
  if (!current || current.pos !== sug.pos || current.acceptText !== sug.acceptText) return false;
  const line = view.state.doc.lineAt(sug.pos);

  if (sug.type === "character") {
    const lineStart = line.from;
    const originalLine = view.state.doc.lineAt(sug.pos).text;
    const startsWithAt = originalLine.trim().startsWith("@");
    const insert = startsWithAt ? "@" + sug.acceptText : sug.acceptText;
    view.dispatch({
      changes: { from: lineStart, to: line.to, insert },
      selection: { anchor: lineStart + insert.length },
    });
    return true;
  }

  if (sug.type === "location") {
    view.dispatch({
      changes: { from: sug.pos, to: sug.pos, insert: sug.acceptText + " - " },
      selection: { anchor: sug.pos + sug.acceptText.length + 3 },
    });
    return true;
  }

  if (sug.type === "extension") {
    const lineText = line.text;
    const parenIndex = lineText.lastIndexOf("(");
    if (parenIndex >= 0) {
      view.dispatch({
        changes: { from: line.from + parenIndex, to: line.to, insert: sug.acceptText },
        selection: { anchor: line.from + parenIndex + sug.acceptText.length },
      });
      return true;
    }
    return false;
  }

  return false;
}

const refreshSuggestion = StateEffect.define<null>();
class SuggestionWidget extends WidgetType {
  constructor(readonly suggestion: SuggestionData) { super(); }
  eq(other: SuggestionWidget) { return this.suggestion.pos === other.suggestion.pos && this.suggestion.acceptText === other.suggestion.acceptText; }
  toDOM(view: EditorView) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cm-touch-completion";
    button.contentEditable = "false";
    button.setAttribute("aria-label", `Complete ${this.suggestion.acceptText}`);
    button.textContent = this.suggestion.ghostText;
    button.addEventListener("pointerdown", (event) => event.preventDefault());
    button.addEventListener("click", () => { acceptSuggestion(view, this.suggestion); });
    return button;
  }
  ignoreEvent() { return true; }
}

export const touchAutocomplete = ViewPlugin.fromClass(class {
  decorations: DecorationSet = Decoration.none;
  private frame = 0;
  constructor(readonly view: EditorView) {
    view.contentDOM.addEventListener("compositionend", this.compositionEnd);
    this.refresh();
  }
  private compositionEnd = () => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.view.dispatch({ effects: refreshSuggestion.of(null) }));
  };
  private refresh() {
    const suggestion = !this.view.composing && this.view.hasFocus && !this.view.state.readOnly ? computeSuggestion(this.view.state) : null;
    this.decorations = suggestion ? Decoration.set([Decoration.widget({ widget: new SuggestionWidget(suggestion), side: 1 }).range(suggestion.pos)]) : Decoration.none;
  }
  update(update: ViewUpdate) {
    if (update.docChanged || update.selectionSet || update.focusChanged || update.transactions.some((tr) => tr.effects.some((effect) => effect.is(refreshSuggestion)))) this.refresh();
  }
  destroy() { cancelAnimationFrame(this.frame); this.view.contentDOM.removeEventListener("compositionend", this.compositionEnd); }
}, { decorations: (plugin) => plugin.decorations });
