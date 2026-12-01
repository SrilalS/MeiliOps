// The web (hosted) implementation of the updater state. The web app is updated by deploying a
// new image, so there is no in-app updater: nothing checks for releases, and nothing can
// download or install anything. Where a desktop implementation exists beside this file
// (updater.ts), the hosted build uses this one in its place.

export type UpdateStatus = "idle" | "checking" | "none" | "available" | "downloading" | "installing" | "error";

/** What the screens read from an available update. There never is one here. */
interface AvailableUpdate {
  version: string;
  date?: string;
  body?: string;
}

export const updateStatus = (): UpdateStatus => "idle";
export const availableUpdate = (): AvailableUpdate | undefined => undefined;
export const updateProgress = (): { done: number; total?: number } | undefined => undefined;
export const autoCheck = (): boolean => false;
export const updateDialogOpen = (): boolean => false;
export const appVersion = (): string => "";
export const openUpdateDialog = (): true => true;
export const closeUpdateDialog = (): false => false;
export async function initUpdater(): Promise<void> {}
export async function setAutoCheck(_on: boolean): Promise<void> {}
export async function checkForUpdates(_opts: { quiet?: boolean } = {}): Promise<void> {}
export async function installUpdate(): Promise<void> {}
