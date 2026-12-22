---
title: Give a team access to Meilisearch without sharing the master key
description: Two ways to let colleagues look at, or administer, a self-hosted Meilisearch without handing out the master key. Scoped API keys for a few people, or single sign-on with admin and read-only roles and an audit log for a team.
---

# Access for a team

Self-hosted Meilisearch has API keys, not users. There is no sign-in, and nothing records who did what: whoever holds a key can do everything that key allows, and the master key allows everything.

That is fine for an application talking to the server. It is awkward once people need access: a developer who wants to look at documents, a support colleague who needs to run a search, a team that administers the server together. This page describes the two ways MeiliOps helps, and when each fits.

| | Scoped keys | Hosted MeiliOps |
|---|---|---|
| Good for | A few people, each on their own machine | A team |
| Who a person is | Whoever holds the key | Their account with your identity provider |
| Read-only access | A key without write actions | The read-only role, enforced on the server |
| Taking access away | Delete the key | Remove them from the group |
| Record of changes | None | Audit log with the user's name |
| What you run | Nothing extra | One small container |

## A few people: give each a scoped key

Meilisearch lets you create keys that may only do certain things, on certain indexes, until a certain date. Make one per person, so one can be removed without affecting the others.

1. Connect with the master key and open [API keys](./keys).
2. Choose **New key**. Name it after the person, pick the indexes, and tick only the actions they need. For looking without changing: `search`, `documents.get`, `indexes.get`, `stats.get`, `settings.get`, `tasks.get` and `version`.
3. Set an expiry date if the access is temporary.
4. Send them the key over a channel you trust. They install the [desktop app](./getting-started) and connect with it.

MeiliOps works out what a key may do when it connects, shows **Read only** or **Search only** in the title bar, and hides what the key can't use, so nobody clicks a button and gets an error. The details are under [Limited keys](./connections#limited-keys).

Things to know:

- A key is a secret that can be copied. Anyone who has it can use it from anywhere that reaches the server, with or without MeiliOps.
- Meilisearch can't change a key's actions later. To change what someone may do, create a new key and delete the old one.
- The server's logs show requests, not people.

## A team: sign-in, roles and an audit log

[Hosted MeiliOps](./hosted) is the same app served from a container next to your Meilisearch. Nobody is given a key at all:

- People **sign in** with your identity provider over OpenID Connect (tested with Microsoft Entra ID).
- Their groups make them an **admin** or **read only**. Read only is enforced by the MeiliOps server, which refuses anything that isn't a read, not just hidden in the interface.
- The Meilisearch keys **stay on the server**. It adds them to each request it forwards, and the browser never sees them, so there is nothing to copy and no CORS to open on Meilisearch.
- **Every change is logged** with the user's name, and optionally every read.
- Taking someone out of the group ends their access when their session does (an hour by default).

To see it before deciding, the [demo](./hosted#try-it-locally) starts Meilisearch, MeiliOps and a test sign-in page with one command.

Things to know:

- There are two roles, not per-index permissions. All admins act with the same Meilisearch key, so scope that key to what admins should be able to do.
- Managing API keys from the hosted app is off unless you turn it on, because Meilisearch shows keys in plain text and a copied key would outlive the sign-in.
- It runs as a single replica by design.

## Which one

Use scoped keys when you can count the people on one hand and trust each with a secret. Move to hosted mode when you need to know who changed something, when people join and leave, or when your organisation requires single sign-on for anything that touches production data.

Both can be used together: hosted mode for the team, and a scoped key in the desktop app for the one person who also needs [local instances](./local-instances).
