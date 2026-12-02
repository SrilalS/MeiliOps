---
layout: home

hero:
  name: MeiliOps
  text: The admin console for self-hosted Meilisearch (beta)
  tagline: "For a team: single sign-on, admin and read-only roles, an audit log, and API keys that never reach the browser. For yourself: a small desktop app with your keys in the OS keychain."
  image:
    src: /logo.svg
    alt: MeiliOps
  actions:
    - theme: brand
      text: Host it for a team
      link: /guide/hosted
    - theme: brand
      text: Download the desktop app
      link: https://github.com/SrilalS/MeiliOps/releases/latest
    - theme: alt
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: GitHub
      link: https://github.com/SrilalS/MeiliOps

features:
  - icon: 🔐
    title: Keys never sit in a browser
    details: Hosted, they stay in the server's environment and it adds them to each request. On the desktop they go to Windows Credential Manager, macOS Keychain or the Secret Service. No CORS to open on your Meilisearch.
  - icon: 👥
    title: Built for a team
    details: Sign in with your identity provider (OpenID Connect, tested with Microsoft Entra ID). Groups make people an admin or read-only, enforced on the server, and every change is logged with who made it.
  - icon: 🧭
    title: The whole stable API, checked
    details: Every stable Meilisearch operation has a screen (144 of 147 in v1.59; the other 3 are Enterprise-only and reachable from the API console). CI fails the build when a new one doesn't.
  - icon: 📄
    title: Documents at scale
    details: A virtualized grid that scrolls tens of thousands of documents smoothly, with filter, sort, a JSON editor and CSV / NDJSON / JSON import.
  - icon: 🧬
    title: Schema insight
    details: Field types, fill rates, value ranges and top values from a sample, exact facet counts from the whole index, and one-click "make filterable".
  - icon: 🖥️
    title: Local instances on the desktop
    details: Run any supported Meilisearch version (1.18 and newer) natively (SHA-256 verified binaries, side by side) or in Docker / Podman, each instance with its own port, key and launch flags.
  - icon: 🪶
    title: Small either way
    details: Hosted, a 76 MB image with no shell that runs in 64 MB of RAM. On the desktop, a 3 MB installer built on Tauri 2 and SolidJS.
  - icon: 🕵️
    title: No telemetry
    details: MeiliOps talks to your Meilisearch servers and, on the desktop, GitHub for updates and Meilisearch downloads. Nothing else, and the docs list every host.
---

<div class="vp-doc" style="max-width: 1152px; margin: 48px auto 0; padding: 0 24px;">

![MeiliOps showing the documents grid with a JSON editor](/screenshots/documents.png)

</div>
