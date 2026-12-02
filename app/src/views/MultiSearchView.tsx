// Search across indexes. Two ways in: a search box with a list of indexes to tick (what most
// people want), or the raw `/multi-search` request body for anything the box doesn't cover.
// With a search-only key this is the only screen, and the user names the indexes: such a key
// can't list them.

import { For, Show, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import { activeId, api, indexes, searchOnly } from "../state/app";
import { errorMessage } from "../api/meili";
import JsonEditor from "../components/JsonEditor";
import { Tabs, formatNumber, pretty } from "../components/ui";
import { loadSetting, saveSetting } from "../lib/platform";
import { IconX } from "../components/icons";

type Hit = Record<string, unknown> & { _federation?: { indexUid: string; queriesPosition: number; weightedRankingScore?: number } };

/** Ticked by default: every index, up to this many. */
const DEFAULT_SELECTED = 20;
const MERGED_LIMIT = 30;
const PER_INDEX_LIMIT = 5;

// Federated queries take pagination only on `federation`; per-query weight goes in federationOptions.
const requestBody = (uids: string[], q: string, merged: boolean, forEditing = false) =>
  merged
    ? { federation: { limit: MERGED_LIMIT, offset: 0 }, queries: uids.map((indexUid) => ({ indexUid, q, ...(forEditing ? { federationOptions: { weight: 1 } } : {}) })) }
    : { queries: uids.map((indexUid) => ({ indexUid, q, limit: PER_INDEX_LIMIT })) };

export default function MultiSearchView() {
  const [mode, setMode] = createSignal<"search" | "request">("search");
  const [res, setRes] = createSignal<any>();
  const [err, setErr] = createSignal<string>();
  const [ms, setMs] = createSignal<number>();
  const [view, setView] = createSignal<"hits" | "raw">("hits");

  // ----- search box -----
  const [q, setQ] = createSignal("");
  const [merged, setMerged] = createSignal(true);
  /** Index names typed by the user, for keys that can't list indexes. Kept per connection. */
  const [typed, setTyped] = createSignal<string[]>([]);
  const [adding, setAdding] = createSignal("");
  /** The user's own choice of indexes. Until they make one, the first few are searched. */
  const [picked, setPicked] = createSignal<Set<string>>();
  const settingKey = `search.indexes.${activeId()}`;
  const known = () => (searchOnly() ? typed() : indexes().map((i) => i.uid));
  // Untouched: don't fan a first keystroke out to hundreds of indexes.
  const selected = () => (picked() ? known().filter((u) => picked()!.has(u)) : known().slice(0, DEFAULT_SELECTED));
  const isOn = (uid: string) => selected().includes(uid);
  const toggle = (uid: string) => {
    const next = new Set(selected());
    if (!next.delete(uid)) next.add(uid);
    setPicked(next);
  };
  const setAll = (on: boolean) => setPicked(new Set(on ? known() : []));

  onMount(async () => {
    if (searchOnly()) setTyped(await loadSetting<string[]>(settingKey, []));
  });
  const saveTyped = (list: string[]) => {
    setTyped(list);
    saveSetting(settingKey, list);
  };
  const addTyped = () => {
    const names = adding()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (names.length) saveTyped([...new Set([...typed(), ...names])]);
    // A name just added is one the user wants searched.
    if (picked()) setPicked(new Set([...picked()!, ...names]));
    setAdding("");
  };

  // ----- request editor -----
  const [federated, setFederated] = createSignal(true);
  const template = (fed: boolean) => {
    const uids = selected().slice(0, 2);
    return pretty(requestBody(uids.length ? uids : ["movies"], "", fed, true));
  };
  const [body, setBody] = createSignal("");
  const openRequest = (fromSearch: boolean) => {
    if (fromSearch) {
      setFederated(merged());
      setBody(pretty(requestBody(selected(), q(), merged(), true)));
    } else if (!body()) setBody(template(federated()));
    setMode("request");
  };

  let ctrl: AbortController | undefined;
  onCleanup(() => ctrl?.abort());
  const send = async (payload: unknown) => {
    ctrl?.abort();
    const mine = (ctrl = new AbortController());
    const t0 = performance.now();
    try {
      const r = await api().req("POST", "/multi-search", { body: payload, signal: mine.signal });
      if (mine.signal.aborted) return;
      setRes(r);
      setErr(undefined);
    } catch (e) {
      // Replaced by a newer keystroke.
      if (mine.signal.aborted) return;
      setErr(errorMessage(e));
    }
    setMs(Math.round(performance.now() - t0));
  };

  const runRequest = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(body());
    } catch (e) {
      return setErr(`Invalid JSON: ${(e as Error).message}`);
    }
    send(parsed);
  };

  // Search as you type, a beat after the last change.
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  createEffect(
    on([q, merged, () => selected().join("\n"), mode], () => {
      if (mode() !== "search") return;
      clearTimeout(timer);
      if (!selected().length) {
        ctrl?.abort();
        setRes(undefined);
        setErr(undefined);
        return;
      }
      timer = setTimeout(() => send(requestBody(selected(), q(), merged())), 180);
    }),
  );

  return (
    <div class="page">
      <div class="page-head">
        <h2>Multi-search</h2>
        <span class="muted small">Search several indexes at once, as one ranked list or index by index.</span>
        <span class="grow" />
        <Tabs
          tabs={[
            { id: "search", label: "Search" },
            { id: "request", label: "Request" },
          ]}
          value={mode()}
          onChange={(v) => (v === "request" ? openRequest(false) : setMode("search"))}
        />
      </div>
      <div class="split">
        <Show
          when={mode() === "search"}
          fallback={
            <div class="console-pane">
              <div class="row">
                <span class="pane-title grow">Request body</span>
                <Tabs
                  tabs={[
                    { id: "fed", label: "Federated" },
                    { id: "multi", label: "Separate results" },
                  ]}
                  value={federated() ? "fed" : "multi"}
                  onChange={(v) => {
                    setFederated(v === "fed");
                    setBody(template(v === "fed"));
                    setRes(undefined);
                  }}
                />
              </div>
              <JsonEditor value={body()} onChange={setBody} onSubmit={runRequest} class="grow" />
              <div class="row">
                <button class="primary" onClick={runRequest}>
                  Run (Ctrl+Enter)
                </button>
                <Status err={err()} ms={ms()} />
              </div>
            </div>
          }
        >
          <div class="console-pane msearch-side">
            <input type="search" class="msearch-box" placeholder="Search…" value={q()} onInput={(e) => setQ(e.currentTarget.value)} autofocus />
            <div class="row">
              <span class="pane-title grow">
                Indexes{" "}
                <span class="muted">
                  {selected().length} of {known().length}
                </span>
              </span>
              <button class="link" onClick={() => setAll(true)}>
                All
              </button>
              <button class="link" onClick={() => setAll(false)}>
                None
              </button>
            </div>
            <Show when={searchOnly()}>
              <form
                class="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTyped();
                }}
              >
                <input class="grow" placeholder="Index name" value={adding()} onInput={(e) => setAdding(e.currentTarget.value)} />
                <button type="submit" disabled={!adding().trim()}>
                  Add
                </button>
              </form>
              <Show when={!typed().length}>
                <div class="muted small">This key can search but can't list indexes. Add the names of the indexes it may search.</div>
              </Show>
            </Show>
            <div class="scroll-pane msearch-indexes">
              <For each={known()} fallback={searchOnly() ? undefined : <div class="muted small pad">This server has no indexes yet.</div>}>
                {(uid) => (
                  <label class="check msearch-index">
                    <input type="checkbox" checked={isOn(uid)} onChange={() => toggle(uid)} />
                    <span class="grow ellipsis" title={uid}>
                      {uid}
                    </span>
                    <Show
                      when={searchOnly()}
                      fallback={<span class="nav-count">{formatNumber(indexes().find((i) => i.uid === uid)?.numberOfDocuments)}</span>}
                    >
                      <button
                        class="icon-btn subtle"
                        title="Remove from this list"
                        onClick={(e) => {
                          e.preventDefault();
                          saveTyped(typed().filter((u) => u !== uid));
                        }}
                      >
                        <IconX />
                      </button>
                    </Show>
                  </label>
                )}
              </For>
            </div>
            <label class="inline-label" title="Off: the best few hits from each index, shown index by index.">
              <input type="checkbox" checked={merged()} onChange={(e) => setMerged(e.currentTarget.checked)} />
              One ranked list across indexes
            </label>
            <div class="row">
              <button onClick={() => openRequest(true)} disabled={!selected().length} title="Open this search as a request body you can edit: filters, weights, facets">
                Edit as request
              </button>
              <Status err={err()} ms={ms()} />
            </div>
          </div>
        </Show>
        <div class="console-pane">
          <div class="row">
            <span class="pane-title grow">
              Results
              <Show when={res()?.hits}>
                {" "}
                <span class="muted">
                  {formatNumber(res().estimatedTotalHits ?? res().totalHits)} hits · {res().processingTimeMs} ms
                </span>
              </Show>
            </span>
            <Tabs
              tabs={[
                { id: "hits", label: "Hits" },
                { id: "raw", label: "Raw" },
              ]}
              value={view()}
              onChange={setView}
            />
          </div>
          <Show when={view() === "hits"} fallback={<JsonEditor value={pretty(res() ?? {})} readOnly class="grow" />}>
            <div class="scroll-pane">
              <Show when={mode() === "search" && !selected().length}>
                <div class="muted pad">{known().length ? "Tick at least one index to search." : searchOnly() ? "Add an index name to start searching." : "Nothing to search yet."}</div>
              </Show>
              <Show when={res()?.hits}>
                <HitList hits={res().hits} empty="No hits." />
              </Show>
              <Show when={res()?.results}>
                <For each={res().results as any[]}>
                  {(r) => (
                    <div class="result-group">
                      <div class="facet-title">
                        {r.indexUid}{" "}
                        <span class="muted small">
                          · {formatNumber(r.estimatedTotalHits ?? r.totalHits)} hits · {r.processingTimeMs} ms
                        </span>
                      </div>
                      <HitList hits={r.hits} empty="No hits in this index." />
                    </div>
                  )}
                </For>
              </Show>
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
}

function Status(props: { err?: string; ms?: number }) {
  return (
    <>
      <Show when={props.err}>
        <span class="err">{props.err}</span>
      </Show>
      <Show when={props.ms !== undefined && !props.err}>
        <span class="muted small">{props.ms} ms round trip</span>
      </Show>
    </>
  );
}

function HitList(props: { hits: Hit[]; empty: string }) {
  return (
    <For each={props.hits} fallback={<div class="muted small pad">{props.empty}</div>}>
      {(h) => (
        <details class="hit msearch-hit">
          <summary>
            <Show when={h._federation}>
              <span class="pill">{h._federation!.indexUid}</span>
              <Show when={h._federation!.weightedRankingScore !== undefined}>
                <span class="pill score">{h._federation!.weightedRankingScore!.toFixed(4)}</span>
              </Show>
            </Show>
            <span class="ellipsis">{summarize(h)}</span>
          </summary>
          <pre class="msearch-doc">{pretty(fieldsOf(h))}</pre>
        </details>
      )}
    </For>
  );
}

/** The document itself, without what the search added to it. */
function fieldsOf(h: Hit) {
  const { _federation, _rankingScore, _formatted, ...rest } = h as any;
  return rest;
}

function summarize(h: Hit) {
  const rest = fieldsOf(h);
  const title = rest.title ?? rest.name;
  return title ? String(title) : JSON.stringify(rest).slice(0, 160);
}
