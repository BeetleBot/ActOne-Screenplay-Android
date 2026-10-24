import { StateEffect } from "@codemirror/state";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { LineType, parseScreenplay, stripFormatting } from "../parser";
import "./rail.css";

export type RailBehaviour = "scene" | "page";
export interface RailPagination { source: string; breaks: number[]; hasTitlePage: boolean }
export const railBehaviourEffect = StateEffect.define<RailBehaviour>();
export const railPaginationEffect = StateEffect.define<RailPagination | null>();

/** Rust reports one-based source lines; numbered pages exclude the title page. */
export function pageStops(source: string, pagination: RailPagination | null): SceneStop[] {
  if (!pagination || pagination.source !== source) return [];
  const lines = source.split("\n");
  const offsets = [0];
  for (const line of lines) offsets.push(offsets[offsets.length - 1] + line.length + 1);
  const starts = pagination.hasTitlePage ? pagination.breaks.length ? pagination.breaks : [1] : [1, ...pagination.breaks];
  return starts.map((line, index) => ({ from: offsets[Math.max(0, Math.min(lines.length - 1, line - 1))], title: `Page ${index + 1}`, number: String(index + 1) }));
}

export interface SceneStop { from: number; title: string; number: string }

export function sceneStops(source: string): SceneStop[] {
  const lines = source.split("\n");
  const stops: SceneStop[] = [];
  let from = 0;
  parseScreenplay(source).lines.forEach((line, index) => {
    if (line.type === LineType.heading) stops.push({ from,
      title: stripFormatting(line.text.replace(/\[\[.*?\]\]/g, "").replace(/#[^#\s]+#\s*/g, "")).replace(/^\./, "").trim(),
      number: line.sceneNumber || String(stops.length + 1) });
    from += (lines[index]?.length ?? 0) + 1;
  });
  return stops;
}

export function sceneAtPosition(stops: SceneStop[], position: number): number {
  let low = 0, high = stops.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (stops[middle].from <= position) low = middle; else high = middle - 1;
  }
  return low;
}

export function sceneAtRatio(ratio: number, count: number): number {
  return Math.round(Math.max(0, Math.min(1, ratio)) * Math.max(0, count - 1));
}

/** The rail owns scrolling only; it never moves the writing selection or focus. */
export class Rail {
    readonly dom = document.createElement("div");
    private readonly track = document.createElement("div");
    private readonly preview = document.createElement("div");
    private stops: SceneStop[] = [];
    private pagination: RailPagination | null = null;
    private ticks: HTMLElement[] = [];
    private active = -1;
    private pointer: number | null = null;
    private dragBounds: DOMRect | null = null;
    private lastTop: number;
    private distance = 0;
    private userUntil = 0;
    private hideTimer = 0;
    private parseTimer = 0;
    private frame = 0;
    private destination = 0;
    private animating = false;
    private lastFrame = 0;
    private destroyed = false;
    private reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    constructor(readonly view: EditorView, private readonly onNavigate: () => void, private behaviour: RailBehaviour = "scene") {
      this.lastTop = view.scrollDOM.scrollTop;
      this.dom.className = "editor-rail";
      this.dom.setAttribute("role", "slider");
      this.dom.setAttribute("aria-label", "Rail");
      this.dom.setAttribute("aria-orientation", "vertical");
      this.track.className = "editor-rail-track";
      this.track.setAttribute("aria-hidden", "true");
      this.preview.className = "editor-rail-preview";
      this.preview.setAttribute("aria-hidden", "true");
      this.dom.append(this.track, this.preview);
      view.dom.append(this.dom);
      this.hide();
      this.rebuild();
      view.scrollDOM.addEventListener("scroll", this.onScroll, { passive: true });
      view.scrollDOM.addEventListener("touchstart", this.arm, { passive: true });
      view.scrollDOM.addEventListener("touchmove", this.arm, { passive: true });
      view.scrollDOM.addEventListener("wheel", this.arm, { passive: true });
      view.contentDOM.addEventListener("beforeinput", this.onWriting);
      this.dom.addEventListener("pointerdown", this.start);
      this.dom.addEventListener("pointermove", this.move);
      this.dom.addEventListener("pointerup", this.end);
      this.dom.addEventListener("pointercancel", this.cancel);
      this.dom.addEventListener("lostpointercapture", this.cancel);
    }

    update(update: ViewUpdate) {
      let configured = false;
      for (const transaction of update.transactions ?? []) for (const effect of transaction.effects) {
        if (effect.is(railBehaviourEffect)) { this.behaviour = effect.value; configured = true; }
        if (effect.is(railPaginationEffect)) { this.pagination = effect.value; if (this.behaviour === "page") configured = true; }
      }
      if (configured || update.docChanged) {
        this.cancel();
        this.onWriting();
        window.clearTimeout(this.parseTimer);
        if (update.docChanged && this.behaviour === "scene" && !configured) {
          this.parseTimer = window.setTimeout(() => this.rebuild(), 180);
        } else this.rebuild();
      } else if (update.viewportChanged || update.geometryChanged) this.measure();
    }

    private rebuild() {
      this.parseTimer = 0;
      const source = this.view.state.doc.toString();
      this.stops = this.behaviour === "page" ? pageStops(source, this.pagination) : sceneStops(source);
      this.dom.dataset.behaviour = this.behaviour;
      this.track.replaceChildren();
      const landmarkStep = Math.max(1, Math.ceil((this.stops.length - 1) / 8));
      this.ticks = this.stops.map((_stop, index) => {
        const tick = document.createElement("span");
        const landmark = index % landmarkStep === 0 || index === this.stops.length - 1;
        tick.className = `editor-rail-tick${landmark ? " editor-rail-landmark" : ""}`;
        tick.style.top = `${this.stops.length < 2 ? 50 : index / (this.stops.length - 1) * 100}%`;
        this.track.append(tick);
        return tick;
      });
      this.active = -1;
      this.dom.setAttribute("aria-valuemin", "1");
      this.dom.setAttribute("aria-valuemax", String(this.stops.length));
      if (!this.stops.length) this.hide();
      this.measure();
    }

    private arm = () => {
      this.stopAnimation();
      this.userUntil = performance.now() + 1800;
    };

    private onWriting = () => {
      this.userUntil = 0;
      this.distance = 0;
      this.stopAnimation();
      this.hide();
    };

    private onScroll = () => {
      const top = this.view.scrollDOM.scrollTop;
      if (this.pointer === null && !this.animating && performance.now() < this.userUntil) {
        this.distance += Math.abs(top - this.lastTop);
        // Once revealed, keep it available throughout this scrolling session.
        if (this.distance >= this.view.scrollDOM.clientHeight && this.stops.length && !this.parseTimer) {
          this.dom.classList.add("editor-rail-visible");
          this.dom.setAttribute("aria-hidden", "false");
          this.scheduleHide();
        }
      }
      this.lastTop = top;
      this.measure();
    };

    private scheduleHide() {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = window.setTimeout(() => { if (this.pointer === null) this.hide(); }, 1800);
    }

    private hide() {
      this.dom.classList.remove("editor-rail-visible");
      this.dom.setAttribute("aria-hidden", "true");
    }

    private select(index: number) {
      if (index === this.active || !this.stops[index]) return;
      this.ticks[this.active]?.classList.remove("editor-rail-current");
      this.active = index;
      this.ticks[index]?.classList.add("editor-rail-current");
      const stop = this.stops[index];
      this.preview.textContent = this.behaviour === "page" ? `Page ${stop.number} / ${this.stops.length}` : `${stop.number} · ${stop.title}`;
      this.dom.setAttribute("aria-valuenow", String(index + 1));
      this.dom.setAttribute("aria-valuetext", this.behaviour === "page" ? `Page ${stop.number} of ${this.stops.length}` : `Scene ${stop.number}: ${stop.title}`);
      this.preview.style.top = `${this.stops.length < 2 ? 50 : index / (this.stops.length - 1) * 100}%`;
    }

    private measure() {
      if (this.destroyed || this.parseTimer || !this.stops.length) return;
      this.view.requestMeasure({ key: this,
        read: (view) => {
          const scroller = view.scrollDOM;
          const offset = scroller.getBoundingClientRect().top - view.documentTop;
          if (this.pointer !== null || this.animating) {
            const stop = this.stops[this.active];
            return stop ? { destination: Math.max(0, view.lineBlockAt(stop.from).top - offset + scroller.scrollTop - scroller.clientHeight * .25) } : {};
          }
          return { index: sceneAtPosition(this.stops, view.lineBlockAtHeight(Math.max(0, offset + scroller.clientHeight * .25)).from) };
        },
        write: (result) => {
          if (this.destroyed) return;
          if (result.index !== undefined) this.select(result.index);
          if (result.destination !== undefined) {
            this.destination = Math.min(result.destination, Math.max(0, this.view.scrollDOM.scrollHeight - this.view.scrollDOM.clientHeight));
            this.animate();
          }
        },
      });
    }

    private seek(y: number) {
      if (!this.dragBounds) return;
      this.select(sceneAtRatio((y - this.dragBounds.top) / Math.max(1, this.dragBounds.height), this.stops.length));
      this.measure();
    }

    private start = (event: PointerEvent) => {
      if (event.button !== 0 || this.pointer !== null || this.view.composing || this.view.dom.closest("[inert]") || this.parseTimer || !this.stops.length) return;
      event.preventDefault();
      event.stopPropagation();
      this.onNavigate();
      this.stopAnimation();
      window.clearTimeout(this.hideTimer);
      this.pointer = event.pointerId;
      this.dragBounds = this.track.getBoundingClientRect();
      this.dom.setPointerCapture(event.pointerId);
      this.dom.classList.add("editor-rail-dragging");
      this.seek(event.clientY);
    };

    private move = (event: PointerEvent) => {
      if (event.pointerId !== this.pointer) return;
      event.preventDefault();
      this.seek(event.clientY);
    };

    private end = (event: PointerEvent) => {
      if (event.pointerId !== this.pointer) return;
      this.seek(event.clientY);
      this.animating = true;
      this.pointer = null;
      this.dom.releasePointerCapture(event.pointerId);
      this.dom.classList.remove("editor-rail-dragging");
      this.scheduleHide();
    };

    private cancel = () => {
      const pointer = this.pointer;
      if (pointer === null) return;
      this.pointer = null;
      if (pointer !== null && this.dom.hasPointerCapture(pointer)) this.dom.releasePointerCapture(pointer);
      this.dom.classList.remove("editor-rail-dragging");
      this.stopAnimation();
      this.scheduleHide();
    };

    private animate() {
      if (this.frame) return;
      this.animating = true;
      this.lastFrame = performance.now();
      this.frame = requestAnimationFrame(this.step);
    }

    private step = (now: number) => {
      this.frame = 0;
      if (this.destroyed) return;
      const scroller = this.view.scrollDOM;
      const gap = this.destination - scroller.scrollTop;
      const amount = this.reducedMotion?.matches ? 1 : 1 - Math.exp(-Math.min(64, now - this.lastFrame) / 45);
      this.lastFrame = now;
      scroller.scrollTop = Math.abs(gap) < 1 ? this.destination : scroller.scrollTop + gap * amount;
      if (Math.abs(this.destination - scroller.scrollTop) > 1) this.frame = requestAnimationFrame(this.step);
      else {
        scroller.scrollTop = this.destination;
        this.animating = false;
      }
    };

    private stopAnimation() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.animating = false;
    }

    destroy() {
      this.destroyed = true;
      this.stopAnimation();
      window.clearTimeout(this.hideTimer);
      window.clearTimeout(this.parseTimer);
      this.view.scrollDOM.removeEventListener("scroll", this.onScroll);
      this.view.scrollDOM.removeEventListener("touchstart", this.arm);
      this.view.scrollDOM.removeEventListener("touchmove", this.arm);
      this.view.scrollDOM.removeEventListener("wheel", this.arm);
      this.view.contentDOM.removeEventListener("beforeinput", this.onWriting);
      this.dom.remove();
    }
}

export function rail(onNavigate: () => void, behaviour: RailBehaviour = "scene") {
  return ViewPlugin.define((view) => new Rail(view, onNavigate, behaviour));
}
