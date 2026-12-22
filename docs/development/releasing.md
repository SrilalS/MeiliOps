---
title: "Releasing MeiliOps"
description: "The release steps for MeiliOps: version bump, tag, signed desktop builds, the signed container image, and the winget submission."
---

# Releasing

Releases are built and published by GitHub Actions when a version tag is pushed.

## Steps

1. Bump the version in all three places (the release fails if they don't match the tag):
   - `app/package.json`
   - `app/src-tauri/Cargo.toml`
   - `app/src-tauri/tauri.conf.json`
   `npm version <version> --no-git-tag-version` in `app/` does the first and its lockfile; `cargo check` in `app/src-tauri` updates `Cargo.lock`.
2. Update the hosted image version where it is written out: the `podman pull` lines in `README.md` and `docs/guide/hosted.md`, the `image:` in `deploy/kubernetes/meiliops.yaml`, and the three `image:` lines in `deploy/compose/compose.yaml`.
3. Commit and push.
4. Tag and push the tag:

```bash
git tag -a v0.4.0 -m "MeiliOps v0.4.0"
```

```bash
git push origin v0.4.0
```

## After it publishes

1. **Release notes.** The draft starts with notes generated from the commits. Replace them with notes written for users: `gh release edit v<version> --notes-file <file>`. Do this after the release is published; editing a draft's notes through the API can detach it from its tag.
2. **Check the image.** Run the `cosign verify` command from the [hosting guide](../guide/hosted#verify-the-image) for the new version.
3. **winget.** Each release needs its own submission to [microsoft/winget-pkgs](https://github.com/microsoft/winget-pkgs), from a fork of it. The fork falls far behind within days and the submission fails until it is level, so sync it first:

```bash
gh repo sync <your-account>/winget-pkgs --branch master
```

```bash
wingetcreate update SrilalS.MeiliOps --version <version> --urls https://github.com/SrilalS/MeiliOps/releases/download/v<version>/MeiliOps_<version>_x64-setup.exe --submit
```

   `wingetcreate` writes a `manifests/` folder where you run it; delete it afterwards. Microsoft validates the submission automatically and a moderator then merges it. Until then winget serves the previous version, which updates itself.

## What the workflow does

`.github/workflows/release.yml`:

1. **Checks**: the tag matches all three versions, typecheck, `coverage --strict`.
2. **Draft release** with notes generated from the commits since the previous tag.
3. **Builds** in parallel and uploads to the draft:

| Runner | Output |
|---|---|
| Windows | NSIS installer (`.exe`) |
| macOS (Apple Silicon and Intel) | `.dmg` for each |
| Ubuntu 22.04 | `.deb`, `.rpm`, `.AppImage` |

4. **Container image**: once every desktop build succeeded, builds `app/Containerfile` for amd64 and arm64 and pushes `ghcr.io/srilals/meiliops-web:<version>` (and `:latest`, except for pre-releases) to GitHub Container Registry with the workflow's own token. The image gets an SBOM and build provenance from BuildKit, and is signed with cosign using the workflow's own identity (no key or secret to manage). The job verifies the signature it just made and attaches the SBOMs to the draft as `meiliops-web_<version>_<arch>.spdx.json`.
5. **Updater feed**: writes `latest.json` from the signed files (`.github/scripts/updater-manifest.mjs`) and fails if any platform is missing.
6. **Publish**: only when every build and the image succeeded, so a release never goes out missing a platform.

Tags with a suffix (`v0.4.0-beta.1`) are published as pre-releases. Re-running a failed workflow reuses the existing draft and pushes the image again under the same tags. A manual run for an existing tag is signed as `release.yml@refs/heads/main` rather than `@refs/tags/v<version>`, so the verify command in the hosting guide won't match it: prefer a new tag.

The first image push creates the `meiliops-web` package on GitHub. Check once, under the repository's **Packages**, that its visibility is **Public**, so clusters can pull it without credentials.

## Update signing key

The in-app updater only installs files signed with the MeiliOps key. The builds sign them with two repository secrets:

| Secret | Value |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | Contents of the private key file |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Its password |

The public half is `plugins.updater.pubkey` in `tauri.conf.json` (also `app/meiliops.key.pub`).

::: danger Back up the private key
If the key is lost, installed copies can never update again: they only trust the public key they were built with. Keep the key file and its password in a password manager, not only on one machine. Never commit it (`*.key` is gitignored).
:::

To test a release build's update locally, build with the key in the environment: `TAURI_SIGNING_PRIVATE_KEY` (file contents or path) and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Without them, `tauri build` makes the installer and then fails at the signing step, because `createUpdaterArtifacts` is on. For everyday local builds use `npm run build:unsigned`, which turns the updater files off.

## Other workflows

- `ci.yml`: on every push and pull request, typecheck and `coverage --strict`, then the hosted checks: the web build, the bundle check, and the sign-in and proxy tests against a test identity provider and a Meilisearch container. No desktop builds.
- `rust-cache.yml`: compiles the app on `main` (without making installers) when Rust dependencies change and once a week, so release builds restore compiled dependencies instead of starting cold. GitHub only lets tag builds reuse caches from the default branch, which is why this can't happen in the release itself.
- `docs.yml`: builds this documentation site and deploys it to GitHub Pages when `docs/` changes on `main`.
