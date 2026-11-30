# 02 — Existing Tools Landscape

> **TL;DR (updated 2026-11-30, at MeiliOps v0.6.0):** MeiliOps is no longer the only desktop client, and the best web UI now covers most of the API. What nobody else has is a **team-ready hosted mode**: server-side key custody, SSO, roles and an audit log. Meilisearch itself keeps those for Cloud and Enterprise customers. That is the gap, not "native desktop".

First written 2026-09-28. The original conclusion ("every tool is a web app, no desktop client exists, none covers the full API") was true then and is not now. Numbers below were read from GitHub, Docker Hub and meilisearch.com on 2026-11-30. The competing tools were not installed or run: feature lists come from their READMEs and source trees.

---

## 🔎 What exists today

| Tool | Type | Stack | Stars | Last activity | Covers | Weak spot |
|---|---|---|---|---|---|---|
| 🥇 **meilisearch-ui** (eyeix, formerly riccox) | Web SPA, Docker | React | 787 | Release 2026-09-02, quiet since | Indexes, documents, upload, settings, keys, tasks | Keys live in the browser. Needs CORS opened on the server. Its README warns that single-instance mode puts the key in the client bundle |
| 🥈 **meiliweb** (bpolaszek) | Web SPA, hosted demo | Nuxt 4 / Vue | 71 | 2026-11, active | Broadest of the web UIs: all settings, documents, keys and tenant tokens, tasks, dumps, snapshots, export, webhooks, search rules, chat, experimental features, `/network` | No backend, so no sign-in, roles or audit. Needs CORS |
| 🪟 **meilisearch-desktop** (ItBayMax) | Desktop | Tauri 2 + React | 23 | Pushed 2026-09, last release 2026-03 | Indexes, documents (JSON/CSV/NDJSON), settings incl. embedders, tasks, keys, search preview. English and Chinese, system tray | Shallow. About 46 Windows downloads of its latest release |
| 🌐 **meilisearch-admin** (ItBayMax) | Web + server | Flask + Vue | 14 | 2026-09 | Same basics as its desktop sibling | Small |
| 💤 **meiliadmin** (kaermorchen) | Web | Ember | 110 | 2026-04 | Basics, dumps, a map view for geo data | Stale |
| 💤 **MeiliAdmin** (90pixel) | Web | Vue | 30 | 2023 | Basics | No auth, abandoned. Name collision with this project's working title |
| 🗄️ **meilisearch-tui** (sanders41) | Terminal | Python | 20 | Archived 2025 | Basics | Archived |
| 🌐 **meilisearch-manager** (connorabbas) | Web | Laravel / Vue | 2 | 2026-10 | Partial | Tiny |

Usage signal: meilisearch-ui has about 155,000 Docker pulls across its two image names (`riccoxie` 125k, `eyeix` 30k). MeiliOps has 1 star and 16 to 27 downloads per release.

### Official tools

| Tool | What it is | Notes |
|---|---|---|
| 🏠 **mini-dashboard** (bundled at `:7700`) | Search preview | 286 stars. Dependency bumps only; not on the roadmap. Not an admin tool |
| ☁️ **Meilisearch Cloud** dashboard | SaaS console, from $20/month | Analytics, monitoring and alerting, search and chat preview. Cloud projects only. Two team roles (owner, member). SSO is Enterprise-only |
| 🏢 **Enterprise Edition** (self-hosted, BUSL) | Engine licence | The only engine feature exclusive to it is sharding. Ships no admin UI |
| 🤖 **meilisearch-mcp** | MCP server | 198 stars. Lets an LLM assistant do admin tasks. An indirect competitor for casual use |

Sources: [meilisearch-ui](https://github.com/eyeix/meilisearch-ui), [meiliweb](https://github.com/bpolaszek/meiliweb), [meilisearch-desktop](https://github.com/ItBayMax/meilisearch-desktop), [meilisearch-admin](https://github.com/ItBayMax/meilisearch-admin), [meiliadmin](https://github.com/kaermorchen/meiliadmin), [90pixel/MeiliAdmin](https://github.com/90pixel/MeiliAdmin), [mini-dashboard](https://github.com/meilisearch/mini-dashboard), [meilisearch-mcp](https://github.com/meilisearch/meilisearch-mcp), [pricing](https://www.meilisearch.com/pricing), [Enterprise Edition](https://www.meilisearch.com/docs/resources/self_hosting/enterprise_edition), [team roles](https://www.meilisearch.com/docs/capabilities/platform/teams/how_to/manage_team_roles)

---

## 🧭 Where the vendor is heading

From the [Meilisearch roadmap](https://www.meilisearch.com/roadmap) and its [self-hosted vs Cloud page](https://www.meilisearch.com/oss-to-cloud):

| Item | Status | Matters because |
|---|---|---|
| Admin dashboard for self-hosted | Not on the roadmap | The gap stays open |
| Meilisearch CLI | In progress, Q4 2026 | An official management tool for self-hosted users |
| Meilisearch Cloud API | In progress, Q4 2026 | Cloud projects only |
| Role-based access control | "Later", no date | MeiliOps already has admin and read-only roles |
| Audit logs | "Later", no date | MeiliOps already logs every change with the user |
| SSO (SAML / OIDC) | Done, Enterprise only | Listed as "not included" for self-hosted. MeiliOps hosted mode has OIDC |

Their pitch for moving to Cloud lists what self-hosted lacks: search preview, analytics, monitoring and alerting, SSO, automatic backups, upgrades. MeiliOps covers the first, parts of the third, and the fourth. **It fills a gap the vendor sells.** That is an opening and a risk: they may feature it, ignore it, or build their own.

---

## ⚖️ Where MeiliOps stands

| | MeiliOps | Best competitor |
|---|---|---|
| Stable API coverage | Every stable community-edition operation, enforced in CI (147 operations at Meilisearch 1.58) | meiliweb: broad, by hand, includes `/network` |
| Works with old servers | Version-gated back to 1.18 | Not stated by any |
| Where keys live | OS keychain (desktop) or the server's environment (hosted). Never in the browser | Browser storage, everywhere else |
| Sign-in, roles, audit | OIDC, admin and read-only, audit log (hosted) | None |
| Local instances | Side-by-side versions, native or Docker/Podman | None |
| Try it in one minute | No: unsigned installer, or Kubernetes plus an identity provider | meiliweb and meilisearch-ui: open a URL |
| Languages | English | Three competitors ship Chinese |
| Maintainers | 1 | 1 each |
| Users | Near zero | meilisearch-ui: hundreds of stars, 155k pulls |

### Honest read

1. **"Native desktop, no Electron" is not a selling point.** meilisearch-desktop makes the same pitch with the same stack and has 23 stars. People choose on zero install, trust and features.
2. **Hosted mode is the moat.** The web UIs are browser-only apps and cannot add server-side key custody, SSO or audit without a rewrite.
3. **The market is small.** Meilisearch has about 60,000 stars and its most popular admin UI has 787 (1.3%). Winning outright means a few thousand users. This is a credibility and enterprise-adoption play.
4. **"100% coverage" needs a qualifier.** It is 100% of the stable, community-edition API. `/network` (Enterprise) is console-only here and has a screen in meiliweb.
5. **Credibility gaps:** one maintainer; pre-1.0; hosted mode shipped a sign-in bypass in 0.5.0 and 0.5.1 (fixed in 0.6.0); only two roles; single replica; unsigned binaries.

---

## 🏆 Reference apps we are emulating

| App | Stack | Lesson for us |
|---|---|---|
| 🍃 **MongoDB Compass** | Electron | Excellent UX (schema analysis, visual query builder, explain plans), but **heavy**: 300–600 MB RAM is common. That's our anti-goal |
| 🐘 **pgAdmin 4** | Python server + web UI (desktop = embedded browser) | Complete but sluggish. "Desktop" is really a local web server |
| 🦫 **DBeaver** | Java/Eclipse SWT | Proof that a generic data grid plus editors scales. JVM memory cost |
| ⚡ **TablePlus** | Native (Swift/AppKit, C++ on Windows) | **Our north star:** native, instant start, low memory, polished |
| 🔵 **Zed** | Rust + GPUI | Proof that a GPU-rendered Rust UI can be very fast |

---

## 🧩 Feature ideas worth stealing

From competitors (new on 2026-11-30):

1. 🔎 **Multi-index search view:** the most-discussed open request on meilisearch-ui ([#51](https://github.com/eyeix/meilisearch-ui/issues/51))
2. 🔑 **Connecting with a read-only key:** their second most-discussed request ([#227](https://github.com/eyeix/meilisearch-ui/issues/227)). Check how the desktop app behaves with a search-only key
3. 🗺️ **Map view for geo data** (meiliadmin)
4. 🌏 **Chinese translation:** three competitors have it, and that audience is clearly active
5. 🌐 **A try-it-now path:** an online or one-command demo, like meiliweb's hosted page

From the reference apps (original list):

1. 🧪 **Explain-like view:** render `_rankingScoreDetails` and `showPerformanceDetails` as a visual breakdown (Compass "explain plan" equivalent)
2. 📊 **Schema/field analysis:** sample documents plus `/fields` to show field types, fill rate and facet distribution (Compass "Schema" tab)
3. 🧱 **Visual filter builder** ⇄ raw filter-expression editor, round-trippable
4. 🔁 **Settings diff before apply,** plus a warning when a change triggers a full reindex
5. 📜 **Query history and saved queries** per connection
6. 🪟 **Side-by-side instance compare:** diff settings between two indexes or instances (e.g. staging vs prod)
