import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
// @ts-expect-error type error without @types/node package
import { readFileSync } from "node:fs";

// The web app is always built in hosted mode (`npm run build:web`): it is served by the server
// in server/, which reads the build from dist-server/public. Relative asset URLs keep it
// working under a sub-path that a gateway forwards as-is.
export default defineConfig({
  plugins: [solid()],
  base: "./",
  build: { outDir: "dist-server/public", emptyOutDir: true },

  // Shown in the About dialog.
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version) },
  clearScreen: false,
});
