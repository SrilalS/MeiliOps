---
title: A map with no tile server, in 27 KB
description: How MeiliOps plots Meilisearch geo data on a map without a map library, a tile server or any third-party request. A delta-encoded coastline, Web Mercator in six lines, one multi-search request per view, clustering, and the date line.
---

# A map with no tile server

MeiliOps has a [Map tab](../guide/map) that plots an index's documents by their `_geo` field. The usual way to build that is a map library plus a tile server: a few hundred kilobytes of JavaScript, and a request to somebody else's servers every time the user pans.

That was ruled out before any code was written. MeiliOps is an admin tool that people point at private servers, sometimes on networks with no way out, and its promise is that it talks to your Meilisearch and nothing else. A map that leaks which part of the world you're looking at to a tile provider breaks that. Shipping megabytes of map data inside a 3 MB installer was ruled out too.

What's left is drawing it ourselves. This is what that took.

## The world in 27 KB

The background only has to answer "where on Earth is this dot". For that a coastline is enough.

The source is [Natural Earth](https://www.naturalearthdata.com/)'s 1:110m land outline, which is in the public domain. A [script](https://github.com/SrilalS/MeiliOps/blob/main/app/scripts/gen-land.mjs) run by a developer, never by the app, turns it into the smallest thing that still draws correctly:

- **Round to a tenth of a degree**, about 11 km. The source isn't more accurate than that anyway.
- **Store integers, not decimals.** `-73.9` becomes `-739`.
- **Store differences.** After the first point of a ring, each point is written as the step from the one before. Neighbouring coastline points are close together, so most numbers are one or two digits.
- **Flatten.** A ring is one flat array of numbers, with no object per point.

The result is 126 rings and 5,114 points in 27.8 KB of JSON, 9 KB once compressed, and it's loaded only when someone opens the Map tab.

## Projection in six lines

Web Mercator, with the world as a square from 0 to 1 on both axes:

```ts
const xOf = (lng) => (lng + 180) / 360;
const yOf = (lat) => {
  const s = Math.sin((clamp(lat, -85.0511, 85.0511) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
```

The view is a centre point in that square and a scale in pixels per world width. Panning changes the centre, zooming changes the scale around the cursor, and everything is drawn on one canvas.

## The stripe across the map

The first version drew a thick band straight across the world.

Some land crosses the date line: the eastern tip of Russia, and Antarctica. In the source data such a ring is stored as a jump from one edge of the map to the other, from longitude 180 to -180. Drawn naively, that jump is a line across the whole map, and filling the shape paints a stripe.

The fix has two parts. When decoding a ring, a step of more than 180 degrees is taken to be a wrap and is undone, so the ring continues past the edge to, say, 190 degrees. Rings that went past the edge are then drawn three times, shifted one world to the left, in place, and one world to the right, so the part that fell off one side appears on the other. Antarctica needs one exception: its ring really does run the full width of the map along the pole, and that step must be left alone.

## Asking for what is in view, in one request

An index can hold millions of documents, so "fetch them all and plot them" isn't an option. The map asks Meilisearch only for what is on screen.

The obvious query is a single bounding-box filter with a limit. It has a flaw: Meilisearch returns the first N matches, and those can all sit in one corner. A view of Europe might show 1,000 dots in Lisbon and none in Berlin.

So the screen is cut into a 3 by 3 grid, and each cell gets its own search, limited to 300 documents:

```json
{ "indexUid": "stores", "q": "", "limit": 300,
  "filter": "_geoBoundingBox([52.1, 13.8], [48.6, 9.2])" }
```

All nine go to the server together in one `POST /multi-search`. One round trip, at most 2,700 points, spread evenly whatever the data looks like. Each result also carries an estimated total, which is how the map can say "1,800 shown of 3,967 or more in view".

Three details that cost time:

- **`_geoBoundingBox` takes the top right corner first, then the bottom left.** Most APIs use the opposite pair. Getting it wrong gives an empty map, not an error.
- **Totals stop at the index's `maxTotalHits`**, 1,000 by default. Hence "or more".
- **`_geo` has to be filterable.** If it isn't, the search fails with `invalid_search_filter`. The map then falls back to the documents with a location among the first 1,000, says so, and offers to make the field filterable.

Requests are delayed by 250 ms after the view stops moving, and a newer request cancels the one before it, so dragging the map doesn't flood the server.

## Clustering without a library

Thousands of dots on top of each other tell you nothing, so nearby ones share a circle with a count.

The method is the simple greedy one: each point joins the first cluster that started within 34 pixels of it, or starts its own. To avoid comparing every point with every cluster, cluster starting points are kept in a grid of 34-pixel cells, and a point only looks at its own cell and the eight around it. A cluster's circle sits at the running average of its members, so it's drawn where the documents are, not where the first one happened to be.

That is about 25 lines, runs each time the map is drawn, and stays at 60 frames a second while zooming an index of 4,000 points on the machine it was measured on.

## What it costs

No streets and no place names. At world, continent and country scale the outline does its job. Zoomed in to a city you see your documents against a plain background with a grid and a scale bar. Only points are drawn, not `_geojson` shapes.

For "are my locations where I think they are, and what filter selects this area", that has been enough. And the property that mattered is easy to verify: open the network tab, and the only host in it is your own server.
