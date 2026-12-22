---
title: "Size and memory use of MeiliOps"
description: "Measured installer size and memory of the MeiliOps desktop app (Tauri, not Electron), and why the figures changed with WebView2 158."
---

# Performance

MeiliOps is built to stay small and light. These numbers were measured on Windows 11 x64 with MeiliOps 0.7.0 on WebView2 158, summing memory across the **whole process tree** (the app plus every WebView2 process), which is how Task Manager's per-app total works.

## Size

| | |
|---|---|
| Installer (Windows) | about **3.3 MB** |
| App executable | about 9.5 MB |
| Initial JavaScript | about 285 KB, 88 KB compressed (the code editor and the map load on first use) |

## Memory

| Scenario | Private memory |
|---|---|
| Idle | about **170 MB** |
| In use: 32,000-document grid scrolled end to end, JSON editor open | about 280 MB |
| A minute after leaving the grid | about 275 MB |

MeiliOps's own code accounts for about 25 MB of that when in use: a 13 MB JavaScript heap (under 2 MB at idle) and a 10 MB host process. The rest is the system WebView, which every Tauri app pays. Electron apps, by comparison, ship their own full copy of Chromium with every app instead of using the one built into the OS.

::: info These are higher than they were, and it is the WebView
On WebView2 153, in September 2026, the same three figures were about 145, 200 and 170 MB. MeiliOps didn't change: the 0.4.0 build that produced those numbers measures the same as 0.7.0 today. WebView2 158 turned on a new graphics backend (Skia Graphite) that holds more memory, about 35 MB at idle and 80 MB under use, and no longer gives it back when you leave a heavy screen.

MeiliOps could switch that backend off, and doing so restores the old figures. We leave it on: it is the runtime's default and its future, and it draws the [map](../guide/map) a little faster. If the extra memory is a defect, a WebView2 update is the right place for it to be fixed.
:::

How it stays low:

- WebView2 is launched with tuned flags: a single renderer process, the GPU in-process, and background services off.
- The documents grid is virtualized and keeps at most about 2,400 rows in memory, however far you scroll.
- The code editor and the map are loaded only when a screen needs them.

## While minimized

When the window is minimized, MeiliOps sets WebView2's memory target to *low*. The page's working set dropped from about 150 MB (just after the heavy scrolling above) to about 6 MB within 15 seconds, handing that RAM back to other apps until you restore the window. Private memory doesn't change: the pages are set aside, not freed.

The full measurements and method are in the repository under [`Research/08-performance-results.md`](https://github.com/SrilalS/MeiliOps/blob/main/Research/08-performance-results.md).
