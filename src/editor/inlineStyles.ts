export interface InlineSpan {
  from: number;
  to: number;
  open: number;
  close: number;
  markerLength: number;
  className: string;
}

// Keep source offsets intact; overlapping decorations compose in CodeMirror.
export function inlineStyleSpans(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const open = new Map<string, number>();
  const classes: Record<string, string> = {
    "*": "cm-fountain-italic", "**": "cm-fountain-bold",
    "***": "cm-fountain-bold cm-fountain-italic",
    "_": "cm-fountain-underline", "==": "cm-fountain-highlight",
  };
  for (const match of text.matchAll(/\*+|_+|=+/g)) {
    const marker = match[0];
    const index = match.index;
    if (!classes[marker]) continue;
    let slashes = 0;
    for (let i = index - 1; i >= 0 && text[i] === "\\"; i--) slashes++;
    if (slashes % 2) continue;
    const start = open.get(marker);
    const end = index + marker.length;
    if (start !== undefined && index > start + marker.length && !/\s/.test(text[index - 1])) {
      spans.push({ from: start + marker.length, to: index, open: start, close: index,
        markerLength: marker.length, className: classes[marker] });
      open.delete(marker);
    } else if (end < text.length && !/\s/.test(text[end])) {
      open.set(marker, index);
    }
  }
  return spans;
}
