# 08 — Performance Results (measured)

> Windows 11 x64 · Tauri 2 + SolidJS · WebView2 153 · MeiliOps 0.2.0 release build
> Method: `app/scripts/measure-memory.ps1`, private bytes summed over the **whole process tree** (host + every `msedgewebview2.exe`).

## 📦 Size

| Artifact | Size |
|---|---|
| Installer (NSIS, per-user) | **2.99 MB** |
| App exe | 9.0 MB |
| Initial JS (CodeMirror lazy-loaded) | ~140 KB |

## 🧠 Memory

| Scenario | Private bytes |
|---|---|
| Tauri default WebView2 flags, idle (v0.1) | 192 MB |
| Tuned flags (process consolidation + in-process GPU), idle (v0.1) | 130 MB |
| v0.2 idle (more plugins: shell, http, upload, os) | **138 MB** |
| v0.4.0 installed build, idle (+ updater, process plugins; `process.rs`), 2 runs of 20 samples | **144–148 MB** |
| v0.2 in use: connected, 32k-doc grid scrolled end to end, JSON editor open | ~198 MB |
| v0.2 after leaving the grid (+20 s) | ~167 MB |

## 🔍 Where the memory goes (in use)

| Process | MB | Note |
|---|---|---|
| WebView2 browser (with in-process GPU) | ~75 | Flat between idle and in use |
| WebView2 renderer | 33 → 64 | Grows with layout, raster and fonts |
| Utility (storage) | ~12 | |
| Crashpad | ~7 | |
| **meiliops.exe (host)** | **~11** | |
| **App JS heap** | **10** | 657 DOM nodes at 32k docs scrolled |

**Conclusion:** our code accounts for about 20 MB. Everything else is the WebView2 floor. The original 100 MB idle target is not reachable with a web renderer.

## 💤 While minimized (applied in 0.3)

`MemoryUsageTargetLevel = Low` is set while the window is minimized (`src-tauri/src/memory.rs`, policy in `lib/platform.ts`). It pages out rather than frees, so **private bytes stay flat** and the win shows up as physical RAM (working set), which is what Task Manager's "Memory" column tracks.

| Scenario | Renderer working set | Tree working set | Tree private bytes |
|---|---|---|---|
| Visible, normal | ~72 MB | ~334 MB | ~136 MB |
| Visible, target forced to Low (isolates our call) | **~7 MB** | ~269 MB | ~136 MB |
| Minimized 15 s (our call + Chromium's own backgrounding) | ~19 MB | ~290 MB | ~138 MB |
| Restored 5 s | ~24 MB | ~295 MB | ~138 MB |

The browser process (~180 MB working set) is not affected by the target level.

## 🛠️ Remaining levers (not yet applied)

1. `--disable-gpu`: about −12 MB, at the cost of software-rendered scrolling
2. Drop crashpad (`--disable-breakpad`): about −7 MB, but we lose crash dumps

## 🔁 Re-measured on 0.7.0 (2026-12-02): memory had grown, and why

> Windows 11 x64 · WebView2 158.0.4370.45 · MeiliOps 0.7.0 · same script, 20 samples per reading.
> Idle was taken on the installed 0.7.0 and on a release build; the in-use scenario needs the app driven, so it used a release build with a debug port and a separate app identity. Its idle matched the installed app's, so the debug port is not what moved the numbers.

| Scenario | Private bytes | Was |
|---|---|---|
| Installed 0.7.0, idle, 2 runs | **171, 177 MB** | 144 to 148 MB (0.4.0) |
| Release build, idle, 3 runs | 170, 174, 182 MB | |
| In use: 31,944-document grid scrolled end to end, JSON editor open, 2 runs | **280, 283 MB** | ~198 MB (0.2) |
| 20 s after leaving the grid | 282 MB | ~167 MB (0.2) |
| 60 s after leaving the grid | 277 MB | |

| Process | Idle | In use | Was (in use) |
|---|---|---|---|
| WebView2 browser (with in-process GPU) | 101 MB | 155 to 158 MB | ~75 MB, flat |
| WebView2 renderer | 34 MB | 93 to 95 MB | 33 → 64 MB |
| Utility (storage) | 12 MB | 11 MB | ~12 MB |
| Crashpad | 8 MB | 7 MB | ~7 MB |
| **meiliops.exe (host)** | **10 MB** | **10 to 11 MB** | ~11 MB |
| **App JS heap** | **1.5 MB** | **13 MB** (721 DOM nodes) | 10 MB (657 nodes) |

**What changed:** our own share has barely moved (host the same, heap 13 MB against 10). The growth is in WebView2's processes: the browser process is about 25 MB larger at idle, no longer flat under use (it grows by about 55 MB while scrolling), and neither it nor the renderer gives the memory back after leaving the grid.

### Cause: the runtime, not the app

The published 0.4.0 installer's executable, the same file that measured 144 to 148 MB in September, was run again on WebView2 158, and 0.4.0 was rebuilt from its tag with a debug port for the in-use scenario:

| Today, WebView2 158 | 0.4.0 | 0.7.0 |
|---|---|---|
| Idle (published binaries, alternating, 2 runs each) | 168, 172 MB | 171, 172 MB |
| In use | 290 MB | 280 to 283 MB |
| 60 s after leaving the grid | 284 MB | 277 MB |
| Browser process, in use | 157 MB | 155 to 158 MB |
| JS heap, in use | 12.7 MB | 13.0 MB |

The two versions are indistinguishable, and their browser flags are identical. Nothing in the app caused the growth.

### What in the runtime: Skia Graphite

A build with no `additionalBrowserArgs` takes its flags from `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`, so flag sets can be compared without rebuilding. Same scenario, MeiliOps 0.7.0 code:

| Flags | Idle | In use | 60 s after | Browser process (idle → in use) |
|---|---|---|---|---|
| Shipped in 0.7.0 | 174 | 282 | 278 | 111 → 156 |
| **Shipped + `SkiaGraphite` disabled** | **139** | **199** | **193** | 71 → 73 |
| Shipped + `--disable-gpu` | 110 | 174 | 166 | 46 → 46 |
| Shipped + `--disable-gpu-compositing` | 142 | 202 | 190 | 77 → 77 |
| Shipped + `--enable-low-end-device-mode` | 173 | 270 | 264 | 110 → 165 |
| Shipped + `--disable-accelerated-2d-canvas` | 170 | 372 | 276 | 106 → 190 |
| Shipped + `--disable-gpu-rasterization` | 167 | 308 | 299 | 103 → 181 (the app then crashed) |
| Shipped without `--in-process-gpu` (6 processes) | 182 | 344 | 303 | 38, plus a 130 → 177 MB GPU process |
| Tauri's defaults only (7 processes) | 195 | 305 | 295 | 37, plus a 78 → 126 MB GPU process |

Disabling the `SkiaGraphite` feature gives back the September profile, down to the browser process sitting flat at about 72 MB. That points at the newer WebView2 turning on Skia's Graphite backend, whose memory lives in the GPU's process (ours is the browser process, because of `--in-process-gpu`).

Smoothness, measured as frame times over 6 s each (grid: 60 px a frame through the 31,944 rows; map: continuous wheel zoom on the 4,000-point index), two rounds:

| Flags | Grid | Map | CPU for the whole run |
|---|---|---|---|
| Shipped in 0.7.0 | 60 fps, p95 16.8 ms | 60 fps, p95 16.8 ms | 6.7, 8.2 s |
| `SkiaGraphite` disabled | 60 fps, p95 16.8 ms | 55 to 57 fps, p95 21 to 24 ms | 8.7, 8.9 s |
| `--disable-gpu` | 60 fps, p95 16.8 ms | 55 to 57 fps, p95 22 to 24 ms | 8.6, 9.2 s |
| `--disable-gpu-compositing` | 60 fps, p95 16.8 ms | 54 to 57 fps, p95 22 to 24 ms | 8.9, 9.6 s |

### Decision: leave Graphite on

A build with `SkiaGraphite` added to `--disable-features` in `tauri.conf.json` was verified (two runs): 138 MB idle, 199 and 203 MB in use, 183 and 191 MB 60 s after leaving. The cost was a few frames a second on continuous map zooming; grid scrolling was unchanged.

**It was not applied** (owner's decision, 2026-12-02). Graphite is the runtime's default and where it is heading, and if its extra memory is a defect, a WebView2 update is where that should be fixed. Pinning the older backend would also stop working, silently, the day the runtime removes it. So 0.7.0's flags stay as they are and the published figures are the higher ones.

The switch is known to work today if this is ever revisited. `--disable-gpu` saves about 30 MB more again and measured as smooth here, but software rendering scales with pixel count, and this was one 1920 x 1200 display.

Worth re-measuring after a WebView2 major update: if the browser process is back near 75 MB at idle, the runtime has dealt with it.

Limits of this: one machine, one display. The in-use scenario was scripted (the grid scrolled end to end in 30 s), which may differ from how the September figure was produced, so compare variants measured the same day rather than against the old ~198 MB.

**While minimized:** renderer working set 154 MB (straight after the scrolling) → 6 MB after 15 s minimized. Private bytes flat at 285 MB, as before.

**Size:** installer 3.3 MB, exe 9.5 MB, initial JS 285 KB (88 KB gzipped) plus 30 KB CSS. The editor and the map are separate chunks.
