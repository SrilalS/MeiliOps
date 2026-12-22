// Tells IndexNow (Bing, Yandex, Seznam, Naver and others; not Google) which pages of the docs
// site changed, so they are crawled the same day. Run by .github/workflows/docs.yml after a deploy.
//
//   node .github/scripts/indexnow.mjs [--dry-run]
//
//   BEFORE, AFTER   the commits the push moved main between: the pages whose source changed
//                   between them are sent
//   NOTIFY_ALL      "true": send every page in the live sitemap (a manual run, to seed the index)
//
// Only changed pages are sent, because the protocol asks for that. A change under
// docs/.vitepress/ (titles, head tags, theme) can alter every page, so it sends them all.
//
// The key is not a secret. It is a public file on the site, docs/public/<KEY>.txt, which proves
// that whoever notifies controls the site. Because that file is served under /MeiliOps/, it can
// only vouch for URLs under /MeiliOps/, which is all this site is.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const SITE = "https://srilals.github.io/MeiliOps/";
const KEY = "777b36beac3fcbff05c4c936aa923aa5";
const KEY_URL = `${SITE}${KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";

const dryRun = process.argv.includes("--dry-run");
const { BEFORE = "", AFTER = "HEAD", NOTIFY_ALL = "" } = process.env;

const keyFile = new URL(`../../docs/public/${KEY}.txt`, import.meta.url);
if (!existsSync(keyFile) || readFileSync(keyFile, "utf8").trim() !== KEY) throw new Error(`docs/public/${KEY}.txt must exist and contain the key`);

/** docs/guide/map.md → <site>guide/map; docs/notes/index.md → <site>notes/ (the site uses clean URLs). */
const pageUrl = (file) => SITE + file.replace(/^docs\//, "").replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "");

async function sitemapUrls() {
  const res = await fetch(`${SITE}sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap.xml: HTTP ${res.status}`);
  return [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

async function changedUrls() {
  if (NOTIFY_ALL === "true") return sitemapUrls();
  // A first push to a branch has no "before" (all zeros); a manual run has none either.
  if (!/^[0-9a-f]{40}$/.test(BEFORE) || /^0+$/.test(BEFORE)) return [];
  const files = execFileSync("git", ["diff", "--name-only", BEFORE, AFTER, "--", "docs"], { encoding: "utf8" }).split("\n").filter(Boolean);
  if (files.some((f) => f.startsWith("docs/.vitepress/"))) return sitemapUrls();
  // Deleted pages are included on purpose: the protocol wants to hear about those too.
  return files.filter((f) => f.endsWith(".md")).map(pageUrl);
}

async function send(urlList) {
  // GitHub Pages can take a minute to serve a new deploy, and the key file has to be there first.
  for (let i = 0; ; i++) {
    const res = await fetch(KEY_URL).catch(() => undefined);
    if (res?.ok && (await res.text()).trim() === KEY) break;
    if (i === 12) throw new Error(`${KEY_URL} is not being served`);
    await new Promise((r) => setTimeout(r, 10_000));
  }
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: KEY_URL, urlList }),
  });
  // 200: accepted. 202: accepted, the key file is still being checked.
  if (res.status !== 200 && res.status !== 202) throw new Error(`IndexNow answered HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  console.log(`IndexNow: accepted (HTTP ${res.status}).`);
}

// No process.exit() below: on Windows, exiting straight after a fetch crashes Node.
const urlList = [...new Set(await changedUrls())].filter((u) => u.startsWith(SITE));
if (!urlList.length) console.log("IndexNow: no pages changed, nothing to send.");
else {
  console.log(`IndexNow: ${urlList.length} page(s)\n  ${urlList.join("\n  ")}`);
  if (!dryRun) await send(urlList);
}
