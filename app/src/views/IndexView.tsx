import { Match, Suspense, Switch, createResource, lazy } from "solid-js";
import { IndexTab, api, indexes, setView, view } from "../state/app";
import { Spinner, Tabs, formatNumber } from "../components/ui";
import DocumentsTab from "./index/DocumentsTab";
import SearchTab from "./index/SearchTab";
import SettingsTab from "./index/SettingsTab";
import IndexOverviewTab from "./index/IndexOverviewTab";
import SchemaTab from "./index/SchemaTab";

// Loaded when first opened: the map and its land outline stay out of the main bundle.
const MapTab = lazy(() => import("./index/MapTab"));

const TABS: { id: IndexTab; label: string }[] = [
  { id: "documents", label: "Documents" },
  { id: "search", label: "Search" },
  { id: "schema", label: "Schema" },
  { id: "map", label: "Map" },
  { id: "settings", label: "Settings" },
  { id: "overview", label: "Index info" },
];

export default function IndexView(props: { uid: string }) {
  const tab = () => (view() as { tab: IndexTab }).tab ?? "documents";
  const filter = () => (view() as { filter?: string }).filter;
  const info = () => indexes().find((i) => i.uid === props.uid);
  // How many documents have `_geo`. The Map tab is only offered when some do, or when the
  // key may not read the index's stats and we can't tell.
  const [withGeo] = createResource(
    () => props.uid,
    (uid) =>
      api()
        .req<{ fieldDistribution?: Record<string, number> }>("GET", "/indexes/{index_uid}/stats", { path: { index_uid: uid } })
        .then((s) => s.fieldDistribution?._geo ?? 0)
        .catch(() => undefined),
  );
  const tabs = () => TABS.filter((t) => t.id !== "map" || tab() === "map" || withGeo.loading || withGeo() !== 0);

  return (
    <div class="page index-page">
      <div class="page-head">
        <h2>{props.uid}</h2>
        <span class="muted">
          {formatNumber(info()?.numberOfDocuments)} documents · primary key <code>{info()?.primaryKey ?? "—"}</code>
        </span>
      </div>
      <Tabs tabs={tabs()} value={tab()} onChange={(t) => setView({ kind: "index", uid: props.uid, tab: t })} />
      {/* Keyed on uid so every tab resets cleanly when switching indexes. */}
      <Switch>
        <Match when={tab() === "documents" && props.uid} keyed>
          {(uid) => <DocumentsTab uid={uid} initialFilter={filter()} />}
        </Match>
        <Match when={tab() === "search" && props.uid} keyed>
          {(uid) => <SearchTab uid={uid} />}
        </Match>
        <Match when={tab() === "schema" && props.uid} keyed>
          {(uid) => <SchemaTab uid={uid} />}
        </Match>
        <Match when={tab() === "map" && props.uid} keyed>
          {(uid) => (
            <Suspense fallback={<Spinner />}>
              <MapTab uid={uid} withGeo={withGeo.loading ? undefined : withGeo()} />
            </Suspense>
          )}
        </Match>
        <Match when={tab() === "settings" && props.uid} keyed>
          {(uid) => <SettingsTab uid={uid} />}
        </Match>
        <Match when={tab() === "overview" && props.uid} keyed>
          {(uid) => <IndexOverviewTab uid={uid} />}
        </Match>
      </Switch>
    </div>
  );
}
