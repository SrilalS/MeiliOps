---
title: "Getting started with MeiliOps, an admin app for Meilisearch"
description: "Install MeiliOps on Windows, macOS or Linux, connect it to a Meilisearch server, and find your way round: documents, search, settings, tasks and keys."
---

# Getting started

MeiliOps is an admin console for [Meilisearch](https://www.meilisearch.com) servers, in the spirit of MongoDB Compass and pgAdmin. This page gets you started with the **desktop app**; to run it as a web app for a team, with single sign-on and roles, see [Web hosting](./hosted). It targets the **latest stable Meilisearch release** (currently v1.60) and supports **every release from v1.18**. On an older server, screens for features it doesn't have explain which version they need.

## Install

On Windows, the quickest way is [winget](https://learn.microsoft.com/windows/package-manager/winget/):

```powershell
winget install SrilalS.MeiliOps
```

winget checks the download against the hash in the manifest Microsoft reviewed. A new MeiliOps release takes a while to reach winget, so it may install the previous version; MeiliOps then [offers the update itself](./updates).

On any platform, you can download the installer from the [latest release](https://github.com/SrilalS/MeiliOps/releases/latest).

| Platform | File | Notes |
|---|---|---|
| Windows 10 / 11 (x64) | `MeiliOps_<version>_x64-setup.exe` | Per-user install, no admin rights needed. Uses the WebView2 runtime that ships with Windows 11 (the installer fetches it on older systems). |
| macOS (Apple Silicon) | `MeiliOps_<version>_aarch64.dmg` | |
| macOS (Intel) | `MeiliOps_<version>_x64.dmg` | |
| Linux (x64) | `.deb`, `.rpm` or `.AppImage` | Needs WebKitGTK 4.1 (installed by the deb/rpm packages). |

::: warning Unsigned builds
Releases are not code-signed yet. Windows SmartScreen may say "Windows protected your PC": choose **More info → Run anyway**. On macOS, right-click the app and choose **Open** the first time. See [Troubleshooting](./troubleshooting).
:::

## Connect to a server

1. Click **New connection** on the welcome screen.
2. Enter a name, the server URL (for example `http://127.0.0.1:7700`) and an API key.
3. Click **Test connection**, then **Save & connect**.

![The welcome screen with saved connections](/screenshots/welcome.png)

Use the **master key** or an admin API key for full access. A [read-only or search-only key](./connections#limited-keys) works too: **Test connection** says which kind it is, and MeiliOps shows only what that key can use.

Don't have a server yet? MeiliOps can [download and run Meilisearch for you](./local-instances).

## Find your way around

![The overview of a connected server](/screenshots/overview.png)

| Area | What's there |
|---|---|
| **Title bar** | The connection switcher (all saved connections, **New connection**, **Local instances**, **Disconnect**), where you are, the theme menu, and the **⋮** menu (updates, **About MeiliOps**). A **Read only** or **Search only** badge appears here when the connection's key is [limited](./connections#limited-keys) |
| **Sidebar** | Server screens (Overview, Tasks, Batches, Metrics, Logs), search features, admin screens, and the list of indexes |
| **Index tabs** | Documents, Search, Schema, Settings and Index info for the selected index, plus [Map](./map) when its documents have locations |
| **Status bar** | The active server and version, plus **Activity**: the operations you started in this session and their progress |

Most write operations in Meilisearch are asynchronous tasks. MeiliOps tracks every task you start, shows its progress in **Activity**, and tells you when it succeeds or fails.
