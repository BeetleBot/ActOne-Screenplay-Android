import { isNative } from "./files";

/** Native Android already resizes the WebView frame for system bars and IME. */
export function trackViewport(onKeyboardVisibility: (visible: boolean) => void): () => void {
  const native = isNative();
  const viewport = window.visualViewport;
  const height = () => native ? window.innerHeight : viewport?.height ?? window.innerHeight;
  let previous = height();
  const update = () => {
    const current = height();
    document.documentElement.style.setProperty("--app-height", native ? "100%" : `${current}px`);
    if (current < previous - 80) onKeyboardVisibility(true);
    else if (current > previous + 80) onKeyboardVisibility(false);
    previous = current;
  };
  update();
  viewport?.addEventListener("resize", update);
  window.addEventListener("resize", update);
  window.addEventListener("focus", update);
  return () => {
    viewport?.removeEventListener("resize", update);
    window.removeEventListener("resize", update);
    window.removeEventListener("focus", update);
    document.documentElement.style.removeProperty("--app-height");
  };
}
