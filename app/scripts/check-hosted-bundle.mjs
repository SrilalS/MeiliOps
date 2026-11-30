// Fails if desktop-only code is in the hosted web bundle (dist-server/public). Hosted mode
// must not ship the updater, the local instance manager, the keychain bridge, Tauri plugins,
// or anything that downloads or runs programs. Run after `npm run build:web`.
//   node scripts/check-hosted-bundle.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../dist-server/public", import.meta.url));

/** Marker -> what its presence would mean. */
const FORBIDDEN = {
  __TAURI_INTERNALS__: "Tauri IPC bridge",
  "plugin:updater": "the in-app updater",
  "plugin:shell": "the Tauri shell plugin (runs programs)",
  "plugin:upload": "the Tauri download plugin",
  "plugin:http": "the Tauri HTTP plugin",
  "plugin:store": "the Tauri store plugin",
  "plugin:os": "the Tauri OS plugin",
  "plugin:process": "the Tauri process plugin",
  "plugin:window": "the Tauri window API",
  "plugin:event": "the Tauri event API",
  "latest.json": "the in-app updater's feed",
  "releases/latest/download": "the in-app updater's feed",
  "api.github.com": "the Meilisearch release download",
  "getmeili/meilisearch": "the container instance manager",
  engine_spawn: "the container runner",
  engine_output: "the container runner",
  meili_spawn: "the native instance runner",
  secret_get: "the OS keychain bridge",
  secret_set: "the OS keychain bridge",
  "dev-insecure-secret": "the development key store (keys in localStorage)",
  app_sha256: "the binary installer",
  webview_memory_low: "the desktop memory hook",
  "meilisearch.exe": "the native instance manager",
};

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|mjs|html|css|json)$/.test(name)) files.push(p);
  }
})(root);

let bad = 0;
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const [marker, meaning] of Object.entries(FORBIDDEN)) {
    if (text.includes(marker)) {
      bad++;
      console.log(`FAIL  ${file.slice(root.length + 1)} contains "${marker}" (${meaning})`);
    }
  }
}
console.log(bad ? `\n${bad} desktop-only marker(s) found in the hosted bundle` : `OK  ${files.length} files, no desktop-only code in the hosted bundle`);
process.exit(bad ? 1 : 0);
