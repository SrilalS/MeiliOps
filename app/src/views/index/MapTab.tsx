// Map of an index's `_geo` documents. Everything is drawn here on a canvas: there is no map
// library and no tile server, so the app makes no request to anyone but Meilisearch. The
// background is a coarse land outline shipped with the app (src/assets/land.json, 27 KB,
// written by scripts/gen-land.mjs). It has no streets or place names, by design.

import { Show, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import { MeiliError, errorMessage } from "../../api/meili";
import JsonEditor from "../../components/JsonEditor";
import { IconMinimize, IconPlus, IconX } from "../../components/icons";
import { Confirm, Tabs, formatNumber, pretty } from "../../components/ui";
import { copyText } from "../../lib/platform";
import { api, indexes, notify, notifyError, online, readOnly, setView, trackTask } from "../../state/app";
import land from "../../assets/land.json";

// ---------- projection (Web Mercator, the world as a 1 x 1 square) ----------

const MAX_LAT = 85.0511;
const EARTH = 40075016.686; // metres round the equator
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const xOf = (lng: number) => (lng + 180) / 360;
const yOf = (lat: number) => {
  const s = Math.sin((clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const lngOf = (x: number) => x * 360 - 180;
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/** Great-circle distance in metres. */
function distance(a: Geo, b: Geo) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return (EARTH / Math.PI) * Math.asin(Math.sqrt(h));
}

/**
 * The land rings as world coordinates, decoded once. A ring that crosses the date line (eastern
 * Russia, Fiji) steps from one edge of the world to the other; left alone that draws a stripe
 * right across the map. Such a step is undone here, so the ring runs on past the edge instead,
 * and `wraps` tells the drawing code to repeat it one world to the left and right.
 */
let landRings: { xy: Float64Array; wraps: boolean }[] | undefined;
function landOutline() {
  const half = 180 * land.step;
  landRings ??= (land.rings as number[][]).map((r) => {
    const xy = new Float64Array(r.length);
    let lng = 0;
    let lat = 0;
    let wraps = false;
    for (let i = 0; i < r.length; i += 2) {
      let d = r[i];
      // Not along the pole: Antarctica's ring runs the full width there on purpose.
      const atPole = Math.abs(lat + r[i + 1]) >= 89 * land.step && Math.abs(lat) >= 89 * land.step;
      if (i && !atPole && Math.abs(d) > half) d -= Math.sign(d) * 2 * half;
      lng += d;
      lat += r[i + 1];
      if (Math.abs(lng) > half) wraps = true;
      xy[i] = xOf(lng / land.step);
      xy[i + 1] = yOf(lat / land.step);
    }
    return { xy, wraps };
  });
  return landRings;
}

// ---------- data ----------

interface Geo {
  lat: number;
  lng: number;
}
interface Point extends Geo {
  id: string | number | undefined;
}
type Area = { kind: "box"; a: Geo; b: Geo } | { kind: "circle"; center: Geo; radius: number };

/** Documents asked for per screen cell, and cells per side: at most 9 x 300 points on screen. */
const CELL_LIMIT = 300;
const GRID = 3;
const SAMPLE = 1000;
const n6 = (v: number) => Number(v.toFixed(6));

function readGeo(doc: Record<string, unknown>, pk: string | undefined): Point | undefined {
  const g = doc._geo as { lat?: unknown; lng?: unknown } | undefined;
  const lat = Number(g?.lat);
  const lng = Number(g?.lng);
  // Number(undefined) and Number(null) must not become a point at 0,0.
  if (g?.lat == null || g?.lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  return { lat, lng, id: pk ? (doc[pk] as string | number) : undefined };
}

export function areaFilter(a: Area): string {
  if (a.kind === "circle") return `_geoRadius(${n6(a.center.lat)}, ${n6(a.center.lng)}, ${Math.round(a.radius)})`;
  // Meilisearch wants the top right corner first, then the bottom left.
  const top = Math.max(a.a.lat, a.b.lat);
  const bottom = Math.min(a.a.lat, a.b.lat);
  const right = Math.max(a.a.lng, a.b.lng);
  const left = Math.min(a.a.lng, a.b.lng);
  return `_geoBoundingBox([${n6(top)}, ${n6(right)}], [${n6(bottom)}, ${n6(left)}])`;
}

const GRATICULE = [90, 45, 30, 15, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
const degrees = (v: number, step: number, pos: string, neg: string) => `${Math.abs(v).toFixed(step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step))))}°${v === 0 ? "" : v > 0 ? pos : neg}`;
const metres = (m: number) => (m >= 1000 ? `${formatNumber(Math.round(m / 100) / 10)} km` : `${Math.round(m)} m`);

export default function MapTab(props: { uid: string; withGeo?: number }) {
  const pk = () => indexes().find((i) => i.uid === props.uid)?.primaryKey ?? undefined;
  /** All the map needs of a document: where it is, and its id to open it. */
  const fields = () => [pk(), "_geo"].filter((f): f is string => !!f);
  let canvas!: HTMLCanvasElement;
  let wrap!: HTMLDivElement;

  // The view: the world point at the centre of the canvas, and pixels per world width.
  const [size, setSize] = createSignal({ w: 0, h: 0 });
  const [cx, setCx] = createSignal(0.5);
  const [cy, setCy] = createSignal(0.5);
  const [scale, setScale] = createSignal(0);
  const minScale = () => Math.max(size().w, size().h, 1);
  const MAX_SCALE = 256 * 2 ** 19;

  const [points, setPoints] = createSignal<Point[]>([]);
  const [inView, setInView] = createSignal<{ shown: number; total: number; more: boolean }>();
  const [mode, setMode] = createSignal<"area" | "sample">("area");
  const [loading, setLoading] = createSignal(false);
  const [err, setErr] = createSignal<string>();
  const [tool, setTool] = createSignal<"move" | "box" | "circle">("move");
  const [area, setArea] = createSignal<Area>();
  const [areaCount, setAreaCount] = createSignal<string>();
  const [doc, setDoc] = createSignal<{ id: string | number; body?: unknown; error?: string }>();
  const [confirmFilterable, setConfirmFilterable] = createSignal(false);
  const [hover, setHover] = createSignal<Geo>();

  const toScreen = (x: number, y: number): [number, number] => [(x - cx()) * scale() + size().w / 2, (y - cy()) * scale() + size().h / 2];
  const toWorld = (sx: number, sy: number): [number, number] => [(sx - size().w / 2) / scale() + cx(), (sy - size().h / 2) / scale() + cy()];
  const geoAt = (sx: number, sy: number): Geo => {
    const [x, y] = toWorld(sx, sy);
    return { lat: latOf(clamp(y, 0, 1)), lng: lngOf(clamp(x, 0, 1)) };
  };

  /** Move and zoom, keeping the view inside the world. */
  const setViewTo = (x: number, y: number, s: number) => {
    const sc = clamp(s, minScale(), MAX_SCALE);
    const halfW = size().w / 2 / sc;
    const halfH = size().h / 2 / sc;
    setScale(sc);
    setCx(halfW >= 0.5 ? 0.5 : clamp(x, halfW, 1 - halfW));
    setCy(halfH >= 0.5 ? 0.5 : clamp(y, halfH, 1 - halfH));
  };
  const zoomAt = (sx: number, sy: number, factor: number) => {
    const [wx, wy] = toWorld(sx, sy);
    const s = clamp(scale() * factor, minScale(), MAX_SCALE);
    // Keep the world point under the cursor where it is.
    setViewTo(wx - (sx - size().w / 2) / s, wy - (sy - size().h / 2) / s, s);
  };
  const fit = (list: Geo[]) => {
    if (!list.length) return setViewTo(0.5, 0.5, minScale());
    const xs = list.map((p) => xOf(p.lng));
    const ys = list.map((p) => yOf(p.lat));
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const pad = 0.8;
    const s = Math.min((size().w * pad) / Math.max(x1 - x0, 1e-9), (size().h * pad) / Math.max(y1 - y0, 1e-9), 256 * 2 ** 12);
    setViewTo((x0 + x1) / 2, (y0 + y1) / 2, s);
  };

  // ---------- loading what is in view ----------

  let seq = 0;
  let ctrl: AbortController | undefined;
  onCleanup(() => ctrl?.abort());

  const loadSample = async (signal: AbortSignal) => {
    const r = await api().req<{ results: Record<string, unknown>[] }>("POST", "/indexes/{index_uid}/documents/fetch", {
      path: { index_uid: props.uid },
      body: { limit: SAMPLE, fields: fields() },
      signal,
    });
    return r.results.map((d) => readGeo(d, pk())).filter((p): p is Point => !!p);
  };

  const load = async (firstLoad = false) => {
    if (!scale() || !online()) return;
    const mine = ++seq;
    ctrl?.abort();
    ctrl = new AbortController();
    setLoading(true);
    try {
      if (mode() === "sample") {
        if (!firstLoad) return;
        const list = await loadSample(ctrl.signal);
        if (mine !== seq) return;
        setPoints(list);
        setInView(undefined);
        fit(list);
        return;
      }
      // One request, a grid of small searches: an even spread across the screen, however many documents there are.
      const [left, top] = toWorld(0, 0);
      const [right, bottom] = toWorld(size().w, size().h);
      const edge = (y: number) => (y <= 0 ? 90 : y >= 1 ? -90 : latOf(y));
      const queries = [];
      for (let i = 0; i < GRID; i++) {
        for (let j = 0; j < GRID; j++) {
          const x0 = clamp(left + ((right - left) * i) / GRID, 0, 1);
          const x1 = clamp(left + ((right - left) * (i + 1)) / GRID, 0, 1);
          const y0 = clamp(top + ((bottom - top) * j) / GRID, 0, 1);
          const y1 = clamp(top + ((bottom - top) * (j + 1)) / GRID, 0, 1);
          if (x1 <= x0 || y1 <= y0) continue;
          queries.push({
            indexUid: props.uid,
            q: "",
            filter: areaFilter({ kind: "box", a: { lat: edge(y0), lng: lngOf(x1) }, b: { lat: edge(y1), lng: lngOf(x0) } }),
            limit: CELL_LIMIT,
            attributesToRetrieve: fields(),
          });
        }
      }
      const r = await api().req<{ results: { hits: Record<string, unknown>[]; estimatedTotalHits?: number }[] }>("POST", "/multi-search", { body: { queries }, signal: ctrl.signal });
      if (mine !== seq) return;
      const list: Point[] = [];
      let total = 0;
      let more = false;
      for (const cell of r.results) {
        for (const h of cell.hits) {
          const p = readGeo(h, pk());
          if (p) list.push(p);
        }
        const est = cell.estimatedTotalHits ?? cell.hits.length;
        total += est;
        // Meilisearch stops counting at the index's maxTotalHits (1000 by default).
        if (est > cell.hits.length || est >= 1000) more = true;
      }
      setPoints(list);
      setInView({ shown: list.length, total, more });
      setErr(undefined);
      if (firstLoad) fit(list);
    } catch (e) {
      if (mine !== seq || ctrl.signal.aborted) return;
      // `_geo` is not filterable here: show a sample of documents instead of what is in view.
      if (e instanceof MeiliError && e.code === "invalid_search_filter" && mode() === "area") {
        setMode("sample");
        return void load(true);
      }
      setErr(errorMessage(e));
    } finally {
      if (mine === seq) setLoading(false);
    }
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  let loadedOnce = false;
  createEffect(
    on([cx, cy, scale, mode], () => {
      if (!scale()) return;
      clearTimeout(timer);
      const first = !loadedOnce;
      loadedOnce = true;
      // The first fit moves the view, which loads again with the right bounds.
      timer = setTimeout(() => load(first), first ? 0 : 250);
    }),
  );

  // ---------- the area the user drew ----------

  createEffect(
    on(area, async (a) => {
      setAreaCount(undefined);
      if (!a || mode() !== "area") return;
      try {
        const r = await api().req<{ estimatedTotalHits?: number }>("POST", "/indexes/{index_uid}/search", { path: { index_uid: props.uid }, body: { q: "", filter: areaFilter(a), limit: 0 } });
        if (area() !== a) return;
        const n = r.estimatedTotalHits ?? 0;
        setAreaCount(n >= 1000 ? "1,000 or more documents" : `${formatNumber(n)} document${n === 1 ? "" : "s"}`);
      } catch {
        /* the filter is still usable; the count is a convenience */
      }
    }),
  );

  // ---------- clusters ----------

  type Cluster = { x: number; y: number; n: number; point: Point };
  /** Documents closer than this on screen share a circle. */
  const NEAR = 34;
  const clusters = (): Cluster[] => {
    // Each point joins the first cluster that started within NEAR of it, else starts one. The
    // starting points sit in a grid so only the nine cells around a point need checking.
    const cells = new Map<string, (Cluster & { ax: number; ay: number })[]>();
    const all: Cluster[] = [];
    for (const p of points()) {
      const [sx, sy] = toScreen(xOf(p.lng), yOf(p.lat));
      if (sx < -20 || sy < -20 || sx > size().w + 20 || sy > size().h + 20) continue;
      const gx = Math.floor(sx / NEAR);
      const gy = Math.floor(sy / NEAR);
      let home: (Cluster & { ax: number; ay: number }) | undefined;
      for (let i = gx - 1; i <= gx + 1 && !home; i++) for (let j = gy - 1; j <= gy + 1 && !home; j++) home = cells.get(`${i}:${j}`)?.find((c) => Math.hypot(c.ax - sx, c.ay - sy) <= NEAR);
      if (home) {
        // Running mean, so the circle sits where its documents are.
        home.x += (sx - home.x) / ++home.n;
        home.y += (sy - home.y) / home.n;
        continue;
      }
      const c = { x: sx, y: sy, ax: sx, ay: sy, n: 1, point: p };
      const key = `${gx}:${gy}`;
      cells.set(key, [...(cells.get(key) ?? []), c]);
      all.push(c);
    }
    return all;
  };
  const radius = (n: number) => (n === 1 ? 4.5 : Math.min(18, 8 + 2.2 * Math.log2(n)));

  // ---------- drawing ----------

  const [themeTick, setThemeTick] = createSignal(0);
  const draw = () => {
    themeTick();
    const { w, h } = size();
    if (!w || !h || !scale()) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(canvas);
    const color = (name: string) => css.getPropertyValue(name).trim();
    ctx.fillStyle = color("--bg-2");
    ctx.fillRect(0, 0, w, h);

    // Land. Transformed here point by point: a canvas transform loses precision when zoomed far in.
    ctx.beginPath();
    for (const { xy, wraps } of landOutline()) {
      for (const shift of wraps ? [-1, 0, 1] : [0]) {
        for (let i = 0; i < xy.length; i += 2) {
          const sx = (xy[i] + shift - cx()) * scale() + w / 2;
          const sy = (xy[i + 1] - cy()) * scale() + h / 2;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
      }
    }
    ctx.fillStyle = color("--bg-3");
    ctx.fill("evenodd");
    ctx.strokeStyle = color("--border-strong");
    ctx.lineWidth = 1;
    ctx.stroke();

    // Latitude and longitude lines, labelled along the left and bottom edges.
    const step = GRATICULE.find((s) => s <= (360 / scale()) * 130) ?? GRATICULE[GRATICULE.length - 1];
    const tl = geoAt(0, 0);
    const br = geoAt(w, h);
    ctx.strokeStyle = color("--border");
    ctx.fillStyle = color("--fg-3");
    ctx.font = "11px sans-serif";
    ctx.beginPath();
    for (let lng = Math.ceil(tl.lng / step) * step; lng <= br.lng; lng += step) {
      const sx = Math.round((xOf(lng) - cx()) * scale() + w / 2) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.fillText(degrees(n6(lng), step, "E", "W"), sx + 3, h - 5);
    }
    for (let lat = Math.ceil(br.lat / step) * step; lat <= tl.lat; lat += step) {
      const sy = Math.round((yOf(lat) - cy()) * scale() + h / 2) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.fillText(degrees(n6(lat), step, "N", "S"), 4, sy - 3);
    }
    ctx.stroke();

    // The drawn area.
    const a = area();
    if (a) {
      ctx.fillStyle = color("--accent-soft");
      ctx.strokeStyle = color("--accent");
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (a.kind === "box") {
        const [x0, y0] = toScreen(xOf(a.a.lng), yOf(a.a.lat));
        const [x1, y1] = toScreen(xOf(a.b.lng), yOf(a.b.lat));
        ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      } else {
        const [x, y] = toScreen(xOf(a.center.lng), yOf(a.center.lat));
        ctx.arc(x, y, (a.radius * scale()) / (EARTH * Math.cos((a.center.lat * Math.PI) / 180)), 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }

    // Documents: a dot each, or a counted circle where several share a spot.
    const accent = color("--accent");
    const onAccent = color("--accent-fg");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 11px sans-serif";
    for (const c of clusters()) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, radius(c.n), 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.globalAlpha = c.n === 1 ? 0.9 : 0.82;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = onAccent;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (c.n > 1) {
        ctx.fillStyle = onAccent;
        ctx.fillText(c.n > 999 ? "999+" : String(c.n), c.x, c.y + 0.5);
      }
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    // Scale bar, for the latitude at the centre of the view.
    const mPerPx = (EARTH * Math.cos((latOf(cy()) * Math.PI) / 180)) / scale();
    const target = mPerPx * 110;
    const pow = 10 ** Math.floor(Math.log10(target));
    const nice = [5, 2, 1].map((m) => m * pow).find((v) => v <= target) ?? pow;
    const barW = nice / mPerPx;
    ctx.fillStyle = color("--fg-2");
    ctx.fillRect(w - barW - 12, h - 12, barW, 2);
    ctx.font = "11px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(metres(nice), w - 12, h - 17);
    ctx.textAlign = "left";
  };
  createEffect(draw);

  onMount(() => {
    const ro = new ResizeObserver(() => {
      const r = wrap.getBoundingClientRect();
      const w = Math.floor(r.width);
      const h = Math.floor(r.height);
      if (!w || !h) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      setSize({ w, h });
      setViewTo(cx(), cy(), scale() || Math.max(w, h));
    });
    ro.observe(wrap);
    // The canvas takes its colours from the theme tokens: redraw when the theme changes.
    const mo = new MutationObserver(() => setThemeTick((n) => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    onCleanup(() => {
      ro.disconnect();
      mo.disconnect();
    });
  });

  // ---------- mouse ----------

  let drag: { x: number; y: number; cx: number; cy: number; start: Geo; moved: boolean } | undefined;
  const local = (e: PointerEvent | WheelEvent | MouseEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const [x, y] = local(e);
    drag = { x, y, cx: cx(), cy: cy(), start: geoAt(x, y), moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    const [x, y] = local(e);
    setHover(geoAt(x, y));
    if (!drag) return;
    if (Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (tool() === "move") setViewTo(drag.cx - (x - drag.x) / scale(), drag.cy - (y - drag.y) / scale(), scale());
    else if (tool() === "box") setArea({ kind: "box", a: drag.start, b: geoAt(x, y) });
    else setArea({ kind: "circle", center: drag.start, radius: Math.max(1, distance(drag.start, geoAt(x, y))) });
  };
  const onUp = (e: PointerEvent) => {
    const d = drag;
    drag = undefined;
    if (!d || d.moved) return;
    // A click: open the document under it, or zoom into the cluster.
    const [x, y] = local(e);
    const hit = clusters()
      .map((c) => ({ c, d: Math.hypot(c.x - x, c.y - y) }))
      .filter((h) => h.d <= radius(h.c.n) + 3)
      .sort((a, b) => a.d - b.d)[0]?.c;
    if (!hit) return;
    if (hit.n > 1) return zoomAt(hit.x, hit.y, 4);
    openDoc(hit.point);
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const [x, y] = local(e);
    zoomAt(x, y, Math.exp(-e.deltaY * 0.0015));
  };

  const openDoc = async (p: Point) => {
    if (p.id === undefined) return notify("info", "This index has no primary key yet, so the document can't be opened from here.");
    setDoc({ id: p.id });
    try {
      const body = await api().req("GET", "/indexes/{index_uid}/documents/{document_id}", { path: { index_uid: props.uid, document_id: p.id } });
      if (doc()?.id === p.id) setDoc({ id: p.id, body });
    } catch (e) {
      if (doc()?.id === p.id) setDoc({ id: p.id, error: errorMessage(e) });
    }
  };

  const makeFilterable = async () => {
    try {
      const current = await api().req<unknown[]>("GET", "/indexes/{index_uid}/settings/filterable-attributes", { path: { index_uid: props.uid } });
      const t = await trackTask(
        api().req("PUT", "/indexes/{index_uid}/settings/filterable-attributes", { path: { index_uid: props.uid }, body: [...(current ?? []), "_geo"] }),
        `Make _geo filterable in ${props.uid}`,
      );
      if (t?.status === "succeeded") {
        loadedOnce = false;
        setMode("area");
      }
    } catch (e) {
      notifyError(e, "Update filterable attributes");
    }
  };

  const total = () => indexes().find((i) => i.uid === props.uid)?.numberOfDocuments;

  return (
    <div class="map-tab">
      <div class="row wrap map-bar">
        {/* Move drags the map. Box and Circle drag out an area and give its _geoBoundingBox or _geoRadius filter. */}
        <Tabs
          tabs={[
            { id: "move", label: "Move" },
            { id: "box", label: "Box" },
            { id: "circle", label: "Circle" },
          ]}
          value={tool()}
          onChange={setTool}
        />
        <button class="square" title="Zoom in" onClick={() => zoomAt(size().w / 2, size().h / 2, 2)}>
          <IconPlus />
        </button>
        <button class="square" title="Zoom out" onClick={() => zoomAt(size().w / 2, size().h / 2, 0.5)}>
          <IconMinimize />
        </button>
        <button onClick={() => fit(points())} disabled={!points().length} title="Zoom to the documents shown">
          Fit
        </button>
        <button onClick={() => setViewTo(0.5, 0.5, minScale())}>World</button>
        <span class="muted small">
          <Show when={mode() === "area" && inView()}>
            {(v) => (
              <>
                {formatNumber(v().shown)} shown
                {v().more ? ` of ${formatNumber(Math.max(v().total, v().shown))} or more in view. Zoom in to see them all.` : " in view."}
              </>
            )}
          </Show>
          <Show when={mode() === "sample"}>{formatNumber(points().length)} shown, from the first {formatNumber(SAMPLE)} documents.</Show>
          <Show when={props.withGeo !== undefined && total() !== undefined}>
            {" "}
            {formatNumber(props.withGeo)} of {formatNumber(total())} documents have a location.
          </Show>
        </span>
        <span class="grow" />
        <Show when={loading()}>
          <span class="spinner tiny" />
        </Show>
        <Show when={hover()}>
          <span class="muted small mono">
            {hover()!.lat.toFixed(4)}, {hover()!.lng.toFixed(4)}
          </span>
        </Show>
      </div>

      <Show when={mode() === "sample"}>
        <div class="warn small map-note">
          <code>_geo</code> isn't filterable on this index, so the map can't ask for what is in view: it shows the documents with a location among the first {formatNumber(SAMPLE)}, and the filters below won't
          work in a search until it is.
          <Show when={!readOnly()}>
            {" "}
            <button class="link" onClick={() => setConfirmFilterable(true)}>
              Make _geo filterable
            </button>
          </Show>
        </div>
      </Show>
      <Show when={err()}>
        <div class="err small map-note">{err()}</div>
      </Show>

      <div class="split map-split">
        <div class="map-canvas" ref={wrap} classList={{ drawing: tool() !== "move" }}>
          <canvas ref={canvas} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => setHover(undefined)} onWheel={onWheel} onDblClick={(e) => zoomAt(...local(e), 2)} />
          <Show when={!loading() && !err() && !points().length && inView()}>
            <div class="map-empty muted">{props.withGeo === 0 ? "No document in this index has a _geo field." : "No documents with a location in this part of the map."}</div>
          </Show>
        </div>
        <Show when={doc()}>
          {(d) => (
            <div class="split-side map-doc">
              <div class="row">
                <span class="pane-title grow ellipsis">Document {String(d().id)}</span>
                <button class="icon-btn" title="Close" onClick={() => setDoc(undefined)}>
                  <IconX />
                </button>
              </div>
              <Show when={d().error}>
                <div class="err small">{d().error}</div>
              </Show>
              <Show when={d().body} fallback={<Show when={!d().error}>{<span class="spinner tiny" />}</Show>}>
                <JsonEditor value={pretty(d().body)} readOnly class="grow" />
              </Show>
            </div>
          )}
        </Show>
      </div>

      <Show when={area()}>
        {(a) => (
          <div class="row wrap map-area">
            <span class="pane-title">Filter for this area</span>
            <code class="grow ellipsis map-filter" title={areaFilter(a())}>
              {areaFilter(a())}
            </code>
            <Show when={areaCount()}>
              <span class="muted small">{areaCount()}</span>
            </Show>
            <button
              onClick={async () => {
                await copyText(areaFilter(a()));
                notify("success", "Filter copied");
              }}
            >
              Copy
            </button>
            <button class="primary" disabled={mode() === "sample"} onClick={() => setView({ kind: "index", uid: props.uid, tab: "documents", filter: areaFilter(a()) })}>
              Show in Documents
            </button>
            <button onClick={() => setArea(undefined)}>Clear</button>
          </div>
        )}
      </Show>

      <Show when={confirmFilterable() && !readOnly()}>
        <Confirm
          title="Make _geo filterable"
          message={
            <>
              Add <code>_geo</code> to <code>filterableAttributes</code>? Meilisearch re-indexes {props.uid}, which can take a while on large indexes.
            </>
          }
          confirmText="Make filterable"
          onClose={() => setConfirmFilterable(false)}
          onConfirm={makeFilterable}
        />
      </Show>
    </div>
  );
}
