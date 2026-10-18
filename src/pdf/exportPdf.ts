import type { Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";
import { EditorState } from "@codemirror/state";
import { classifyLines } from "../editor/fountainSyntax";
import { inlineStyleSpans } from "../editor/inlineStyles";

function styledText(text: string, heading = false): ContentText[] {
  const spans = inlineStyleSpans(text);
  const hidden = new Set<number>();
  for (const span of spans) for (let i = 0; i < span.markerLength; i++) { hidden.add(span.open + i); hidden.add(span.close + i); }
  const runs: ContentText[] = [];
  let lastKey = "";
  for (let i = 0; i < text.length; i++) {
    if (hidden.has(i)) continue;
    const active = spans.filter(span => i >= span.from && i < span.to).map(span => span.className).join(" ");
    const tamil = /[\u0B80-\u0BFF]/.test(text[i]);
    const bold = heading || active.includes("bold"), italics = active.includes("italic"), underline = active.includes("underline"), highlight = active.includes("highlight");
    const key = `${tamil}:${bold}:${italics}:${underline}:${highlight}`;
    if (key === lastKey) runs[runs.length - 1].text = String(runs[runs.length - 1].text) + text[i];
    else { runs.push({ text: text[i], font: tamil ? "Tamil" : "Courier", bold, italics,
      ...(underline ? { decoration: "underline" as const } : {}), ...(highlight ? { background: "#fff0a3" } : {}) }); lastKey = key; }
  }
  return runs.length ? runs : [{ text: " " }];
}

export function pdfDefinition(source: string, title: string): TDocumentDefinitions {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\[\[[\s\S]*?\]\]/g, "");
  const lines = clean.split(/\r?\n/);
  const types = classifyLines(EditorState.create({ doc: clean }).doc);
  const content: Content[] = [];
  let gap = 0;
  let pageBreak = false;
  const titleLines: string[] = [];
  lines.forEach((raw, index) => {
    const type = types[index];
    if (type === 9) { titleLines.push(raw.replace(/^[^:]+:\s*/, "")); return; }
    if (type === 0) { gap = 12; return; }
    if (type === 1 || type === 2) return;
    if (type === 20) { pageBreak = true; return; }
    let text = raw.trim().replace(/^(!!|[.@!>~])/, "").replace(/\s*\^$/, "");
    if (type === 21) text = text.replace(/<$/, "");
    const heading = type === 10 || type === 22;
    if (heading || [12, 15, 18].includes(type)) text = text.toUpperCase();
    const left = [12, 15].includes(type) ? 158 : [13, 16].includes(type) ? 115 : [14, 17].includes(type) ? 72 : 0;
    const right = [13, 16].includes(type) ? 95 : [14, 17].includes(type) ? 72 : 0;
    const paragraph: ContentText & { id: string } = { text: styledText(text, heading), margin: [left, gap, right, 0],
      alignment: type === 18 ? "right" : type === 21 ? "center" : "left",
      ...(pageBreak ? { pageBreak: "before" } : {}),
      id: `${heading || [12, 15, 13, 16].includes(type) ? "keep" : "line"}-${index}` };
    content.push(paragraph);
    pageBreak = false; gap = 0;
  });
  if (titleLines.length) content.unshift({ stack: titleLines.map((text, index) => ({ text: styledText(text), alignment: "center", margin: [0, index ? 12 : 180, 0, 0], fontSize: index ? 12 : 18 })), pageBreak: "after" });
  if (!content.length) content.push({ text: " " });
  return {
    info: { title, creator: "ActOne Mobile" }, pageSize: "LETTER", pageMargins: [108, 72, 72, 72],
    defaultStyle: { font: "Courier", fontSize: 12, lineHeight: 1 }, content,
    footer: page => page > 1 ? { text: `${page}.`, alignment: "right", margin: [0, 12, 72, 0], fontSize: 10 } : "",
    pageBreakBefore: (node, following) => !!node.id?.startsWith("keep-") && following.length === 0,
  };
}

let fontCache: Promise<Record<string, string>> | null = null;
function fonts() {
  return fontCache ??= (async () => {
    const files = ["Courier Prime.ttf", "Courier Prime Bold.ttf", "Courier Prime Italic.ttf", "Courier Prime Bold Italic.ttf", "MuktaMalar-Regular.ttf", "MuktaMalar-Bold.ttf"];
    const entries = await Promise.all(files.map(async file => {
      const response = await fetch(`/fonts/${encodeURIComponent(file)}`);
      if (!response.ok) throw new Error("Unable to load PDF fonts.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode(...bytes.subarray(at, at + 8192));
      return [file, btoa(binary)] as const;
    }));
    return Object.fromEntries(entries);
  })().catch(error => { fontCache = null; throw error; });
}

export async function screenplayPdf(source: string, title: string): Promise<Uint8Array> {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  pdfMake.vfs = await fonts();
  pdfMake.fonts = {
    Courier: { normal: "Courier Prime.ttf", bold: "Courier Prime Bold.ttf", italics: "Courier Prime Italic.ttf", bolditalics: "Courier Prime Bold Italic.ttf" },
    Tamil: { normal: "MuktaMalar-Regular.ttf", bold: "MuktaMalar-Bold.ttf", italics: "MuktaMalar-Regular.ttf", bolditalics: "MuktaMalar-Bold.ttf" },
  };
  return new Promise(resolve => pdfMake.createPdf(pdfDefinition(source, title)).getBuffer(buffer => resolve(new Uint8Array(buffer))));
}
