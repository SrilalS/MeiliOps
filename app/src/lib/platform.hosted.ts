// The web (hosted) implementation of the platform module. Where a desktop implementation
// exists beside it (platform.ts), the hosted build uses this file in its place.
//
// The browser has no OS keychain and no API keys at all: the server holds them. So nothing
// here stores a secret, runs a program or talks to anything but the page's own server.
// This file must not import the desktop implementation: `hosted.parity.ts` checks that the
// two keep the same shape.

export const isTauri = false;

/** UI preferences only (theme and the like), kept in this browser. */
export async function loadSetting<T>(key: string, fallback: T): Promise<T> {
  const raw = localStorage.getItem(`meiliops:${key}`);
  return raw ? (JSON.parse(raw) as T) : fallback;
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  localStorage.setItem(`meiliops:${key}`, JSON.stringify(value));
}

/** Keys never reach the browser in hosted mode: there is nothing to read or store. */
export const secrets = {
  async get(_account: string): Promise<string | undefined> {
    return undefined;
  },
  async set(_account: string, _secret: string): Promise<void> {},
  async delete(_account: string): Promise<void> {},
};

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}

/** Open a web page in a new browser tab. */
export async function openExternal(url: string): Promise<void> {
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Save text as a file via a download link. */
export function downloadText(filename: string, text: string, type = "application/json"): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function trimMemoryWhenMinimized(): Promise<void> {}

/** There is no native HTTP client in a browser: callers fall back to `fetch`. */
export async function nativeFetch(): Promise<typeof fetch | undefined> {
  return undefined;
}

export interface WindowControls {
  minimize(): void;
  toggleMaximize(): void;
  close(): void;
  isMaximized(): Promise<boolean>;
  onResized(cb: () => void): Promise<() => void>;
}

/** The browser draws its own window frame. */
export async function windowControls(): Promise<WindowControls | undefined> {
  return undefined;
}
