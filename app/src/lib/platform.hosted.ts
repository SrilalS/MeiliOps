// Hosted build of platform.ts (see vite.config.ts: `X.hosted.ts` replaces `X.ts` in
// `vite build --mode hosted`). The browser has no OS keychain, no Tauri and no API keys at all:
// the server holds them. So none of the desktop bridge is compiled into the web bundle.
import type * as Desktop from "./platform";

export const isTauri = false;

/** UI preferences only (theme and the like), kept in this browser. */
export const loadSetting: typeof Desktop.loadSetting = async <T>(key: string, fallback: T) => {
  const raw = localStorage.getItem(`meiliops:${key}`);
  return raw ? (JSON.parse(raw) as T) : fallback;
};

export const saveSetting: typeof Desktop.saveSetting = async (key, value) => {
  localStorage.setItem(`meiliops:${key}`, JSON.stringify(value));
};

/** Keys never reach the browser in hosted mode: there is nothing to read or store. */
export const secrets: typeof Desktop.secrets = {
  async get() {
    return undefined;
  },
  async set() {},
  async delete() {},
};

export const copyText: typeof Desktop.copyText = async (text) => {
  await navigator.clipboard.writeText(text);
};

export const openExternal: typeof Desktop.openExternal = async (url) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

export const downloadText: typeof Desktop.downloadText = (filename, text, type = "application/json") => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const trimMemoryWhenMinimized: typeof Desktop.trimMemoryWhenMinimized = async () => {};
