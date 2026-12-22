---
title: Keeping "covers the whole API" true, with a script in CI
description: How MeiliOps checks on every push that each stable Meilisearch API operation has a screen, and that calls to newer operations are gated by server version. A static scan against the OpenAPI spec, in under 100 lines.
---

# API coverage, checked by CI

An admin tool that says it "supports the whole API" is making a claim nobody can check, including its author. It may have been true on the day it was written. Then the server gains a route, and the claim quietly stops being true.

MeiliOps makes the claim for Meilisearch's stable API, so it needed a way to find out when it stops being true. This is how that works. Nothing here is specific to Meilisearch: it applies to any client of an API that publishes an OpenAPI spec.

## One rule that makes the code countable

Every API call in the app goes through one function, and is written with its method and path as string literals:

```ts
await api().req("POST", "/indexes/{index_uid}/documents/fetch", { path: { index_uid }, body });
```

The path is the template from the spec, never a string built at run time. Parameters are passed separately. Two things follow.

- **The type checker knows the API.** The types behind `req` are generated from Meilisearch's OpenAPI file, so a path that doesn't exist, a missing parameter or a wrong body is a compile error. When a new release renames or removes a route, `npm run typecheck` fails at the call.
- **The calls can be found with a regular expression.** `"POST", "/indexes/{index_uid}/documents/fetch"` appears in the source exactly as the spec writes it.

The second point is the one that matters here.

## The check

[`scripts/coverage.mjs`](https://github.com/SrilalS/MeiliOps/blob/main/app/scripts/coverage.mjs) is 97 lines and has no dependencies. It:

1. Reads the spec and lists every operation: 147 in Meilisearch 1.60.
2. Walks the source and collects every `"METHOD", "/path"` pair.
3. Adds the index settings. There are 72 settings operations, and writing 72 calls by hand would be silly, so one catalog declares each setting once (`setting("searchableAttributes", "PUT", "searchable-attributes", …)`), one screen is generated from it, and the script reads the same declarations.
4. Subtracts one list from the other.

With `--strict`, which is how CI runs it, the script exits with an error if:

- a stable operation in the spec has no call in the app, or
- the app calls a route that is **not** in the spec, which is how a rename shows up if the types somehow missed it.

So when a Meilisearch release adds a stable route, the next build fails until that route has a screen. Coverage can't erode without someone seeing a red build.

## The exceptions, written down

A check like this is only honest if its exceptions are few and visible. There are two kinds, both in the script, with the reason beside them:

- **Three routes that are another route's twin.** `GET /indexes/{index_uid}/search` does what the `POST` form does with the parameters in the URL. The app uses the `POST` form, and the script counts the twin as covered only when the main one is.
- **Three Enterprise-only routes** (`/network`), which configure sharding. They're out of scope, reachable from the built-in API console, and reported as such: the count is 144 of 147 with a screen, and the claim is about the stable, community-edition API.

Experimental routes don't fail the build, because they can change or disappear between releases.

## Old servers: the same trick, pointed backwards

Covering the newest release creates the opposite problem. MeiliOps supports servers back to Meilisearch 1.18, and a button for a route added in 1.41 must not appear, or must say why it's unavailable, on a 1.30 server.

So a second generated file records, for each operation newer than 1.18, the release that introduced it. It is built by downloading the spec of every release since 1.18 and noting the first one that lists the operation. Then the coverage script applies one more rule:

> A call to an operation newer than the minimum version must have a version gate for it in the same file.

A gate is also a string literal, `supports("GET /batches/stream")`, so the same scan finds it. An ungated call to a newer operation fails the build, which means "works on old servers" is checked the same way as "covers new ones".

One thing learned here: **specs lag reality.** Nine operations turned out to work on a real 1.18 server although the spec only documents them from a later release. Those are listed by hand, each after being tried against a live 1.18.

## What it doesn't prove

- **That the screen is any good.** The script proves a call exists in the source, not that the feature is pleasant or complete. A route could be called from a poor form and still count.
- **That the call is reachable.** Dead code would count. In practice the type checker and the size of the app keep this honest, but the script doesn't.
- **Behaviour.** A route whose meaning changed while its shape stayed the same passes every check. Release notes still need reading.

It's a floor, not a guarantee of quality. What it does guarantee is that the claim on the front page is recomputed on every push, and that updating to a new Meilisearch release is a short, mechanical list: drop in the new spec, regenerate the types, and fix whatever the type checker and the coverage script point at.

The current numbers, by area, are on the [API coverage](../reference/api-coverage) page, and the update steps are under [New Meilisearch versions](../development/meilisearch-updates).
