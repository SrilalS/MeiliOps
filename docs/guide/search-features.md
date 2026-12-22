---
title: "Search several Meilisearch indexes at once, search rules and chats"
description: "Multi-search across indexes as you type, as one ranked list or index by index, plus Meilisearch search rules and chat workspaces."
---

# Search features

Screens for the search features that span indexes or change how search behaves.

## Multi-search

Searches several indexes at once (`POST /multi-search`).

![Multi-search with one query run across three indexes, merged into one ranked list](/screenshots/multi-search.png)

**Search** is the quick way: type in the box, tick the indexes to search, and results appear as you type. Leave **One ranked list across indexes** on to merge everything into a single list ranked across indexes (federated search), with each hit labelled with its index and score. Turn it off to see the best few hits from each index, index by index. Click a hit to see the whole document. With more than 20 indexes, the first 20 are ticked to begin with; **All** and **None** change that.

**Request** is for everything the box doesn't cover: filters, facets, a different query per index, or a `federationOptions.weight` to boost or dampen an index. The request is edited as JSON, starting from a working template, or from the search you just ran when you click **Edit as request**.

With a [search-only key](./connections#limited-keys) this is the only screen, and you type the index names yourself, because such a key can't list them. The names are remembered for that connection.

## Search rules

Dynamic search rules pin, boost or demote documents for matching queries, without touching your data or settings. Create, edit and delete rules here.

Rule changes are tasks, so a rule can lag behind what you saved. On the Enterprise Edition, click **target** on a rule to see the state it will have once its pending tasks are processed, with the changes highlighted, and tick **Show pending** to mark rules with pending tasks and see how the rule count will change. The Community Edition answers both with a `requires_enterprise_edition` error.

Search rules are an experimental Meilisearch feature. If it's off, the screen offers a button to enable it under **Experimental**.

## Chats

Conversational search over your indexes:

- **Workspaces**: create and delete chat workspaces and edit their settings (LLM provider, prompts, API key).
- **Playground**: chat with a workspace. Answers stream in as they're generated.

Chats is experimental in Meilisearch and must be enabled first.
