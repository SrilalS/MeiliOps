<p align="center">
  <img src="app/public/icon.svg" width="88" alt="MeiliOps logo" />
</p>

<h1 align="center">MeiliOps</h1>

<p align="center">
  <b>The admin console for self-hosted <a href="https://www.meilisearch.com">Meilisearch</a>.</b><br />
  For a team: single sign-on, admin and read-only roles, an audit log, and API keys that never reach the browser.<br />
  For yourself: a small desktop app with your keys in the OS keychain.
</p>

<p align="center">
  <a href="https://github.com/SrilalS/MeiliOps/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/SrilalS/MeiliOps?color=ff5cb2&label=download" /></a>
  <a href="https://github.com/SrilalS/MeiliOps/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SrilalS/MeiliOps/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="Meilisearch stable API coverage" src="https://img.shields.io/badge/Meilisearch%201.59%20stable%20API-100%25-5468ff" />
  <img alt="Status: beta" src="https://img.shields.io/badge/status-beta-f5a524" />
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-00c7b7" /></a>
</p>

<p align="center">
  <a href="https://srilals.github.io/MeiliOps/"><b>Documentation</b></a> ·
  <a href="https://github.com/SrilalS/MeiliOps/releases/latest"><b>Download</b></a> ·
  <a href="https://srilals.github.io/MeiliOps/guide/getting-started">Getting started</a> ·
  <a href="https://srilals.github.io/MeiliOps/guide/hosted">Host it for a team</a> ·
  <a href="https://srilals.github.io/MeiliOps/development/">Contributing</a>
</p>

![MeiliOps in a browser: signing in as an admin, browsing and searching documents, zooming the map, searching every index at once, then signing in again as a read-only user](docs/public/screenshots/demo.gif)

**Try it in a minute**, with Docker or Podman. This starts Meilisearch with sample data, MeiliOps, and a test sign-in page:

```bash
git clone --depth 1 https://github.com/SrilalS/MeiliOps
docker compose -f MeiliOps/deploy/compose/compose.yaml up
```

Open <http://localhost:8098/> and sign in as `alice` (admin) or `rita` (read only). It is a demo, not a deployment: [what it runs](https://srilals.github.io/MeiliOps/guide/hosted#try-it-locally).

## Why MeiliOps

Self-hosted Meilisearch ships a search preview, but no admin tool, and no way to give a team access without handing everyone a key. MeiliOps is that tool, in the spirit of MongoDB Compass and pgAdmin:

- 🔐 **Your keys never sit in a browser.** Hosted, they stay in the server's environment and it adds them to each request it forwards. On the desktop they go to Windows Credential Manager, macOS Keychain or the Secret Service. Nothing to paste into a web page, and no CORS to open on your Meilisearch.
- 👥 **Built for a team.** People sign in with your identity provider (OpenID Connect, tested with Microsoft Entra ID). Their groups make them an admin or read-only, and read-only is enforced on the server, not just hidden in the UI. Every change is logged with who made it.
- 🧭 **The whole stable API, checked.** Every stable Meilisearch operation has a screen (144 of 147 in v1.59; the other 3 are Enterprise-only and reachable from the built-in API console). CI fails the build when a new one doesn't. Works with Meilisearch 1.18 and newer.
- 🕵️ **No telemetry.** MeiliOps talks to your servers and, on the desktop, GitHub (update check, Meilisearch downloads). Nothing else. [Every host it contacts](https://srilals.github.io/MeiliOps/reference/security#network-access).

## Two ways to run it

| | 👥 Hosted, for a team | 🖥️ Desktop, for yourself |
|---|---|---|
| What it is | A small container next to your Meilisearch servers | An app for Windows, macOS and Linux |
| Who signs in | Your identity provider. Sign-in can't be turned off | Nobody: it's your machine |
| Access | Admin or read-only, from your groups | Whatever your key allows |
| Where keys live | The server's environment (a Kubernetes Secret) | The OS keychain |
| Audit | Every change, with the user (optionally every read) | Not applicable |
| Updates | Deploy a new image | Signed in-app updates |
| Only here | Roles, audit log | Local instances, any Meilisearch version side by side |
| Footprint | 76 MB image with no shell; runs in 64 MB of RAM | 3 MB installer; about 170 MB of RAM at idle, mostly the system WebView |

The hosted build contains none of the desktop-only code (updater, instance manager, keychain bridge), and CI checks that. Details: [hosting guide](https://srilals.github.io/MeiliOps/guide/hosted).

## Features

| | |
|---|---|
| 📄 **Documents** | Virtualized grid for large indexes, filter and sort, JSON editor, import from JSON / NDJSON / CSV, bulk delete, export |
| 🔎 **Search playground** | Search-as-you-type with filters, sort, facets, hybrid and semantic search, ranking-score details, similar documents |
| 🧬 **Schema** | Field types, fill rates, value ranges and top values; exact facet counts; click a value to see matching documents; one-click "make filterable" |
| 🗺️ **Map** | Documents with `_geo` plotted on a map and clustered, with a box or circle tool that hands you the geo filter. No tile server and no third-party requests: the outline ships with the app |
| ⚙️ **Settings** | Every index setting with changes highlighted against the server, re-index warnings, and a template tester for embedders |
| 📋 **Tasks and batches** | Live updates, filters, cancel and delete by filter, progress bars |
| 🔑 **API keys** | Create, edit and delete keys; generate tenant tokens locally |
| 📈 **Operations** | Prometheus metrics dashboard, live logs, export to another instance, webhooks, dumps and snapshots, experimental features |
| 🧪 **Search features** | Search across indexes as you type (one ranked list, or index by index), search rules, chat workspaces with a streaming playground |
| 🔑 **Any key** | Works with a read-only or search-only key, not just the master key: it shows what that key can use and hides the rest |
| 👥 **Team access** (hosted) | OpenID Connect sign-in, admin and read-only roles from your groups, sessions that end on sign-out, an audit log of every change |
| 🖥️ **Local instances** (desktop) | Run any Meilisearch version natively (SHA-256 verified binaries, side by side) or in Docker / Podman, each instance with its own port, key and launch flags |
| 🛟 **Resilient connections** | Detects a server going away, keeps your place, and reconnects on its own |
| 🌗 **Themes** | System, light and dark, in Meilisearch's colors |

<table>
  <tr>
    <td><img src="docs/public/screenshots/schema.png" alt="Schema analysis" /></td>
    <td><img src="docs/public/screenshots/search.png" alt="Search playground" /></td>
  </tr>
  <tr>
    <td><img src="docs/public/screenshots/tasks.png" alt="Live tasks" /></td>
    <td><img src="docs/public/screenshots/overview-light.png" alt="Light theme" /></td>
  </tr>
</table>

## Install

> [!IMPORTANT]
> MeiliOps is in **beta** (0.x). The desktop app is used daily on Windows; the macOS and Linux builds have had less real-world use. Hosted mode is newer: **use 0.6.0 or later**, because 0.5.x had a sign-in bypass. Expect rough edges and please [report them](https://github.com/SrilalS/MeiliOps/issues) (security issues [privately](https://github.com/SrilalS/MeiliOps/security/advisories/new)).

### Hosted, for a team

```bash
podman pull ghcr.io/srilals/meiliops-web:0.7.0
```

The image is published for amd64 and arm64 with every release. You give it your Meilisearch URLs and keys, and your identity provider's details, as environment variables. [`deploy/kubernetes/meiliops.yaml`](deploy/kubernetes/meiliops.yaml) is a production manifest (restricted Pod Security, NetworkPolicy, one replica by design), and the [hosting guide](https://srilals.github.io/MeiliOps/guide/hosted) covers the settings, Microsoft Entra ID setup, sizing and a local test setup.

### Desktop

On Windows, install it with [winget](https://learn.microsoft.com/windows/package-manager/winget/):

```powershell
winget install SrilalS.MeiliOps
```

winget checks the download against the hash in the manifest Microsoft reviewed. It can be a release or two behind for a while after a new version; the app then offers the update itself.

Or download the latest installer from **[Releases](https://github.com/SrilalS/MeiliOps/releases/latest)**:

| Platform | File |
|---|---|
| Windows 10 / 11 (x64) | `MeiliOps_<version>_x64-setup.exe` (per-user, no admin rights needed) |
| macOS | `MeiliOps_<version>_aarch64.dmg` (Apple Silicon) or `_x64.dmg` (Intel) |
| Linux (x64) | `.deb`, `.rpm` or `.AppImage` |

From 0.4 on, MeiliOps updates itself: an **Update** button appears in the title bar when a new release is out, and every update is verified against the release signing key.

> [!NOTE]
> Builds aren't code-signed yet. On Windows, choose **More info → Run anyway** in the SmartScreen prompt; on macOS, right-click the app and choose **Open** the first time. [More help](https://srilals.github.io/MeiliOps/guide/troubleshooting).

MeiliOps supports **Meilisearch 1.18 and newer**, with full coverage of the latest stable release (currently 1.59). Features a server is too old for are marked with the version they need.

## Development

The app is TypeScript end to end, including the hosted server (plain Node.js, no dependencies). The Rust shell is about 600 lines and you shouldn't need to touch it.

```bash
cd app
npm install
npm run dev          # UI in a browser at http://localhost:1420
npm run tauri dev    # the desktop app
npm run typecheck
npm run coverage     # which Meilisearch operations have a screen
npm run build:web    # the hosted build (web app + server) into dist-server/
```

Prerequisites: Node.js 22, Rust via [rustup](https://rustup.rs), and on Windows the MSVC build tools. See the [contributing guide](https://srilals.github.io/MeiliOps/development/) and [architecture notes](https://srilals.github.io/MeiliOps/development/architecture).

| Folder | What |
|---|---|
| [`app/`](app) | The app (Tauri 2 + SolidJS) and, in [`app/server/`](app/server), the hosted server |
| [`deploy/`](deploy) | Kubernetes manifests for hosted mode |
| [`docs/`](docs) | This project's documentation site (VitePress) |
| [`Research/`](Research) | Design research: API surface, framework evaluation, performance measurements |

## License

[MIT](LICENSE). MeiliOps is an independent project and is not affiliated with or endorsed by Meilisearch.
