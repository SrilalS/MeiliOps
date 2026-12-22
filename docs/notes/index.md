---
title: Notes on how MeiliOps is built
description: Short write-ups on engineering decisions in MeiliOps, an admin app for Meilisearch. How API coverage is checked by CI, and how the map works with no tile server.
---

# Notes

Write-ups on how parts of MeiliOps work and why they were built that way. They are meant to be useful even if you never install it.

| | |
|---|---|
| [API coverage, checked by CI](./api-coverage-in-ci) | "Covers the whole API" is easy to say and hard to keep true. How a 97-line script and one coding rule turn it into something the build enforces. |
| [A map with no tile server](./map-without-tiles) | Plotting geo data without a map library, a tile server or any third-party request: a 27 KB coastline, one search request per view, and the date line. |
