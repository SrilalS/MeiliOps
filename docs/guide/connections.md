---
title: "Connect to a Meilisearch server"
description: "Add and switch between Meilisearch servers in MeiliOps, where API keys are stored (the OS keychain), and how it behaves with a read-only or search-only key."
---

# Connections

A connection is a saved server: a name, a URL, a color and (optionally) an API key.

## Managing connections

- **Add**: title bar connection switcher → **New connection…**, or **+** next to *Connections* in the sidebar.
- **Edit**: hover a connection in the switcher and click the pencil. Cancel or Save returns you to the page you were on.
- **Delete**: open the connection and click **Delete**. This removes it and its stored key from this computer; the server itself is not touched.

The color shows up in the title bar and status bar, which helps tell production from staging at a glance.

## Where keys are stored

API keys are saved in the operating system's credential store, never in a config file:

| OS | Store |
|---|---|
| Windows | Credential Manager (service `io.meiliops.app`) |
| macOS | Keychain |
| Linux | Secret Service (GNOME Keyring, KWallet, …) |

The rest of the connection (name, URL, color) is stored in the app's settings file. See [Security](../reference/security).

## Limited keys

You don't need the master key. MeiliOps works with whatever the key allows, and checks that when it connects:

| Key | What you get | Marked as |
|---|---|---|
| Master or admin key | Everything | - |
| A key that can read but not change things | Every screen the key can read. Buttons that change something are hidden, and so are the API keys, Export and Logs screens | **Read only** in the title bar |
| A key that can only search (the default search key, a key limited to `search`) | The [Multi-search](./search-features#multi-search) screen alone. You type the index names, because the key can't list them | **Search only** in the title bar |

**Test connection** in the connection form says which of these a key is before you save it.

A few things to know:

- Meilisearch has no way to ask what a key may do, so MeiliOps finds out by trying: it reads the version, the key list and the index list, runs an empty search, and asks to create an index with no name. That last request can't create anything (Meilisearch refuses it either way) but it shows whether the key may write. It appears in the server's log as one `400` or `403` response per connection. It is skipped for master and admin keys.
- "Read only" is decided by whether the key may create an index. A key that may add documents but not create indexes is treated as read only.
- A screen the key isn't allowed to read (Tasks without `tasks.get`, for example) shows Meilisearch's error with a note that the key lacks that action. The other screens keep working.
- If the key can't read the server's version, MeiliOps assumes a current Meilisearch and doesn't hide newer features.

In [hosted mode](./hosted) this doesn't apply: the server holds the key, and your role decides whether you can change things.

## Connection states

| State | What you see | What to do |
|---|---|---|
| **Connecting** | A spinner in the title bar | Wait. Attempts time out after 8 seconds. |
| **Couldn't connect** | An error screen and an `offline` badge | **Retry**, **Edit connection**, or **Back** to leave it |
| **Connection lost** | A yellow banner: *Lost connection to …* and a `reconnecting` badge | Nothing: MeiliOps checks the server every few seconds and reconnects on its own, keeping your page. **Retry now** checks immediately; **Disconnect** gives up. |

While a connection is lost, background refreshes pause and error messages are collected into the banner instead of piling up as notifications. Panels that failed because the server was unreachable reload by themselves once it's back.

## Switching servers

Pick another connection in the title bar. Reconnecting to the *same* server keeps your page; switching to a *different* server opens its Overview. Operations still running on the previous server keep being tracked, and their notifications name the server they ran on.
