import { invoke } from "@tauri-apps/api/core";
import { isNative } from "../platform/files";

export type DocumentType = "fountain" | "markdown" | "canvas";

export interface ScriptInfo {
  type?: DocumentType;
  name: string;
  fileName: string;
  content: string;
  savedContent: string;
}

export interface ActoneBundle {
  scripts: ScriptInfo[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  settings: Record<string, any>;
  promptChats?: { conversations: unknown[]; activeConversationId: string | null };
  isLegacy?: boolean;
}

function requireNativeFileCore(): void {
  if (!isNative()) {
    throw new Error("ActOne's native file service is unavailable.");
  }
}

export async function unpackActoneBundle(bytes: Uint8Array, bundleName?: string): Promise<ActoneBundle> {
  requireNativeFileCore();
  return invoke<ActoneBundle>("unpack_actone_bundle", {
    bytes: Array.from(bytes),
    bundleName,
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function packActoneBundle(scripts: ScriptInfo[], settings: Record<string, any>): Promise<Uint8Array> {
  requireNativeFileCore();
  return new Uint8Array(
    await invoke<number[]>("pack_actone_bundle", { scripts, settings })
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function packActoneBundleAsync(scripts: ScriptInfo[], settings: Record<string, any>): Promise<Uint8Array> {
  return packActoneBundle(scripts, settings);
}

export async function readActoneBundle(path: string, bundleName?: string): Promise<ActoneBundle> {
  requireNativeFileCore();
  return invoke<ActoneBundle>("read_actone_bundle", { path, bundleName });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function saveActoneBundle(path: string, scripts: ScriptInfo[], settings: Record<string, any>): Promise<void> {
  requireNativeFileCore();
  await invoke("save_actone_bundle", { path, scripts, settings });
}
