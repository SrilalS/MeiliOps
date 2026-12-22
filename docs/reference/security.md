---
title: "Security of the MeiliOps desktop app"
description: "Where MeiliOps stores API keys, every host it contacts, what it sends when it connects, how updates are verified, and what it does not collect."
---

# Security

This page is about the **desktop app**. In hosted mode the keys live on the MeiliOps server and never reach the browser, people sign in with your identity provider, and the server enforces their role: see [Web hosting, Security details](../guide/hosted#security-details).

## Secrets

| What | Where it's stored |
|---|---|
| Connection API keys | OS credential store: Windows Credential Manager, macOS Keychain, or the Secret Service on Linux. Service name `io.meiliops.app`. |
| Local instance master keys | Same credential store |
| Connection names, URLs, colors, theme | The app's settings file (`meiliops.json` in the app's config folder). No secrets. |

Keys are read from the credential store only when needed (connecting, editing a connection, starting an instance), and are sent only to the server they belong to, in the `Authorization` header.

Tenant tokens are signed locally with the key you choose; nothing is sent to the server to create them.

## Network access

MeiliOps connects only to the hosts below. There is **no telemetry**: no analytics, crash reports, usage tracking or accounts.

| Host | When | Can you turn it off? |
|---|---|---|
| The Meilisearch servers you add | Whenever you use them. Keys go only to the server they belong to | No: it is what the app is for |
| `127.0.0.1` | Checking whether a port is free, and talking to your [local instances](../guide/local-instances) | No |
| `api.github.com` | Opening **Local instances**, to list Meilisearch releases | Don't open that screen |
| GitHub release downloads | Installing a Meilisearch version (SHA-256 checked, see below) | Only on request |
| `github.com/SrilalS/MeiliOps/releases/latest/download/latest.json` | The [update check](../guide/updates): at most once a day, a few seconds after launch, and when you choose **Check for updates** | Yes: ⋮ → **Check automatically** |
| MeiliOps' GitHub release download | Only when you click **Update and restart**. The installer is verified against the release signing key | Only on request |
| Docker Hub (`docker.io`), through your own Docker or Podman | Pulling a Meilisearch image for a container instance | Only on request |

The app sends no identifiers of its own in these requests.

Two things that might look like exceptions and aren't:

- **The [map](../guide/map)** loads nothing from a map service. It is drawn by the app over an outline that ships inside it.
- **Links** in the About dialog (documentation, source, release notes, issues) open in your default browser, not in the app. The app itself doesn't fetch them.

### What MeiliOps sends when it connects

Meilisearch has no way to ask what a key may do, so on connecting MeiliOps tries a few requests that change nothing: it reads the version, the key list and the index list, runs an empty search, and asks to create an index with no name, which Meilisearch refuses either way. Master and admin keys stop after the second. The create request shows up in the server's log as one `400` or `403` per connection. See [Limited keys](../guide/connections#limited-keys).

## Local instance binaries

The Meilisearch binary is downloaded from the official GitHub release and its **SHA-256** is checked against the digest GitHub publishes for that release file. A mismatch aborts the install, and so does a release with no published digest. The digest and the download both come from GitHub over HTTPS (Meilisearch doesn't sign its binaries), so this guards against a corrupted or swapped download, not against a compromised release. File operations for instances are restricted to the app's own data folder, following symlinks.

## Desktop app hardening

Docker and Podman are started by native code that accepts only the commands MeiliOps itself issues: the official Meilisearch image, `meiliops-*` containers and volumes, a port on `127.0.0.1`, and no host folders.

The window runs under a Content Security Policy: scripts load only from the app itself, never inline or from a server. Links supplied by a server open only if they are `http(s)`. The app can ask the system to open a web page in your browser, but only pages of this project on GitHub and its documentation site; anything else is refused by the native side, whatever the page asks for. The connection form warns before a key is sent over plain `http` to another machine.

## Reporting a vulnerability

Please report security issues privately through [GitHub security advisories](https://github.com/SrilalS/MeiliOps/security/advisories/new) rather than a public issue.
