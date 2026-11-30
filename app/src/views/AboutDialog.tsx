// About MeiliOps: what this is, which version is running and where, and where to get help.
// The same dialog serves the desktop app and hosted mode; opened from the title bar's menu.

import { For, Show, createSignal } from "solid-js";
import { Modal } from "../components/ui";
import { IconExternalLink } from "../components/icons";
import { hosted } from "../lib/hosted";
import { copyText, isTauri, openExternal } from "../lib/platform";
import { activeConnection, connected, hostedUser, notify, readOnly, server } from "../state/app";

const [open, setOpen] = createSignal(false);
export const aboutOpen = open;
export const openAbout = () => setOpen(true);

const REPO = "https://github.com/SrilalS/MeiliOps";
const LINKS = [
  { label: "Documentation", url: "https://srilals.github.io/MeiliOps/" },
  { label: "Source code", url: REPO },
  { label: `What's new in ${__APP_VERSION__}`, url: `${REPO}/releases/tag/v${__APP_VERSION__}` },
  { label: "Report a problem", url: `${REPO}/issues` },
  { label: "License (MIT)", url: `${REPO}/blob/main/LICENSE` },
];

const platformName = () => (/Windows/.test(navigator.userAgent) ? "Windows" : /Mac/.test(navigator.userAgent) ? "macOS" : "Linux");

export default function AboutDialog() {
  const mode = () => (hosted ? "Hosted (web)" : isTauri ? `Desktop app, ${platformName()}` : "Browser (development)");
  const meili = () => (connected() ? server().version?.pkgVersion : undefined);
  const details = () => {
    const rows: [string, string][] = [
      ["Version", `${__APP_VERSION__} (beta)`],
      ["Running as", mode()],
    ];
    if (hosted && hostedUser()) rows.push(["Signed in as", `${hostedUser()} (${readOnly() ? "read only" : "admin"})`]);
    if (meili()) rows.push(["Connected to", `${hosted ? `${activeConnection()?.name ?? "server"}, ` : ""}Meilisearch ${meili()}`]);
    return rows;
  };
  // What a bug report needs. No URLs, user names or keys.
  const copyDetails = async () => {
    await copyText(`MeiliOps ${__APP_VERSION__}\n${mode()}${meili() ? `\nMeilisearch ${meili()}` : ""}\n${navigator.userAgent}`);
    notify("success", "Copied. Paste it into your report.");
  };

  return (
    <Show when={open()}>
      <Modal
        title="About MeiliOps"
        onClose={() => setOpen(false)}
        actions={
          <>
            <button onClick={copyDetails}>Copy details</button>
            <button class="primary" onClick={() => setOpen(false)}>
              Close
            </button>
          </>
        }
      >
        <div class="about-head">
          <img src="icon.svg" alt="" />
          <div>
            <div class="about-name">MeiliOps</div>
            <div class="muted">The admin console for self-hosted Meilisearch.</div>
          </div>
        </div>
        <dl class="about-details">
          <For each={details()}>
            {([k, v]) => (
              <>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </>
            )}
          </For>
        </dl>
        <div class="about-links">
          <For each={LINKS}>
            {(l) => (
              // The desktop window can't navigate away: links open in the default browser.
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.preventDefault();
                  openExternal(l.url);
                }}
              >
                {l.label}
                <IconExternalLink />
              </a>
            )}
          </For>
        </div>
        <div class="muted small">MeiliOps is open source under the MIT license. It is an independent project, not affiliated with or endorsed by Meilisearch.</div>
      </Modal>
    </Show>
  );
}
