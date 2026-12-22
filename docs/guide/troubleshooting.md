---
title: "Troubleshooting MeiliOps"
description: "Fixes for common problems: SmartScreen and Gatekeeper warnings, connection errors, invalid_api_key with limited keys, and what to include in a bug report."
---

# Troubleshooting

## Installing

**Windows says "Windows protected your PC".** Releases aren't code-signed yet, so SmartScreen doesn't recognise the publisher. Click **More info → Run anyway**.

**macOS says the app is damaged or can't be opened.** Same cause. Right-click MeiliOps in Applications and choose **Open**, or run:

```bash
xattr -dr com.apple.quarantine /Applications/MeiliOps.app
```

**Linux AppImage won't start.** Make it executable (`chmod +x MeiliOps_*.AppImage`). The deb and rpm packages pull in WebKitGTK 4.1; for the AppImage, install it from your distribution.

## Connecting

**"Can't reach http://…. Is Meilisearch running there?"** Nothing answered at that address. Check the URL and port, that Meilisearch is running, and that no firewall is in the way.

**"No response from … after 8 s."** Something accepted the connection but never answered, typically a wrong host or a firewall silently dropping traffic.

**`invalid_api_key` or `missing_authorization_header` when connecting.** The server has a master key and the connection's key is missing or wrong. Edit the connection, paste the key again and click **Test connection**. It doesn't have to be the master key: a [read-only or search-only key](./connections#limited-keys) connects too, and the test says which kind it is.

**A screen says the key isn't allowed to do this.** Meilisearch reports a key that lacks an action as `invalid_api_key`, the same as a wrong key. The connection's key is fine; it just doesn't include the action that screen needs. The other screens keep working. To use that one, connect with a key that has the action.

**The title bar says Read only or Search only.** That's what the connection's key allows. See [Limited keys](./connections#limited-keys).

## Features

**Metrics, Logs or live task updates say they're not enabled.** These are experimental features that Meilisearch only enables with a launch flag: `--experimental-enable-metrics`, `--experimental-enable-logs-route`, `--experimental-enable-tasks-streaming-route`. For [local instances](./local-instances), add them in the instance's launch flags.

**"feature_not_enabled" on Search rules, Chats, Edit with function, and similar.** These are runtime toggles: click **Open Experimental features** in the error and switch the feature on.

**A local instance won't start because the port is in use.** Another program is listening on that port. Pick another port in the instance settings (new instances default to a free one).

## Still stuck?

[Open an issue](https://github.com/SrilalS/MeiliOps/issues) and say what you see. To include your versions, open the **⋮** menu in the title bar → **About MeiliOps** → **Copy details**, and paste the result: it holds the MeiliOps version, how it's running, the Meilisearch version and your browser engine, and no URLs, names or keys.
