---
title: "Architecture of MeiliOps"
description: "How MeiliOps is put together: a SolidJS app in a Tauri 2 shell, a typed client generated from Meilisearch's OpenAPI spec, and the hosted server."
---

# Architecture

```
┌────────────────────────────── MeiliOps ───────────────────────────────┐
│  SolidJS UI (TypeScript)                                              │
│   views/ ── state/app.ts ── api/meili.ts ──── HTTP ────▶ Meilisearch  │
│               │   (connections,     (typed client,                    │
│               │    tasks, toasts)    reachability hooks)              │
│               ├─ state/instances.ts ─┬─ process.rs ───▶ meilisearch   │
│               │                      │                  (native)      │
│               │                      └─ container.rs ─▶ docker/podman │
│               └─ state/updater.ts ── updater plugin ──▶ GitHub        │
├───────────────────────────────────────────────────────────────────────┤
│  Tauri 2 shell (Rust, about 600 lines)                                │
│   lib.rs       OS keychain for API keys                               │
│   files.rs     file ops inside the app data folder                    │
│   memory.rs    WebView2 memory target while minimized                 │
│   process.rs   side-by-side Meilisearch versions                      │
│   container.rs Docker / Podman, only the commands MeiliOps issues     │
│   plugins     store · shell · http · upload · os · updater · process  │
└───────────────────────────────────────────────────────────────────────┘
```

## Stack

| Layer | Choice | Why |
|---|---|---|
| Shell | Tauri 2 | Uses the OS WebView instead of bundling Chromium: small installer, low memory |
| UI | SolidJS + Vite | Fine-grained reactivity without a virtual DOM; small runtime |
| Editor | CodeMirror 6 | Lazy-loaded; JSON linting and inline diffs |
| Grid | TanStack Virtual | Renders only visible rows |
| Icons | Lucide | Per-icon imports, tree-shaken |

## Source layout

| Path | What |
|---|---|
| `app/src/api/meili.ts` | Dependency-free HTTP client. Every call is `req("METHOD", "/literal/path")`, typed against the generated OpenAPI types |
| `app/src/api/schema.d.ts` | Generated from `app/spec/meilisearch-openapi.json` (don't edit) |
| `app/src/state/app.ts` | Connections and their states, the active client, navigation, task tracking, notifications |
| `app/src/state/instances.ts` | Local instance manager: binary install, start/stop, launch flags |
| `app/src/state/theme.ts` | System / light / dark theme |
| `app/src/lib/` | SSE reader, schema analysis, `meilisearch --help` parser, tenant tokens, version gating (`compat.ts`), what a key may do (`access.ts`), the platform bridge (`platform.ts`) |
| `app/src/views/` | Screens; `views/index/` holds the index tabs, including the map (`MapTab.tsx`, drawn on a canvas over `assets/land.json`) |
| `app/src-tauri/` | The native shell, capabilities and bundle config |
| `app/server/` | The hosted mode server (see [Hosted mode](#hosted-mode)) |
| `app/scripts/` | Coverage report, generators, the hosted bundle check, the test identity provider and sign-in tests, memory measurement |
| `deploy/kubernetes/` | Manifests for hosted mode |
| `tools/hosted-export/` | Writes a hosted-only copy of the project |

## Connection lifecycle

```
idle ──connect──▶ connecting ──ok──▶ ready ◀──server back──┐
                      │                 │                   │
                      └──fail──▶ error  └──server gone──▶ lost
```

- **error**: the first connection failed. An error screen offers Retry, Edit and Back.
- **lost**: the server stopped answering after connecting. Screens stay mounted, polling and streams pause, a watchdog probes `/health` every 3 s, and error panels retry by themselves once it's back.

The HTTP client reports reachability through two hooks (`onUnreachable`, `onReachable`), which is how the whole app learns about a lost server from any failed request.

## Hosted mode

The same UI also ships as a web app, served by a small Node.js server with no dependencies (`app/server/`). `npm run build:web` builds both into `dist-server/`, and `app/Containerfile` turns that into the image.

```
Browser ──▶ MeiliOps server (app/server) ──key added──▶ Meilisearch
   │            ├─ main.ts    static files, /api/servers/<id>/* proxy, audit log
   │            ├─ auth.ts    OpenID Connect sign-in, signed session cookie, roles
   │            └─ config.ts  everything from environment variables
   └─ the web build: the same views, with the desktop parts swapped out
```

- **The browser never holds a URL or a key.** It knows server IDs and calls `api/servers/<id>/…`; the server adds the key from its environment. Sign-in is always on.
- **Roles are enforced on the server.** A read-only user's writes are refused in the proxy; the UI only mirrors that by hiding write controls (`readOnly()` in `state/app.ts`).
- **Desktop-only code is left out, not just switched off.** A module `X.ts` with a sibling `X.hosted.ts` has two implementations: `lib/platform`, `state/instances`, `state/updater`, and the connection form, update dialog and instances screen. In `vite build --mode hosted` the sibling is used in the module's place and every `@tauri-apps/*` import resolves to an empty module (`vite.config.ts`). `scripts/check-hosted-bundle.mjs` fails the build if any of it turns up in the bundle.
- **The pairs can't drift.** A hosted sibling never imports its desktop module, not even for types. `src/lib/hosted.parity.ts` is type-checked but in no bundle, and fails `npm run typecheck` when a pair stops matching.
- **`tools/hosted-export`** writes a copy of the project with only hosted mode in it, for an organisation that keeps its own repository of what it deploys. It relies on the same pairs, and goes one way: this repository is the only place the code is written. See its README.

`hosted` (`lib/hosted.ts`) is the flag for the few places a screen differs. Two more things in `state/app.ts` shape what a user sees: `readOnly()`, and on the desktop `searchOnly()`, both set from what the connection's key may do (`lib/access.ts`).

## Why there is Rust at all

Five small files, each for something no Tauri plugin could do:

- **Keychain** (`lib.rs`): there's no Tauri plugin for the OS credential store.
- **Files** (`files.rs`): `tauri-plugin-fs` rejects every existing path under the app data folder on Windows (its scope check never matches Windows' `\\?\` path form), so the instance manager uses these small, sandboxed commands instead.
- **Memory** (`memory.rs`): Tauri doesn't expose WebView2's memory target level.
- **Processes** (`process.rs`): the shell plugin can only run programs at paths fixed at build time, and each installed Meilisearch version lives in its own folder. It also ties every instance it starts to the app, so none is left running when the app exits.
- **Containers** (`container.rs`): the shell plugin can allow Docker or Podman only with any arguments at all. This accepts just the commands MeiliOps issues: the official Meilisearch image, `meiliops-*` names, a port on `127.0.0.1`, no host folders.
