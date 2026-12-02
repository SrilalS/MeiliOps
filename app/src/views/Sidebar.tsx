import { Component, For, Show, createSignal } from "solid-js";
import { Dynamic } from "solid-js/web";
import { activeId, connect, connected, connections, indexes, keyManagement, openConnectionForm, readOnly, refreshIndexes, searchOnly, setView, view, View } from "../state/app";
import { formatNumber } from "../components/ui";
import CreateIndexDialog from "./CreateIndexDialog";
import { runningCount } from "../state/instances";
import { GatedOp, needs } from "../lib/compat";
import { hosted } from "../lib/hosted";
import {
  IconActivity,
  IconDatabase,
  IconExport,
  IconFlask,
  IconKey,
  IconLayers,
  IconLogs,
  IconMessages,
  IconOverview,
  IconPencil,
  IconPlus,
  IconRefresh,
  IconRules,
  IconSearch,
  IconServer,
  IconTasks,
  IconTerminal,
  IconWebhook,
} from "../components/icons";

/** `op`: the screen needs a Meilisearch version newer than the minimum. */
type NavItem = { kind: View["kind"]; label: string; icon: Component<{ class?: string }>; op?: GatedOp };
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Server",
    items: [
      { kind: "overview", label: "Overview", icon: IconOverview },
      { kind: "tasks", label: "Tasks", icon: IconTasks },
      { kind: "batches", label: "Batches", icon: IconLayers },
      { kind: "metrics", label: "Metrics", icon: IconActivity },
      { kind: "logs", label: "Logs", icon: IconLogs },
    ],
  },
  {
    group: "Search",
    items: [
      { kind: "multi-search", label: "Multi-search", icon: IconSearch },
      { kind: "search-rules", label: "Search rules", icon: IconRules, op: "POST /dynamic-search-rules" },
      { kind: "chats", label: "Chats", icon: IconMessages },
    ],
  },
  {
    group: "Admin",
    items: [
      { kind: "keys", label: "API keys", icon: IconKey },
      { kind: "webhooks", label: "Webhooks", icon: IconWebhook },
      { kind: "export", label: "Export", icon: IconExport },
      { kind: "experimental", label: "Experimental", icon: IconFlask },
      { kind: "console", label: "API console", icon: IconTerminal },
    ],
  },
];

/** Screens a read-only user can't use: Export only writes, and opening the log stream is a POST. */
const WRITE_ONLY: View["kind"][] = ["export", "logs"];
const shown = (n: NavItem) =>
  // A search-only key can use one screen.
  searchOnly() ? n.kind === "multi-search" : (n.kind !== "keys" || keyManagement()) && !(readOnly() && (n.kind === "keys" || WRITE_ONLY.includes(n.kind)));

export default function Sidebar() {
  const [filter, setFilter] = createSignal("");
  const [creating, setCreating] = createSignal(false);
  const filtered = () => indexes().filter((i) => i.uid.toLowerCase().includes(filter().toLowerCase()));

  return (
    <aside class="sidebar">
      {/* Disconnected: pick a connection here. Connected: the title bar switches connections. */}
      <Show when={!connected()}>
        <div class="sidebar-section">
          <div class="sidebar-title">
            <span>Connections</span>
            <Show when={!hosted}>
              <button class="icon-btn" title="New connection" onClick={() => openConnectionForm()}>
                <IconPlus />
              </button>
            </Show>
          </div>
          <For each={connections} fallback={<div class="muted small pad">No connections yet</div>}>
            {(c) => (
              <div class="nav-item conn-item" classList={{ active: activeId() === c.id }} onClick={() => connect(c.id)} title={c.url}>
                <span class="nav-icon">
                  <span class="dot" style={{ background: c.color }} />
                </span>
                <span class="grow ellipsis">{c.name}</span>
                <Show when={!hosted}>
                  <button
                    class="icon-btn subtle"
                    title="Edit connection"
                    onClick={(e) => {
                      e.stopPropagation();
                      openConnectionForm(c.id);
                    }}
                  >
                    <IconPencil />
                  </button>
                </Show>
              </div>
            )}
          </For>
          <Show when={!hosted}>
            <div class="nav-item" classList={{ active: view().kind === "instances" }} onClick={() => setView({ kind: "instances" })} title="Run Meilisearch on this computer">
              <IconServer class="nav-icon" />
              <span class="grow">Local instances</span>
              <Show when={runningCount() > 0}>
                <span class="pill status-succeeded">{runningCount()}</span>
              </Show>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={connected()}>
        <nav class="sidebar-section">
          <For each={NAV.filter((g) => g.items.some(shown))}>
            {(g) => (
              <>
                <div class="nav-group">{g.group}</div>
                {/* Hosted servers hide API keys unless they allow key management, and write-only screens from read-only users. */}
                <For each={g.items.filter(shown)}>
                  {(n) => (
                    <div
                      class="nav-item"
                      classList={{ active: view().kind === n.kind, muted: !!n.op && !!needs(n.op) }}
                      title={n.op && needs(n.op)}
                      onClick={() => setView({ kind: n.kind } as View)}
                    >
                      <Dynamic component={n.icon} class="nav-icon" />
                      <span class="grow ellipsis">{n.label}</span>
                    </div>
                  )}
                </For>
              </>
            )}
          </For>
        </nav>

        <Show when={searchOnly()}>
          <div class="sidebar-section">
            <div class="muted small pad">This connection's key can only search, so the other screens are hidden. To manage the server, edit the connection and use a key with more access.</div>
          </div>
        </Show>
        <div class="sidebar-section" style={{ display: searchOnly() ? "none" : undefined }}>
          <div class="sidebar-title">
            <span>
              Indexes <span class="count">{indexes().length}</span>
            </span>
            <span class="row gap-2">
              <button class="icon-btn" title="Refresh" onClick={refreshIndexes}>
                <IconRefresh />
              </button>
              <Show when={!readOnly()}>
                <button class="icon-btn" title="Create index" onClick={() => setCreating(true)}>
                  <IconPlus />
                </button>
              </Show>
            </span>
          </div>
          <Show when={indexes().length > 6}>
            <input class="sidebar-filter" placeholder="Filter indexes…" value={filter()} onInput={(e) => setFilter(e.currentTarget.value)} />
          </Show>
          <For each={filtered()} fallback={<div class="muted small pad">No indexes</div>}>
            {(i) => {
              const v = view();
              return (
                <div
                  class="nav-item"
                  classList={{ active: view().kind === "index" && (view() as { uid: string }).uid === i.uid }}
                  onClick={() => setView({ kind: "index", uid: i.uid, tab: v.kind === "index" ? v.tab : "documents" })}
                  title={i.uid}
                >
                  <IconDatabase class="nav-icon" />
                  <span class="grow ellipsis">{i.uid}</span>
                  <Show when={i.isIndexing}>
                    <span class="spinner tiny" title="Indexing" />
                  </Show>
                  <span class="nav-count">{formatNumber(i.numberOfDocuments)}</span>
                </div>
              );
            }}
          </For>
        </div>
      </Show>
      <Show when={creating() && !readOnly()}>
        <CreateIndexDialog onClose={() => setCreating(false)} />
      </Show>
    </aside>
  );
}
