import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";
// @ts-expect-error type error without @types/node package
import process from "node:process";
// @ts-expect-error type error without @types/node package
import { existsSync, readFileSync } from "node:fs";
// @ts-expect-error type error without @types/node package
import { fileURLToPath } from "node:url";
const host = process.env.TAURI_DEV_HOST;

/**
 * Hosted mode leaves desktop-only code out of the web bundle, rather than shipping it and never
 * running it:
 * - a module `X.ts(x)` with a sibling `X.hosted.ts(x)` is replaced by that sibling
 *   (keychain bridge, local instances, updater, connection form);
 * - every `@tauri-apps/*` import resolves to an empty module.
 * The build fails if a hosted sibling lacks an export the app imports, and
 * `src/lib/hosted.parity.ts` fails the typecheck if a pair's types drift.
 * `scripts/check-hosted-bundle.mjs` checks the result, and `tools/hosted-export` relies on the
 * same pairs to write a copy of the project with no desktop code in it at all.
 */
function hostedOnly(): Plugin {
  const tauriStub = fileURLToPath(new URL("./src/lib/tauri.hosted.ts", import.meta.url));
  return {
    name: "meiliops-hosted-only",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (source.startsWith("@tauri-apps/")) return tauriStub;
      if (!importer || !source.startsWith(".")) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || resolved.external) return null;
      const [file, query = ""] = resolved.id.split("?");
      const swapped = file.replace(/\.(tsx?)$/, ".hosted.$1");
      return swapped !== file && !file.includes(".hosted.") && existsSync(swapped) ? swapped + (query ? `?${query}` : "") : null;
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [...(mode === "hosted" ? [hostedOnly()] : []), solid()],

  // Shown in the About dialog. The desktop and hosted builds both take it from package.json.
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version) },

  // Hosted mode (`npm run build:web`): served by app/server, which reads its web build from
  // dist-server/public. Relative asset URLs keep it working under a sub-path the ingress strips.
  ...(mode === "hosted" ? { base: "./", build: { outDir: "dist-server/public", emptyOutDir: true } } : {}),

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
