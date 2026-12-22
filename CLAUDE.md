# MeiliOps — Project Memory

Native desktop admin app for **Meilisearch** (Compass / pgAdmin class). MIT licensed.
No AI-DLC or other process frameworks: plan briefly, build, verify.

## 🎯 Non-negotiables

1. **100% coverage of Meilisearch's stable API** for the latest stable release. Experimental routes are best-effort. Enterprise-only routes (`/network*`) are out of scope and console-only.
2. **No Electron.** Tauri 2 + TypeScript (SolidJS). Memory: see `Research/08-performance-results.md`.
3. Windows 11 x64 first; macOS and Linux must keep building.
4. **The team writes TypeScript only.** Native code is limited to `app/src-tauri/src/lib.rs` (keychain), `files.rs` (sandboxed file ops), `memory.rs` (WebView2 memory target, not exposed by Tauri), `process.rs` (runs side-by-side Meilisearch versions; the shell scope can't allow a per-version path) and `container.rs` (runs Docker/Podman; the shell scope can only allow "any arguments"). Prefer Tauri plugins; add Rust only when a plugin is broken or missing, and document why.
5. API keys live in the OS credential store, never in plain-text config. **Hosted mode** (web build in a container) is the one exception: keys come from the pod's environment (a Kubernetes Secret) and must never reach the browser.

## 🗺️ Layout

| Path | What |
|---|---|
| `app/src/api/meili.ts` | Dependency-free HTTP client. **Every call is `req("METHOD", "/literal/path")`**, typed against the generated OpenAPI types |
| `app/src/api/schema.d.ts` | Generated from `app/spec/meilisearch-openapi.json` (don't edit) |
| `app/src/api/operations.json` | Generated op catalog for the API console (`npm run gen`) |
| `app/src/api/since.json` | Generated (`npm run gen` → `scripts/gen-since.mjs`): operations newer than the minimum supported Meilisearch (1.18) and the version that added each |
| `app/server/` | Hosted mode server (Node, no dependencies): serves the web build, proxies `/api/servers/<id>/*` to Meilisearch adding the key from env, built-in OIDC sign-in (`auth.ts`), `MEILIOPS_PUBLIC_PATH`, audit log. `npm run build:web` builds it with the app into `dist-server/` |
| `app/scripts/mock-oidc.mjs`, `test-hosted-auth.mjs` | Test-only OIDC provider and the end-to-end sign-in and proxy-path checks against it (CI runs them). Setup in `docs/guide/hosted.md` |
| `app/src/lib/hosted.ts` | `hosted` flag (`vite build --mode hosted`), loads the server list from `/api/config` |
| `app/Containerfile`, `deploy/kubernetes/` | Hosted image (~76 MB, built `FROM scratch`: Node.js and its libraries only, no shell or package manager, base images pinned by digest and bumped by `.github/dependabot.yml`) and manifests; `kind-test.yaml` runs MeiliOps with Meilisearch 1.60 and 1.18. The build stage runs on `$BUILDPLATFORM` (its output is CPU-independent), so multi-arch builds only emulate the runtime stage |
| `deploy/compose/` | The "try it in a minute" demo the README leads with: Meilisearch with generated sample data (`seed.mjs`), MeiliOps from the **published** image (bump its three `image:` lines at release), and `mock-oidc.mjs` as the sign-in provider, sharing MeiliOps' network so `localhost:9099` means the same thing to the server and the browser. The README's `demo.gif` was recorded against it |
| `app/src/lib/compat.ts` | Version gating: `supports`/`needs`/`settingMissing`, `MIN_VERSION`; `components/Requires.tsx` gates a whole screen |
| `app/src/state/app.ts` | Connections, active client, task tracking (`trackTask`), toasts |
| `app/src/state/instances.ts` | Local instance manager: side-by-side native versions (`bin/<version>/`), Docker/Podman containers, start/stop, launch flags, data-version tracking |
| `app/src/lib/sse.ts` | Fetch-based SSE reader (EventSource can't send auth headers) |
| `app/src/lib/schema.ts` | Schema analysis of a document sample (Schema tab) |
| `app/src/views/index/MapTab.tsx`, `app/src/assets/land.json` | The index Map tab: `_geo` documents drawn on a canvas by our own code over a 27 KB land outline (`scripts/gen-land.mjs` regenerates it from Natural Earth). Loaded lazily, so it is its own chunk |
| `app/src/styles.css` | Design tokens at the top (Meilisearch palette, light + dark on `html[data-theme]`), then components |
| `app/src/state/updater.ts` | In-app updates (tauri-plugin-updater): daily check, title-bar Update button, `UpdateDialog.tsx` |
| `app/src/state/theme.ts` | System / light / dark theme; `index.html` applies it before first paint |
| `app/src/components/icons.ts` | Icon registry (Lucide, per-icon imports). Use icons from here, never Unicode glyphs |
| `app/src/views/TitleBar.tsx` | Custom title bar: connection switcher, breadcrumb, theme menu, window controls |
| `app/src/views/` | Screens. `views/index/settingsCatalog.ts` lists every settings sub-route |
| `app/scripts/coverage.mjs` | API coverage report (`npm run coverage`, `--strict` for CI) |
| `app/scripts/measure-memory.ps1` | Memory of the whole process tree |
| `.github/workflows/ci.yml` | Push/PR: typecheck + `coverage --strict`, then the hosted build, bundle check and sign-in tests (no desktop builds) |
| `.github/workflows/release.yml` | Tag `v*`: checks, draft release, builds (Windows NSIS, macOS arm64 + x64 DMG, Linux deb/rpm/AppImage), then the hosted image (`ghcr.io/srilals/meiliops-web`, amd64 + arm64), then publishes |
| `.github/scripts/updater-manifest.mjs` | Writes the updater feed `latest.json` in the release's publish job (`--test` checks the file-name mapping) |
| `.github/workflows/rust-cache.yml` | Keeps a compiled Rust dependency cache on `main` (on `Cargo.lock` changes + weekly) so releases start warm. Builds nothing that ships |
| `.github/workflows/docs.yml` | Builds `docs/` (VitePress) and deploys it to GitHub Pages on changes to `main`, then tells IndexNow (Bing and others, not Google) which pages changed (`.github/scripts/indexnow.mjs`, `--dry-run` to see the list). Its key is the public file `docs/public/<key>.txt`, not a secret: renaming or deleting it breaks the notification. Run the workflow by hand with `notify_all` to send every page |
| `docs/` | User and developer documentation site. Screenshots in `docs/public/screenshots/`. Keep it in sync when features change. Every page starts with `title` and `description` frontmatter written for what people search for (the sidebar keeps its own short labels in `.vitepress/config.mts`, which also emits the sitemap, canonical and link-preview tags): a new page needs both. `docs/notes/` holds engineering write-ups; anything they quote from the code (line counts, limits, numbers) must be re-checked when that code changes |
| `README.md` | Project front page (features, install, screenshots) |

## ⚠️ Gotchas (learned the hard way)

- **tauri-plugin-fs is broken for us on Windows.** Every *existing* path under `$APPLOCALDATA` is reported "forbidden" (verbatim `\\?\` canonicalization never matches the scope). Hence `files.rs`.
- **`POST /logs/stream` is Brotli-compressed** when the client accepts it, and the compressor holds chunks back forever. Browsers can't opt out, so LogsView uses `@tauri-apps/plugin-http` with `Accept-Encoding: identity` (needs its `unsafe-headers` feature).
- **`@tauri-apps/plugin-*` npm and crate versions must share major.minor**, or `tauri build` fails. `tauri-plugin-http` is pinned to `~2.7` for this reason.
- **Capabilities are compiled in.** After editing `capabilities/*.json`, touch `build.rs` or cargo may not rebuild.
- **Desktop memory rose in late 2026 because of WebView2, not the app, and we don't work around it.** WebView2 158 turned on the Skia Graphite backend, which costs about 35 MB at idle and 80 MB under use, in the browser process (where our in-process GPU lives): 174 MB idle and about 280 MB in use, against 145 and 200 on WebView2 153. Adding `SkiaGraphite` to `--disable-features` restores the old figures (measured: 138 MB idle), but the owner decided on 2026-12-02 **not** to disable it: it is the runtime's default, and a runtime defect is for a WebView2 update to fix. Don't add that switch, or `--disable-gpu`, without asking. Memory moving without a code change means the runtime moved: re-run the published installer of an old version before suspecting the app. `Research/08-performance-results.md` has the method and a table of flags tried (several make it worse).
- **To compare browser flags without rebuilding,** build once with a `--config` that omits `additionalBrowserArgs`, then set `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` per run.
- **`additionalBrowserArgs` in `tauri.conf.json` overrides `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`.** To debug a build over CDP, merge `--remote-debugging-port=9333` in via the `TAURI_CONFIG` env var at build time.
- Something on this machine already listens on **7700**. The dev server uses **7711**, and local instances check ports before starting.
- **CI caches are ref-scoped.** Tag builds can read `main`'s caches but not other tags', so `rust-cache.yml` warms them on `main` and `release.yml` only restores (`save-if: false`). Both must use the same `shared-key` (`tauri-<os>-<rust-target>`), or releases miss.
- **Keep `crate-type = ["rlib"]`.** The template's `staticlib`/`cdylib` (mobile only) each add a full LTO pass: +130 s per build, same binary.
- **Native Meilisearch runs through `process.rs`, containers through `container.rs`.** The shell scope pins one fixed path per program, so side-by-side versions can't be listed in `capabilities/default.json`. `container.rs` allows only the exact Docker/Podman commands `state/instances.ts` builds (Meilisearch image, `meiliops-*` names, loopback port, no host mounts): **a new or changed engine command must be added to its allowlist and its tests** (`cargo test`), or it is refused at runtime. Engines are found by name plus the usual macOS install paths (GUI apps there don't get the shell `PATH`).
- **The desktop window has a CSP** (`tauri.conf.json`): no inline or remote scripts. `connect-src` allows any http(s) host because users connect to arbitrary servers.
- **External links go through `openExternal()`** (`lib/platform.ts`), never a bare `<a target="_blank">`: the desktop window must not navigate away. On the desktop it uses the shell plugin's `open`, which only accepts URLs matching `plugins.shell.open` in `tauri.conf.json` (this project's GitHub and docs pages). A link to anywhere else needs that pattern widened, or it is refused at runtime. The app version shown in the UI is `__APP_VERSION__` (from `package.json`, set in `vite.config.ts`), which works in hosted mode too.
- **Orphaned native instances hold their data open** (Windows won't delete files in use). `process.rs` puts every started instance in a kill-on-close job object, so it dies with the app however the app exits. macOS/Linux have no equivalent yet: an app crash there leaves Meilisearch running until the port check or a failed delete says so.
- **Instance data is per engine.** `dataVersion[engine]` records the version that last opened it: newer → `--upgrade-db` (1.12+), older → refused (`upgradePlan`). Containers use a named volume `meiliops-<id>`, not a bind mount (LMDB over Windows/WSL mounts is unreliable).
- **`<For>` over `<option>`s must key on primitives.** New objects each render re-create the options and the `<select>` snaps to the first one.
- **Updates are signed.** Release builds need the `TAURI_SIGNING_PRIVATE_KEY(_PASSWORD)` secrets; the public key is in `tauri.conf.json` (`plugins.updater.pubkey`). Losing the private key strands every installed copy. Locally, `tauri build` makes the installer and then fails on signing: use `npm run build:unsigned`.
- **`latest.json` is built once, in the publish job**, not by tauri-action (`includeUpdaterJson: false`): parallel jobs overwrite each other's entries, and a draft's asset URLs (`untagged-…`) break on publish. Adding a platform to the matrix means adding it to `REQUIRED` in `updater-manifest.mjs`. macOS must build `--bundles app,dmg`: with `dmg` alone no `.app.tar.gz` update archive is made.
- **Sync `#[tauri::command]`s run on the main thread.** Anything that calls `with_webview` and waits for it must be `async`, or it deadlocks (see `memory.rs`).
- **The window has no native frame on Windows/Linux** (`decorations: false`); `TitleBar.tsx` draws the controls. macOS keeps native traffic lights via `tauri.macos.conf.json` (arrays in platform configs replace, so that file repeats the whole window). Empty title-bar areas need `data-tauri-drag-region`.
- **Connection states** (`state/app.ts`): `idle → connecting → ready ⇄ lost`, or `error`. `lost` means the server stopped answering mid-session: views stay mounted, a watchdog probes `/health`, and `ApiError` panels retry on their own once it's back. Use `connected()` (ready or lost) to decide what renders, and `online()` to gate polling. Open the connection form with `openConnectionForm()`, never `setView`, so Cancel returns to where the user was.
- **Pin the client in long-running async work** (`const m = api()` before the first `await`). The user can switch servers mid-flight, and `api()` would then return the new server.
- **UI consistency:** use the tokens (`--bg*`, `--fg*`, `--accent*`, `--control-h`), never raw colors in components. Buttons, inputs and selects share `--control-h`; icon-only buttons are `.icon-btn` (24px) or `button.square` (control height).
- **Supported Meilisearch: 1.18.0 and newer** (the first release with a published OpenAPI spec). Calls to operations in `since.json` must be gated in the same file (`supports`/`needs`/`<Requires op>`); `coverage --strict` fails otherwise. Old specs sometimes list a route later than it really shipped: `PRESENT_AT_MIN` in `gen-since.mjs` holds those, verified against a live 1.18 server. Don't add support for anything older.
- **The map must never fetch anything but Meilisearch.** No tile server, no map library, no remote fonts or geocoding: the owner ruled out third-party calls and megabytes of map data, and both CSPs would block them anyway. More detail means regenerating `land.json` at a finer scale, and weighing its size. Land that crosses the date line is stored as a jump from one edge to the other; `landOutline()` undoes the jump and draws those rings three times, or a stripe runs across the whole map. `_geoBoundingBox` takes the top right corner first, then the bottom left (checked against a live server).
- **Limited keys (desktop):** `lib/access.ts` works out on connect what the key may do, by trying harmless requests (Meilisearch answers a key that lacks an action exactly like a wrong key, and has no "who am I" route). The result is `server().access`: `full`, `read` (can't create an index: `readOnly()` is true, so the same write controls hide as for a hosted read-only user) or `search` (can't list indexes: `searchOnly()`, the Multi-search screen is the whole app and the user types index names). `server().version` is missing when the key can't read it; version gating then assumes a current server, and anything showing the version must cope. The write check is `POST /indexes` with an empty body: verified against a live server to create no index and no task. Hosted mode skips all of this.
- **Hosted roles and sessions:** `admin` or `readonly`, decided at sign-in from `MEILIOPS_AUTH_ADMIN_GROUPS` / `_READONLY_GROUPS` and kept in the session cookie. The server enforces read-only in `proxy()` (reads only, never `/keys` or `/mcp`); the UI mirrors it with `readOnly()` from `state/app.ts`: **every new write control must be wrapped in `<Show when={!readOnly()}>`** (editors pass `readOnly` to `JsonEditor`), and write-only screens go in `WRITE_ONLY` in `Sidebar.tsx`. A POST that only reads must be in `READ_POSTS` (server) and `isReadOp` (`ConsoleView.tsx`) or read-only users can't use it. Sign-out revokes the session in memory, so hosted mode is **single replica** by design. Sign-in is always on: there is no SSO-proxy or no-auth mode, request headers never identify a user, and `MEILIOPS_AUTH_ENABLED=false` is a startup error. Local and kind testing use `scripts/mock-oidc.mjs`. Policy and audit decisions use `canonicalPath()`, never the raw path.
- **The hosted bundle contains no desktop-only code.** In `vite build --mode hosted` a module `X.ts(x)` with a sibling `X.hosted.ts(x)` is replaced by it (`platform`, `state/instances`, `state/updater`, `InstancesView`, `UpdateDialog`, `ConnectionForm`), and every `@tauri-apps/*` import resolves to an empty module (`vite.config.ts`). A hosted sibling must export whatever the always-present screens import from the real module (the build fails otherwise). **A hosted sibling never imports its desktop module**, not even for types: write the types out, and `src/lib/hosted.parity.ts` (type-check only) fails `npm run typecheck` if the pair drifts. **`@tauri-apps/*` may only be imported in the desktop half of a pair** (`lib/platform.ts`, `state/instances.ts`, `state/updater.ts`): a screen that needs a desktop call gets it through a `platform` function with a web version in `platform.hosted.ts`. New desktop-only features need a hosted sibling or `scripts/check-hosted-bundle.mjs` fails in CI; add new markers to it.
- **`tools/hosted-export/export.mjs` writes a hosted-only copy of the project** into another folder (see its README): hosted siblings take their module's name, desktop files and the `@tauri-apps/*` packages are left out, and it fails if anything desktop remains. It is one-way: this repository is the only place code is written. After changing the pairs, `Containerfile` comments or `package.json` scripts, run it with `--worktree --verify` into a scratch folder (not a path containing `~`: `coverage.mjs` breaks on it).
- **Hosted mode:** the browser has no URLs or keys, only server IDs. Every API call carries `X-MeiliOps: 1` (the server's CSRF guard) and goes to `api/servers/<id>`; the server strips browser auth headers and adds the key. Gate desktop-only UI (connection form, local instances, MCP card) with `hosted`. The server refuses `/keys*` unless `MEILIOPS_ALLOW_KEY_MANAGEMENT` (keys in plain text would outlive SSO), and must never let one bad request throw out of the request handler (it would kill the pod). Sign-in is built in (auth-code + PKCE, ID token verified against JWKS, HMAC-signed session cookie). Behind a Gateway the path is forwarded as-is, so the server strips `MEILIOPS_PUBLIC_PATH` itself and every app URL must stay relative. `/healthz` skips auth for probes. After touching `app/server/auth.ts`, run `scripts/test-hosted-auth.mjs`.
- Some experimental features are **launch flags** (logs route, metrics, task streaming); others are runtime toggles (`/experimental-features`). `ApiError` points users to the right one.

## 🔁 Updating to a new Meilisearch release

1. Download the release's `meilisearch-openapi.json` into `app/spec/`
2. `npx openapi-typescript@7 spec/meilisearch-openapi.json -o src/api/schema.d.ts && npm run gen` (also regenerates `since.json`; downloads each release's spec once into `spec/history/`)
3. `npm run typecheck`: renamed or removed routes fail here
4. `npm run coverage -- --strict`: new stable operations without a screen, and ungated calls to operations newer than 1.18, fail here

## 🚀 Releasing

1. Bump the version in `app/package.json`, `app/src-tauri/Cargo.toml` and `app/src-tauri/tauri.conf.json` (the release fails if the tag doesn't match all three)
2. Commit, then `git tag v0.3.0 && git push origin v0.3.0`
3. The release is published only when every platform builds. Tags like `v0.3.0-beta.1` become pre-releases

## ▶️ Dev loop

- Local server: `.dev/meilisearch.exe` on port 7711 with metrics, logs and task-streaming routes on. The key is in `.dev/dev.env`
- UI in a browser: `npm run dev --prefix app` (secrets fall back to localStorage; local instances need the desktop app)
- Desktop app: `npm run tauri dev --prefix app` (needs `~/.cargo/bin` on PATH)
- Installer: `npm run build:unsigned --prefix app` → `src-tauri/target/release/bundle/nsis/` (no updater signing key needed)
- Docs site: `npm run dev --prefix docs` (VitePress). `npm run build --prefix docs` fails on dead links
