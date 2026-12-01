// Type-check only: nothing imports this file, so it is in no bundle.
//
// A module `X.ts` with a sibling `X.hosted.ts` has two implementations: the desktop one and
// the web one that the hosted build uses in its place (vite.config.ts). The web ones are
// written without importing the desktop ones, so they stand alone when the hosted source is
// exported on its own (tools/hosted-export). This file is what keeps the pairs from drifting:
// `npm run typecheck` fails here if a hosted export's type no longer fits the desktop one.

import type * as DesktopPlatform from "./platform";
import type * as HostedPlatform from "./platform.hosted";
import type * as DesktopInstances from "../state/instances";
import type * as HostedInstances from "../state/instances.hosted";
import type * as DesktopUpdater from "../state/updater";
import type * as HostedUpdater from "../state/updater.hosted";
import type DesktopConnectionForm from "../views/ConnectionForm";
import type HostedConnectionForm from "../views/ConnectionForm.hosted";
import type DesktopUpdateDialog from "../views/UpdateDialog";
import type HostedUpdateDialog from "../views/UpdateDialog.hosted";
import type DesktopInstancesView from "../views/instances/InstancesView";
import type HostedInstancesView from "../views/instances/InstancesView.hosted";

/**
 * The names a hosted module exports that the desktop one lacks, or whose value could not be
 * used where the desktop one is. `never` when the pair matches.
 */
type Mismatches<Hosted, Desktop> = { [K in keyof Hosted]: K extends keyof Desktop ? (Hosted[K] extends Desktop[K] ? never : K) : K }[keyof Hosted];
/** Compiles only for `never`; otherwise the error names the exports that don't fit. */
type None<T extends never> = T;
/** Compiles only when its argument is `true`. */
type Assert<T extends true> = T;

export type Checks = [
  None<Mismatches<typeof HostedPlatform, typeof DesktopPlatform>>,
  None<Mismatches<typeof HostedInstances, typeof DesktopInstances>>,
  // `availableUpdate` goes the other way round: the hosted module describes only the fields
  // the screens read, so the desktop's update object must fit that description.
  None<Mismatches<Omit<typeof HostedUpdater, "availableUpdate">, typeof DesktopUpdater>>,
  Assert<ReturnType<typeof DesktopUpdater.availableUpdate> extends ReturnType<typeof HostedUpdater.availableUpdate> ? true : false>,
  Assert<typeof HostedConnectionForm extends typeof DesktopConnectionForm ? true : false>,
  Assert<typeof HostedUpdateDialog extends typeof DesktopUpdateDialog ? true : false>,
  Assert<typeof HostedInstancesView extends typeof DesktopInstancesView ? true : false>,
];
