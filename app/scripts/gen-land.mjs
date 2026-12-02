// Writes src/assets/land.json: the world's land outline for the index Map tab, small enough
// to ship in the app so the map never calls a tile server.
//
//   node scripts/gen-land.mjs
//
// Source: Natural Earth 1:110m land (public domain), as packaged by world-atlas (ISC). It is
// downloaded when this script runs, never by the app. The output is committed; run this only
// to change the level of detail.
//
// Output: an array of rings. A ring is a flat list of integers in units of 1/STEP degree:
// the first pair is [lng, lat], every later pair is the difference from the point before.
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const SOURCE = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json";
/** Points per degree. 10 is about 11 km, in keeping with a 1:110m outline. */
const STEP = 10;

const topo = await (await fetch(SOURCE)).json();
const { scale, translate } = topo.transform;

// TopoJSON arcs are delta-encoded integer points; the transform turns them into degrees.
const arcs = topo.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
});
// A negative index means "that arc, backwards". Arcs share their end points, so drop the first of each but the first.
const ring = (indexes) => indexes.flatMap((i, n) => (i < 0 ? [...arcs[~i]].reverse() : arcs[i]).slice(n ? 1 : 0));

const rings = [];
for (const g of topo.objects.land.geometries) {
  const polygons = g.type === "Polygon" ? [g.arcs] : g.arcs;
  for (const polygon of polygons) {
    for (const r of polygon) {
      const out = [];
      let px;
      let py;
      for (const [lng, lat] of ring(r)) {
        const x = Math.round(lng * STEP);
        const y = Math.round(lat * STEP);
        if (x === px && y === py) continue;
        out.push(px === undefined ? x : x - px, py === undefined ? y : y - py);
        px = x;
        py = y;
      }
      // Fewer than three points is not an area any more.
      if (out.length >= 6) rings.push(out);
    }
  }
}

const json = JSON.stringify({ step: STEP, rings });
writeFileSync(new URL("../src/assets/land.json", import.meta.url), json);
const points = rings.reduce((n, r) => n + r.length / 2, 0);
console.log(`land.json: ${rings.length} rings, ${points} points, ${(json.length / 1024).toFixed(1)} KB (${(gzipSync(json).length / 1024).toFixed(1)} KB gzipped)`);
