// Platform bridge. Inside Tauri we use the OS keychain + the store plugin.
// In a plain browser (`npm run dev`, used for fast UI iteration) we fall back to
// localStorage — clearly insecure, so it's only for local development.

import { invoke } from "@tauri-apps/api/core";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

type StoreLike = {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
};

let storePromise: Promise<StoreLike> | undefined;

function store(): Promise<StoreLike> {
  storePromise ??= (async () => {
    if (isTauri) {
      const { load } = await import("@tauri-apps/plugin-store");
      return (await load("meiliops.json", { autoSave: 200, defaults: {} })) as StoreLike;
    }
    return {
      async get<T>(key: string) {
        const raw = localStorage.getItem(`meiliops:${key}`);
        return raw ? (JSON.parse(raw) as T) : undefined;
      },
      async set(key: string, value: unknown) {
        localStorage.setItem(`meiliops:${key}`, JSON.stringify(value));
      },
    };
  })();
  return storePromise;
}

export async function loadSetting<T>(key: string, fallback: T): Promise<T> {
  return (await (await store()).get<T>(key)) ?? fallback;
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  await (await store()).set(key, value);
}

export const secrets = {
  async get(account: string): Promise<string | undefined> {
    if (isTauri) return (await invoke<string | null>("secret_get", { account })) ?? undefined;
    return localStorage.getItem(`meiliops:dev-insecure-secret:${account}`) ?? undefined;
  },
  async set(account: string, secret: string): Promise<void> {
    if (isTauri) return invoke("secret_set", { account, secret });
    localStorage.setItem(`meiliops:dev-insecure-secret:${account}`, secret);
  },
  async delete(account: string): Promise<void> {
    if (isTauri) return invoke("secret_delete", { account });
    localStorage.removeItem(`meiliops:dev-insecure-secret:${account}`);
  },
};

export async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}

/**
 * Open a web page in the user's default browser. The desktop window itself never navigates
 * away, and only the URLs matched by `plugins.shell.open` in tauri.conf.json are allowed.
 */
export async function openExternal(url: string) {
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-shell");
    return open(url);
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Save text as a file via a download link (works in WebView2 and browsers). */
export function downloadText(filename: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Ask WebView2 to trim memory while the window is minimized, and restore the normal target
 * when it comes back. Measured effect: see Research/08-performance-results.md.
 */
export async function trimMemoryWhenMinimized() {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  let low = false;
  await win.onResized(async () => {
    const minimized = await win.isMinimized();
    if (minimized === low) return;
    low = minimized;
    await invoke("webview_memory_low", { low }).catch((e) => console.warn("webview_memory_low", e));
  });
}

/**
 * The desktop app's native HTTP client, which can send `Accept-Encoding: identity` (browsers
 * can't). Undefined in a plain browser: callers fall back to `fetch`.
 */
export async function nativeFetch(): Promise<typeof fetch | undefined> {
  if (!isTauri) return undefined;
  return (await import("@tauri-apps/plugin-http")).fetch as typeof fetch;
}

export interface WindowControls {
  minimize(): void;
  toggleMaximize(): void;
  close(): void;
  isMaximized(): Promise<boolean>;
  onResized(cb: () => void): Promise<() => void>;
}

/** The app's own window, for the title bar's buttons. Undefined in a browser. */
export async function windowControls(): Promise<WindowControls | undefined> {
  if (!isTauri) return undefined;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  return {
    minimize: () => void win.minimize(),
    toggleMaximize: () => void win.toggleMaximize(),
    close: () => void win.close(),
    isMaximized: () => win.isMaximized(),
    onResized: (cb) => win.onResized(cb),
  };
}
