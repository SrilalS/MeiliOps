// What the connection's API key is allowed to do. Meilisearch has no "who am I" route, and it
// answers a key that lacks an action exactly like a wrong key (403 invalid_api_key), so the
// only way to tell a limited key from a bad one is to try a few harmless requests.

import { Meili, MeiliError } from "../api/meili";
import { hosted } from "./hosted";

/**
 * - `full`: nothing we checked was refused.
 * - `read`: it can list indexes but not change anything. Write controls are hidden.
 * - `search`: it can only search (the default search key, a tenant token). It can't even list
 *   indexes, so the app shows the search screen alone and the user names the indexes.
 */
export type Access = "full" | "read" | "search";

export interface Probe {
  /** Missing when the key may not read `/version`. Version checks then assume a current server. */
  version?: { pkgVersion: string; commitSha: string; commitDate: string };
  access: Access;
}

const refused = (e: unknown) => e instanceof MeiliError && (e.status === 401 || e.status === 403);

/** True when the server accepted the key for this call, whatever it then said about the request. */
async function allowed(call: () => Promise<unknown>): Promise<boolean> {
  try {
    await call();
    return true;
  } catch (e) {
    if (refused(e)) return false;
    // Any other answer from Meilisearch (a 400 for a deliberately empty request) came after the key check.
    if (e instanceof MeiliError) return true;
    throw e;
  }
}

/**
 * Connect-time check. Throws what `/version` threw when the key can't do anything at all, so a
 * wrong key still reads as a wrong key.
 */
export async function probeAccess(m: Meili, signal?: AbortSignal): Promise<Probe> {
  let version: Probe["version"];
  let versionError: unknown;
  try {
    version = await m.req("GET", "/version", { signal });
  } catch (e) {
    if (!refused(e)) throw e;
    versionError = e;
  }
  // Hosted mode: the server holds the key and decides who may write (state/app.ts, `readOnly`).
  if (hosted) {
    if (versionError) throw versionError;
    return { version, access: "full" };
  }
  // A key that manages keys is a master or admin key: no need to look further.
  if (version && (await allowed(() => m.req("GET", "/keys", { query: { limit: 1 }, signal })))) return { version, access: "full" };

  if (versionError && !(await allowed(() => m.req("GET", "/indexes", { query: { limit: 1 }, signal })))) {
    // Searching nothing is enough to show the key is valid for search.
    if (await allowed(() => m.req("POST", "/multi-search", { body: { queries: [] }, signal }))) return { access: "search" };
    throw versionError;
  }
  // Can it change anything? Creating an index with no name is refused for the key (403) before
  // it is refused for the request (400), and creates nothing either way.
  const writes = await allowed(() => m.req("POST", "/indexes", { body: {}, signal }));
  return { version, access: writes ? "full" : "read" };
}

/** One line for the connection form's test button. */
export function describeAccess(p: Probe): string {
  const v = p.version ? `Meilisearch ${p.version.pkgVersion}` : "version hidden from this key";
  if (p.access === "search") return `Connected with a search-only key (${v}). Only the search screen will be available.`;
  if (p.access === "read") return `Connected with a read-only key (${v}). You can browse and search, not change anything.`;
  return `available · ${v}`;
}
