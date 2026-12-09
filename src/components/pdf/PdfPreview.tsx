import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 6;
const PAGE_MARGIN = 12;
const MAX_FIT_WIDTH = 816;

interface PdfPreviewProps {
  bytes: Uint8Array;
  onClose: () => void;
}

interface PreviewDocument {
  pdf: PDFDocumentProxy;
  aspectRatio: number;
}

interface ZoomAnchor {
  x: number;
  y: number;
  documentX: number;
  documentY: number;
}

export function PdfPreview({ bytes, onClose }: PdfPreviewProps) {
  const [document, setDocument] = useState<PreviewDocument | null>(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [renderWidth, setRenderWidth] = useState(0);
  const [error, setError] = useState("");
  const scrollArea = useRef<HTMLElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  const anchor = useRef<ZoomAnchor | null>(null);
  const fitWidth = Math.min(MAX_FIT_WIDTH, Math.max(0, width - PAGE_MARGIN * 2));
  const pageWidth = fitWidth * zoom;

  useEffect(() => {
    scrollArea.current?.focus();
    const close = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(event);
    };
    window.addEventListener("actone:back-pressed", close);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("actone:back-pressed", close);
      window.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  useEffect(() => {
    let disposed = false;
    let loading: ReturnType<typeof import("pdfjs-dist")["getDocument"]> | undefined;
    async function open() {
      const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      if (disposed) return;
      GlobalWorkerOptions.workerSrc = workerUrl;
      loading = getDocument({ data: bytes, useSystemFonts: false, useWasm: false });
      const pdf = await loading.promise;
      if (disposed) return;
      const firstPage = await pdf.getPage(1);
      const size = firstPage.getViewport({ scale: 1 });
      if (!disposed) setDocument({ pdf, aspectRatio: size.width / size.height });
    }
    void open().catch(() => {
      if (!disposed) setError("The PDF preview could not be opened.");
    });
    return () => {
      disposed = true;
      void loading?.destroy().catch(() => {});
    };
  }, [bytes]);

  useEffect(() => {
    const target = scrollArea.current;
    if (!target) return;
    const resize = () => setWidth(target.clientWidth);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const changeZoom = useCallback((value: number, x: number, y: number, previousX = x, previousY = y) => {
    const viewport = scrollArea.current;
    const stack = pages.current;
    if (!viewport || !stack) return;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    const ratio = next / zoomRef.current;
    const paper = stack.getBoundingClientRect();
    if (next === zoomRef.current) {
      viewport.scrollLeft += previousX - x;
      viewport.scrollTop += previousY - y;
      return;
    }
    anchor.current = {
      x,
      y,
      documentX: (previousX - paper.left) * ratio,
      documentY: (previousY - paper.top) * ratio,
    };
    zoomRef.current = next;
    setZoom(next);
  }, []);

  useLayoutEffect(() => {
    const viewport = scrollArea.current;
    const point = anchor.current;
    if (!viewport || !point || !pages.current) return;
    anchor.current = null;
    const paper = pages.current.getBoundingClientRect();
    viewport.scrollLeft += paper.left + point.documentX - point.x;
    viewport.scrollTop += paper.top + point.documentY - point.y;
  }, [zoom]);

  useEffect(() => {
    const viewport = scrollArea.current;
    if (!viewport) return;
    let pinch: { distance: number; x: number; y: number } | null = null;
    function touch(event: TouchEvent) {
      if (!event.cancelable || event.touches.length !== 2) {
        pinch = null;
        return;
      }
      event.preventDefault();
      const [first, second] = Array.from(event.touches);
      const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
      const x = (first.clientX + second.clientX) / 2;
      const y = (first.clientY + second.clientY) / 2;
      if (pinch && pinch.distance > 0 && event.type === "touchmove") {
        changeZoom(zoomRef.current * distance / pinch.distance, x, y, pinch.x, pinch.y);
      }
      pinch = { distance, x, y };
    }
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      changeZoom(zoomRef.current * Math.exp(-event.deltaY * 0.01), event.clientX, event.clientY);
    }
    viewport.addEventListener("touchstart", touch, { passive: false });
    viewport.addEventListener("touchmove", touch, { passive: false });
    viewport.addEventListener("touchend", touch);
    viewport.addEventListener("touchcancel", touch);
    viewport.addEventListener("wheel", wheel, { passive: false });
    return () => {
      viewport.removeEventListener("touchstart", touch);
      viewport.removeEventListener("touchmove", touch);
      viewport.removeEventListener("touchend", touch);
      viewport.removeEventListener("touchcancel", touch);
      viewport.removeEventListener("wheel", wheel);
    };
  }, [changeZoom]);

  useEffect(() => {
    // Keep existing canvases visible while zooming and sharpen them once the gesture settles.
    const timer = window.setTimeout(() => setRenderWidth(pageWidth), 120);
    return () => window.clearTimeout(timer);
  }, [pageWidth]);

  return (
    <section className="pdf-export-fullscreen pdf-preview" role="dialog" aria-modal="true" aria-labelledby="pdf-preview-title">
      <header className="pdf-preview-header">
        <h1 id="pdf-preview-title" className="pdf-export-title">PDF Preview</h1>
      </header>
      <div className="pdf-preview-workspace">
        <main ref={scrollArea} id="pdf-preview-scroll" className="pdf-preview-scroll" aria-label="PDF pages" tabIndex={0}>
          {error ? <p className="pdf-preview-message" role="alert">{error}</p>
            : !document && <p className="pdf-preview-message" role="status">Opening preview&hellip;</p>}
          {document && pageWidth > 0 && (
            <div className="pdf-preview-stage" style={{ width: pageWidth + PAGE_MARGIN * 2, padding: PAGE_MARGIN }}>
              <div ref={pages} className="pdf-preview-stack" style={{ gap: PAGE_MARGIN * zoom, width: pageWidth }}>
                {Array.from({ length: document.pdf.numPages }, (_, index) => (
                  <PreviewPage key={index} pdf={document.pdf} number={index + 1}
                    aspectRatio={document.aspectRatio} renderWidth={renderWidth} />
                ))}
              </div>
            </div>
          )}
        </main>
        {document && pageWidth > 0 && <PreviewScrollRail viewport={scrollArea} stack={pages} />}
      </div>
    </section>
  );
}

interface PreviewScrollRailProps {
  viewport: RefObject<HTMLElement | null>;
  stack: RefObject<HTMLDivElement | null>;
}

function PreviewScrollRail({ viewport, stack }: PreviewScrollRailProps) {
  const [position, setPosition] = useState({ value: 0, max: 0 });

  useLayoutEffect(() => {
    const scroller = viewport.current;
    const content = stack.current;
    if (!scroller || !content) return;
    function sync(scroller: HTMLElement) {
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const value = Math.min(max, Math.max(0, Math.round(scroller.scrollTop)));
      setPosition((current) => current.value === value && current.max === max ? current : { value, max });
    }
    const update = () => sync(scroller);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    observer.observe(content);
    scroller.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", update);
    };
  }, [viewport, stack]);

  if (position.max === 0) return null;
  return (
    <input className="pdf-preview-rail" type="range" aria-label="PDF scroll position"
      aria-controls="pdf-preview-scroll" aria-orientation="vertical"
      aria-valuetext={Math.round(position.value / position.max * 100) + "%"}
      min={0} max={position.max} value={position.value}
      onChange={(event) => {
        const scroller = viewport.current;
        if (!scroller) return;
        scroller.scrollTop = event.currentTarget.valueAsNumber;
        setPosition({ value: Math.round(scroller.scrollTop), max: position.max });
      }} />
  );
}

interface PreviewPageProps {
  pdf: PDFDocumentProxy;
  number: number;
  aspectRatio: number;
  renderWidth: number;
}

function PreviewPage({ pdf, number, aspectRatio, renderWidth }: PreviewPageProps) {
  const [nearViewport, setNearViewport] = useState(false);
  const [error, setError] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const target = paper.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setNearViewport(entry.isIntersecting), {
      root: target.closest(".pdf-preview-scroll"),
      rootMargin: "480px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = canvas.current;
    if (!nearViewport || !target || !renderWidth) return;
    let cancelled = false;
    let rendering: RenderTask | undefined;
    async function draw(target: HTMLCanvasElement) {
      const sheet = await pdf.getPage(number);
      if (cancelled) return;
      const base = sheet.getViewport({ scale: 1 });
      // Limit the bitmap size on phones even at maximum display zoom.
      const scale = Math.min(
        renderWidth * Math.min(window.devicePixelRatio || 1, 2) / base.width,
        Math.sqrt(4_000_000 / (base.width * base.height)),
      );
      const viewport = sheet.getViewport({ scale });
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      rendering = sheet.render({ canvas: target, viewport });
      await rendering.promise;
      if (!cancelled) setError(false);
    }
    void draw(target).catch(() => {
      if (!cancelled) setError(true);
    });
    return () => {
      cancelled = true;
      rendering?.cancel();
    };
  }, [nearViewport, number, pdf, renderWidth]);

  return (
    <div ref={paper} className="pdf-preview-paper" style={{ aspectRatio }} role="group" aria-label={`PDF page ${number}`}>
      {nearViewport && <canvas ref={canvas} aria-hidden="true" hidden={error} />}
      {nearViewport && error && <p className="pdf-preview-message" role="alert">This page could not be displayed.</p>}
    </div>
  );
}
