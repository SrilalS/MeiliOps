// Hosted build of instances.ts (see vite.config.ts). The local instance manager (native
// binaries, Docker/Podman, downloads from GitHub) is desktop-only, so the web bundle gets
// these no-ops instead of the real module. Only what the always-present screens import.
import type * as Desktop from "./instances";

export const runningCount: typeof Desktop.runningCount = () => 0;
export const loadInstances: typeof Desktop.loadInstances = async () => {};
export const stopAllInstances: typeof Desktop.stopAllInstances = async () => {};
export const stopAllOnExit: typeof Desktop.stopAllOnExit = async () => {};
