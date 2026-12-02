# Hosted-only export

Writes a copy of MeiliOps that contains only hosted mode into another folder, for an organisation that keeps its own repository of what it deploys and has no use for the desktop app.

```bash
node tools/hosted-export/export.mjs <target-folder> --ref v0.6.1 --verify
```

| Option | |
|---|---|
| `--ref <ref>` | The commit or tag to export. Default `HEAD`. Uncommitted changes are never included |
| `--worktree` | Export the files as they are on disk instead, to try a change out. Includes new files not yet added to git |
| `--verify` | Afterwards, in the target: `npm ci`, typecheck, build, the bundle check and `coverage --strict` |

The target is usually a clone of the other repository. The export does not run git there: review the result, then commit and push it yourself, one commit per export.

## The rule that keeps two copies manageable

**This repository is the only place the code is written.** The export goes one way. A fix needed in the other copy is made here and exported again; a change made by hand in an exported path is overwritten by the next export.

The export owns these paths in the target and replaces them on every run: `app/`, `deploy/kubernetes/`, `docs/hosting.md`, `LICENSE`, `README.md`, `SOURCE.json`, `.gitignore`. Everything else there is left alone, so that is where organisation-specific files go: pipelines, other pages under `docs/`, other folders under `deploy/`, contributor rules. `SOURCE.json` records the version and commit an export came from.

## What it does

1. Copies `app/` (without `src-tauri/` and other desktop files), `deploy/kubernetes/` and `LICENSE`.
2. Makes the web modules the only ones: each `X.hosted.ts(x)` takes the name `X.ts(x)`, and the desktop implementation is not copied.
3. Removes every source file the app no longer reaches from `src/index.tsx` (the rest of the desktop screens).
4. Removes the `@tauri-apps/*` packages and the desktop scripts from `package.json`, and brings `package-lock.json` in line (locked versions are kept).
5. Writes a plain `vite.config.ts`, a README and a `.gitignore` from `templates/`, and the hosting guide as `docs/hosting.md`.
6. Fails if anything desktop is left: a Rust file, a `.hosted` file, a `@tauri-apps/` import, or a call into the desktop API.

## When the export fails after a change here

- **"expected exactly one ..."**: a comment the export rewrites (in `Containerfile` or an ignore file) was reworded. Update the `edit(...)` call in `export.mjs`.
- **Typecheck fails in the target**: a file that stays in the web app now imports something only the desktop has. Desktop-only calls belong in a module with a `.hosted` sibling (`lib/platform`, `state/instances`, `state/updater`), and the sibling must export a web version. `src/lib/hosted.parity.ts` checks the pairs match.
- **"names a desktop API package"**: a file outside those modules imports `@tauri-apps/*`. Move the call into `lib/platform.ts` and give `platform.hosted.ts` a web version.
