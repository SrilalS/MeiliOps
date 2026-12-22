// Writes a hosted-only copy of MeiliOps into another folder (usually a clone of another
// repository): the web app, its server, the container build and the Kubernetes manifests,
// with every desktop part left out. See tools/hosted-export/README.md.
//
//   node tools/hosted-export/export.mjs <target-folder> [--ref <git ref>] [--worktree] [--verify]
//
//   --ref <ref>   export that commit or tag (default: HEAD). Uncommitted changes are not exported.
//   --worktree    export the files as they are on disk instead (for trying a change out)
//   --verify      afterwards install, typecheck, build, and run the bundle and coverage checks there
//
// The export owns a fixed set of paths in the target (OWNED below) and replaces them on every
// run. Everything else in the target (pipelines, environment overlays) is left alone.

import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const targetArg = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--ref");
if (!targetArg) fail("Usage: node tools/hosted-export/export.mjs <target-folder> [--ref <git ref>] [--worktree] [--verify]");
const target = resolve(targetArg);
const worktree = flag("--worktree");
const ref = option("--ref") ?? "HEAD";

/**
 * Paths in the target that this export writes, and removes first. Kept narrow on purpose: the
 * target keeps its own files beside them (other pages under docs/, other folders under deploy/).
 */
const OWNED = ["app", "deploy/kubernetes", "docs/hosting.md", "LICENSE", "README.md", "SOURCE.json", ".gitignore"];

/** What is copied from this repository... */
const INCLUDE = [/^app\//, /^deploy\/kubernetes\//, /^LICENSE$/, /^docs\/guide\/hosted\.md$/];
/** ...except the desktop app, its tooling, and files the export writes itself. */
const EXCLUDE = [
  /^app\/src-tauri\//, // the desktop shell (Rust)
  /^app\/\.vscode\//,
  /^app\/README\.md$/, // describes desktop development
  /^app\/meiliops\.key\.pub$/, // the desktop updater's signing key
  /^app\/scripts\/measure-memory\.ps1$/, // measures the desktop app
  /^app\/scripts\/gen-land\.mjs$/, // downloads map data to regenerate src/assets/land.json; its output is copied instead
  /^app\/src\/lib\/tauri\.hosted\.ts$/, // the build-time stand-in for the desktop API packages
  /^app\/src\/lib\/hosted\.parity\.ts$/, // compares the desktop and hosted modules
  /^app\/vite\.config\.ts$/, // replaced by templates/vite.config.ts
];
const TEXT = /\.(ts|tsx|js|mjs|json|css|html|md|ya?ml|svg|txt)$|(^|\/)(Containerfile|LICENSE|\.[a-z]+ignore)$/;

function fail(message) {
  console.error(message);
  process.exit(1);
}
function git(...a) {
  return execFileSync("git", a, { cwd: repo, maxBuffer: 256 * 1024 * 1024 });
}
function run(cmd, a, cwd) {
  const line = `${cmd} ${a.join(" ")}`;
  console.log(`\n> ${line}`);
  // Through the shell (npm is a script on Windows). The arguments are fixed strings from this file.
  execSync(line, { cwd, stdio: "inherit" });
}
function walk(dir, skip = () => false) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (skip(p)) return [];
    return statSync(p).isDirectory() ? walk(p, skip) : [p];
  });
}
const posix = (p) => p.split(sep).join("/");
const out = (...p) => join(target, ...p);
function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
/** Replace `find` in a file; it must be there exactly once, so an upstream rewording is noticed. */
function edit(path, find, replace) {
  const text = readFileSync(path, "utf8");
  if (text.split(find).length !== 2) fail(`export: expected exactly one "${find.slice(0, 60)}..." in ${relative(target, path)}. Update tools/hosted-export/export.mjs.`);
  writeFileSync(path, text.replace(find, replace));
}

// ---------- checks before touching anything ----------

if (!existsSync(target) || !statSync(target).isDirectory()) fail(`export: ${target} is not a folder. Create it (or clone the target repository) first.`);
if (!relative(repo, target).startsWith("..")) fail("export: the target must be outside this repository.");
let commit;
try {
  commit = execFileSync("git", ["rev-parse", "--verify", "--quiet", `${worktree ? "HEAD" : ref}^{commit}`], { cwd: repo, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
} catch {
  const tags = git("tag", "--list", "v*", "--sort=-v:refname").toString().split("\n").filter(Boolean).slice(0, 5);
  fail(`export: "${ref}" is not a commit or tag in this repository.${tags.length ? ` Latest tags: ${tags.join(", ")}.` : ""} Nothing was changed.`);
}
const dirty = git("status", "--porcelain").toString().trim() !== "";
if (dirty && !worktree) console.log("Note: this repository has uncommitted changes. They are NOT in the export (use --worktree to include them).");

// ---------- copy ----------

// The working tree includes files not added to git yet (but not ignored ones).
const files = git(...(worktree ? ["ls-files", "--cached", "--others", "--exclude-standard"] : ["ls-tree", "-r", "--name-only", ref]))
  .toString()
  .split("\n")
  .filter((f) => f && INCLUDE.some((r) => r.test(f)) && !EXCLUDE.some((r) => r.test(f)));
const read = (f) => {
  const data = worktree ? readFileSync(join(repo, f)) : git("show", `${ref}:${f}`);
  // One line-ending style, whatever this checkout uses.
  return TEXT.test(f) ? data.toString("utf8").replace(/\r\n/g, "\n") : data;
};

for (const p of OWNED) {
  if (p !== "app") rmSync(out(p), { recursive: true, force: true });
  // Keep an installed node_modules between runs; everything else in app/ is replaced.
  else if (existsSync(out("app"))) for (const f of readdirSync(out("app"))) if (f !== "node_modules") rmSync(out("app", f), { recursive: true, force: true });
}
for (const f of files) {
  if (f === "docs/guide/hosted.md") continue;
  write(out(f), read(f));
}

// ---------- the web modules become the only ones ----------

// A module with a `.hosted` sibling has a desktop and a web implementation. Here the web one
// takes the module's name and the desktop one is not copied at all.
const src = out("app", "src");
const promoted = [];
for (const f of walk(src)) {
  const m = f.match(/^(.*)\.hosted\.(tsx?)$/);
  if (!m) continue;
  const plain = `${m[1]}.${m[2]}`;
  rmSync(plain, { force: true });
  renameSync(f, plain);
  promoted.push(posix(relative(out("app"), plain)));
}

// Whatever the app no longer reaches from its entry point was desktop-only: remove it.
const reached = new Set();
const resolveImport = (from, spec) => {
  const base = resolve(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => existsSync(p) && statSync(p).isFile());
};
(function visit(file) {
  if (reached.has(file)) return;
  reached.add(file);
  if (!/\.tsx?$/.test(file)) return;
  for (const m of readFileSync(file, "utf8").matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["'](\.[^"']+)["']/g)) {
    const next = resolveImport(file, m[1]);
    if (next) visit(next);
  }
})(join(src, "index.tsx"));
const pruned = [];
for (const f of walk(src)) {
  if (!/\.(tsx?|json)$/.test(f) || f.endsWith(".d.ts") || reached.has(f)) continue;
  rmSync(f);
  pruned.push(posix(relative(out("app"), f)));
}

// ---------- build files ----------

const template = (name) => readFileSync(join(here, "templates", name), "utf8").replace(/\r\n/g, "\n");
const pkgPath = out("app", "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const desktopPackages = [];
for (const group of ["dependencies", "devDependencies"]) {
  for (const name of Object.keys(pkg[group] ?? {})) {
    if (!name.startsWith("@tauri-apps/")) continue;
    desktopPackages.push(name);
    delete pkg[group][name];
  }
}
pkg.scripts = {
  "build:web": pkg.scripts["build:web"],
  "start:web": pkg.scripts["start:web"],
  typecheck: pkg.scripts.typecheck,
  coverage: pkg.scripts.coverage,
  gen: pkg.scripts.gen,
};
for (const [name, script] of Object.entries(pkg.scripts)) if (!script) fail(`export: package.json has no "${name}" script any more. Update tools/hosted-export/export.mjs.`);
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
write(out("app", "vite.config.ts"), template("vite.config.ts"));

// Comments that point at this repository's own automation.
const containerfile = out("app", "Containerfile");
edit(containerfile, "# Published by .github/workflows/release.yml as ghcr.io/srilals/meiliops-web for amd64 and arm64.\n#\n", "");
edit(containerfile, "Dependabot\n# (.github/dependabot.yml) keeps the digests current; to do it by hand, take the digest from\n# `podman manifest inspect` or the registry page and replace it here.", "To update one, take\n# the digest from `podman manifest inspect` or the registry page and replace it here.");
edit(out("app", ".containerignore"), "src-tauri\n", "");
if (existsSync(out("app", ".dockerignore"))) edit(out("app", ".dockerignore"), "src-tauri\n", "");

// The lockfile must match the trimmed package.json, or `npm ci` (and the image build) fails.
// This keeps every version that is already locked and only drops the removed packages.
run("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], out("app"));

// ---------- docs and repository files ----------

const SITE = "https://srilals.github.io/MeiliOps";
const hosting = read("docs/guide/hosted.md")
  // The site's page title and description, which a plain Markdown viewer would show as text.
  .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n\s*/, "")
  // Links to other pages of the documentation site, which is not part of the export.
  .replace(/\]\(\.\/([^)#]+)(#[^)]*)?\)/g, (_m, page, hash = "") => `](${SITE}/guide/${page}${hash})`)
  .replace(/\]\(\.\.\/([^)#]+)(#[^)]*)?\)/g, (_m, page, hash = "") => `](${SITE}/${page}${hash})`)
  // Images live in the site's public folder, which is not exported either.
  .replace(/\]\(\/(screenshots\/[^)]+)\)/g, (_m, path) => `](${SITE}/${path})`);
write(out("docs", "hosting.md"), hosting);

const source = {
  project: "MeiliOps (hosted-only export)",
  upstream: "https://github.com/SrilalS/MeiliOps",
  version: pkg.version,
  commit,
  committed: git("show", "-s", "--format=%cI", commit).toString().trim(),
  ...(worktree && dirty ? { note: "Exported from a working tree with uncommitted changes." } : {}),
};
write(out("SOURCE.json"), `${JSON.stringify(source, null, 2)}\n`);
write(out("README.md"), template("README.md").replaceAll("{{version}}", pkg.version).replaceAll("{{commit}}", commit.slice(0, 7)));
write(out(".gitignore"), template("gitignore"));

// ---------- what must be true of the result ----------

const problems = [];
const mentions = [];
for (const f of walk(target, (p) => /[\\/](node_modules|\.git|dist-server|dist)$/.test(p))) {
  const rel = posix(relative(target, f));
  if (!OWNED.some((o) => rel === o || rel.startsWith(`${o}/`))) continue;
  if (/\.rs$|(^|\/)Cargo\.|\.hosted\.tsx?$|(^|\/)src-tauri\//.test(rel)) problems.push(`${rel}: a desktop file`);
  if (!TEXT.test(rel)) continue;
  const text = readFileSync(f, "utf8");
  if (text.includes("@tauri-apps/")) problems.push(`${rel}: names a desktop API package`);
  // The bundle check lists these as things to refuse; nothing else may name them.
  if (rel !== "app/scripts/check-hosted-bundle.mjs" && /__TAURI_INTERNALS__|plugin:(shell|updater|upload|store|process)\b/.test(text)) problems.push(`${rel}: calls a desktop API`);
  const count = (text.match(/tauri/gi) ?? []).length;
  if (count) mentions.push(`${rel} (${count})`);
}

console.log(`\nExported MeiliOps ${pkg.version} (${commit.slice(0, 7)}${worktree ? ", working tree" : ""}) to ${target}`);
console.log(`  ${files.length} files copied`);
console.log(`  web modules promoted: ${promoted.join(", ")}`);
console.log(`  desktop-only modules removed: ${pruned.join(", ") || "none"}`);
console.log(`  packages removed: ${desktopPackages.join(", ")}`);
if (mentions.length) console.log(`  the word "Tauri" remains in comments, attribute names or the bundle check: ${mentions.join(", ")}`);
if (problems.length) fail(`\nexport: the result still has desktop code:\n  ${problems.join("\n  ")}`);

if (flag("--verify")) {
  const app = out("app");
  run("npm", ["ci", "--no-audit", "--no-fund"], app);
  run("npm", ["run", "typecheck"], app);
  run("npm", ["run", "build:web"], app);
  run("node", ["scripts/check-hosted-bundle.mjs"], app);
  run("npm", ["run", "coverage", "--", "--strict"], app);
  console.log("\nVerified: installs, typechecks, builds, and passes the bundle and coverage checks.");
}
