export async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch { /* Older Android WebViews may require the selection-based fallback. */ }
  const previous = document.activeElement;
  const input = document.createElement("textarea");
  input.value = text;
  input.className = "clipboard-copy-buffer";
  // Keep the buffer inside the active dialog, outside the inert writing surface.
  (document.querySelector(".navigator-panel") ?? document.querySelector(".scene-navigator-page") ?? document.body).appendChild(input);
  input.select();
  try {
    if (typeof document.execCommand !== "function" || !document.execCommand("copy")) throw new Error("Couldn't copy the scene. Try again after allowing clipboard access.");
  } finally {
    input.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
  }
}
