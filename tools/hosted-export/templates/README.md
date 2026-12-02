# MeiliOps (hosted)

The admin console for self-hosted [Meilisearch](https://www.meilisearch.com), as a web app for a team: single sign-on (OpenID Connect, for example Microsoft Entra ID), admin and read-only roles, an audit log, and Meilisearch API keys that stay on the server and never reach the browser.

This repository holds the hosted version only. It contains no desktop application, no in-app updater and nothing that downloads or runs programs.

> [!IMPORTANT]
> **This copy is generated.** It is version {{version}} (commit `{{commit}}`) of [MeiliOps](https://github.com/SrilalS/MeiliOps), exported with that project's `tools/hosted-export`. The exact source is recorded in [`SOURCE.json`](SOURCE.json).
>
> `app/`, `deploy/kubernetes/`, `docs/hosting.md`, `LICENSE`, `README.md`, `SOURCE.json` and `.gitignore` are replaced by every export, so changes made to them here are lost. Make changes upstream and export again. Anything else in this repository (pipelines, other documents, environment-specific manifests) is yours and is never touched.

## What is here

| Path | What |
|---|---|
| [`app/src/`](app/src) | The web app (SolidJS, TypeScript) |
| [`app/server/`](app/server) | The server (Node.js, no dependencies): serves the web app, signs users in, forwards API calls to Meilisearch with the key added, writes the audit log |
| [`app/Containerfile`](app/Containerfile) | The image: built from scratch with Node.js and its libraries only, no shell and no package manager |
| [`app/scripts/`](app/scripts) | Checks: the sign-in and proxy tests with a test identity provider, the bundle check, API coverage |
| [`deploy/kubernetes/`](deploy/kubernetes) | A production manifest (restricted Pod Security, NetworkPolicy, one replica by design), an example Secret, and a local test setup |
| [`docs/hosting.md`](docs/hosting.md) | Configuration, Microsoft Entra ID setup, roles, sizing, security details, local testing |

## Build and check

Needs Node.js 22.

```bash
cd app
npm ci
npm run typecheck
npm run build:web                      # web app and server into dist-server/
node scripts/check-hosted-bundle.mjs   # fails if desktop-only code is in the bundle
npm run coverage -- --strict           # every stable Meilisearch operation has a screen
```

The sign-in and proxy tests (`scripts/test-hosted-auth.mjs`) need a running Meilisearch, the test identity provider (`scripts/mock-oidc.mjs`) and the built server. [`docs/hosting.md`](docs/hosting.md) has the commands, under "Try it locally".

## Image

```bash
cd app
podman build -t meiliops-web -f Containerfile .
```

The manifests in `deploy/kubernetes/` and the commands in `docs/hosting.md` name the public image (`ghcr.io/srilals/meiliops-web`). If you build your own, use your registry's name instead. The signature and SBOM described in the hosting guide belong to the public image; an image you build needs your own.

## Run

Configuration is by environment variables only: your Meilisearch URLs and keys, and your identity provider's details. Sign-in cannot be turned off. See [`docs/hosting.md`](docs/hosting.md).

## License

[MIT](LICENSE). MeiliOps is an independent project and is not affiliated with or endorsed by Meilisearch.
