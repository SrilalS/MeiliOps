// The web (hosted) implementation of the local instance state. Running Meilisearch locally
// (native binaries, Docker/Podman, downloads from GitHub) is a desktop feature, so the web app
// has only these no-ops, for the screens that exist in both. Where a desktop implementation
// exists beside this file (instances.ts), the hosted build uses this one in its place.

export const runningCount = (): number => 0;
export async function loadInstances(): Promise<void> {}
export async function stopAllInstances(): Promise<void> {}
export async function stopAllOnExit(): Promise<void> {}
