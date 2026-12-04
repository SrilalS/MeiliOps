// Sample data for the demo in compose.yaml: `products` (5,000), `stores` (4,000, with
// locations for the Map tab) and `cities` (20). Everything is generated here, nothing is
// downloaded. Does nothing if the server already has indexes.
const URL_ = process.env.MEILI_URL ?? "http://meilisearch:7700";
const KEY = process.env.MEILI_KEY ?? "";

const call = async (method, path, body) => {
  const res = await fetch(URL_ + path, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
};
const done = async (queued) => {
  for (;;) {
    const t = await call("GET", `/tasks/${queued.taskUid}`);
    if (t.status === "succeeded") return;
    if (t.status === "failed" || t.status === "canceled") throw new Error(t.error?.message ?? t.status);
    await new Promise((r) => setTimeout(r, 200));
  }
};

// Meilisearch may still be starting.
for (let i = 0; ; i++) {
  try {
    if ((await fetch(`${URL_}/health`)).ok) break;
  } catch {}
  if (i === 120) throw new Error(`Meilisearch at ${URL_} did not start`);
  await new Promise((r) => setTimeout(r, 500));
}
if ((await call("GET", "/indexes?limit=1")).total > 0) {
  console.log("The server already has indexes: nothing to do.");
  process.exit(0);
}

// The same numbers on every run.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rnd() * list.length)];
const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;

const CATEGORIES = {
  Audio: ["Headphones", "Earbuds", "Speaker", "Turntable", "Microphone", "Soundbar"],
  Computing: ["Laptop", "Keyboard", "Mouse", "Monitor", "Webcam", "Docking Station"],
  Kitchen: ["Kettle", "Blender", "Toaster", "Coffee Grinder", "Espresso Machine", "Air Fryer"],
  Outdoor: ["Tent", "Backpack", "Sleeping Bag", "Headlamp", "Water Bottle", "Camp Stove"],
  Home: ["Desk Lamp", "Bookshelf", "Office Chair", "Standing Desk", "Rug", "Wall Clock"],
  Fitness: ["Yoga Mat", "Dumbbell Set", "Running Shoes", "Jump Rope", "Foam Roller", "Bike Helmet"],
};
const BRANDS = ["Northwind", "Kestrel", "Lumen", "Halden", "Brightside", "Tessel", "Orchard", "Fjord", "Marlow", "Quill"];
const STYLES = ["Compact", "Wireless", "Classic", "Pro", "Ultralight", "Smart", "Portable", "Studio", "Everyday", "Heavy-Duty"];
const COLORS = ["black", "white", "slate", "forest green", "sand", "navy", "red", "silver"];
const PERKS = ["two-year warranty", "free returns", "recycled packaging", "repairable design", "ships in 24 hours", "made to order"];

const products = [];
for (let i = 1; i <= 5000; i++) {
  const category = pick(Object.keys(CATEGORIES));
  const kind = pick(CATEGORIES[category]);
  const brand = pick(BRANDS);
  const style = pick(STYLES);
  const color = pick(COLORS);
  products.push({
    id: i,
    name: `${brand} ${style} ${kind}`,
    brand,
    category,
    color,
    description: `${style} ${kind.toLowerCase()} in ${color} from ${brand}, with ${pick(PERKS)}.`,
    price: +(9 + rnd() * rnd() * 900).toFixed(2),
    rating: +(2.5 + rnd() * 2.5).toFixed(1),
    reviews: Math.floor(rnd() * rnd() * 4000),
    in_stock: rnd() > 0.15,
    tags: [style.toLowerCase(), color, ...(rnd() > 0.7 ? ["new"] : []), ...(rnd() > 0.85 ? ["sale"] : [])],
    released: new Date(Date.UTC(2021, 0, 1) + Math.floor(rnd() * 2100) * 86400000).toISOString().slice(0, 10),
  });
}

const CITIES = [
  ["Colombo", "Sri Lanka", 6.9271, 79.8612], ["Oslo", "Norway", 59.9139, 10.7522], ["London", "United Kingdom", 51.5074, -0.1278],
  ["New York", "United States", 40.7128, -74.006], ["San Francisco", "United States", 37.7749, -122.4194], ["Tokyo", "Japan", 35.6762, 139.6503],
  ["Sydney", "Australia", -33.8688, 151.2093], ["Sao Paulo", "Brazil", -23.5505, -46.6333], ["Cape Town", "South Africa", -33.9249, 18.4241],
  ["Nairobi", "Kenya", -1.2921, 36.8219], ["Mumbai", "India", 19.076, 72.8777], ["Singapore", "Singapore", 1.3521, 103.8198],
  ["Paris", "France", 48.8566, 2.3522], ["Berlin", "Germany", 52.52, 13.405], ["Cairo", "Egypt", 30.0444, 31.2357],
  ["Mexico City", "Mexico", 19.4326, -99.1332], ["Toronto", "Canada", 43.6532, -79.3832], ["Reykjavik", "Iceland", 64.1466, -21.9426],
  ["Auckland", "New Zealand", -36.8485, 174.7633], ["Kandy", "Sri Lanka", 7.2906, 80.6337],
];
const KINDS = ["Flagship", "Outlet", "Express", "Corner", "Market"];
const stores = [];
for (let i = 1; i <= 4000; i++) {
  const [city, country, lat, lng] = pick(CITIES);
  stores.push({
    id: i,
    name: `${city} ${KINDS[i % KINDS.length]} ${100 + (i % 900)}`,
    city,
    country,
    open: i % 7 !== 0,
    _geo: { lat: +(lat + gauss() * 0.35).toFixed(5), lng: +(lng + gauss() * 0.45).toFixed(5) },
  });
}
const cities = CITIES.map(([name, country, lat, lng], i) => ({ id: i + 1, name, country, _geo: { lat, lng } }));

await done(await call("POST", "/indexes/products/documents?primaryKey=id", products));
await done(
  await call("PATCH", "/indexes/products/settings", {
    filterableAttributes: ["brand", "category", "color", "in_stock", "price", "rating", "tags"],
    sortableAttributes: ["price", "rating", "released"],
    synonyms: { headphones: ["earbuds"], laptop: ["notebook"] },
  }),
);
await done(await call("POST", "/indexes/stores/documents?primaryKey=id", stores));
await done(await call("PATCH", "/indexes/stores/settings", { filterableAttributes: ["_geo", "city", "country", "open"] }));
await done(await call("POST", "/indexes/cities/documents?primaryKey=id", cities));
await done(await call("PATCH", "/indexes/cities/settings", { filterableAttributes: ["_geo", "country"] }));

const stats = await call("GET", "/stats");
console.log("Sample data loaded:", Object.entries(stats.indexes).map(([uid, s]) => `${uid} (${s.numberOfDocuments})`).join(", "));
