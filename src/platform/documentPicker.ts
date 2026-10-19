export function usesAndroidDocuments(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window &&
    /Android/i.test(navigator.userAgent);
}

/** Android's document picker retains read/write grants across app restarts. */
export async function pickAndroidDocument(name = "", mime = "*/*"): Promise<string | null> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<string | null>("pick_document", { name, mime });
}
