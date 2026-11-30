// Hosted build of updater.ts (see vite.config.ts). The web app is updated by deploying a
// new image, so there is no in-app updater in the web bundle: nothing checks GitHub, and
// nothing can download or install anything.
import type * as Desktop from "./updater";

export type UpdateStatus = Desktop.UpdateStatus;

export const updateStatus: typeof Desktop.updateStatus = () => "idle";
export const availableUpdate: typeof Desktop.availableUpdate = () => undefined;
export const updateProgress: typeof Desktop.updateProgress = () => undefined;
export const autoCheck: typeof Desktop.autoCheck = () => false;
export const updateDialogOpen: typeof Desktop.updateDialogOpen = () => false;
export const appVersion: typeof Desktop.appVersion = () => "";
export const openUpdateDialog: typeof Desktop.openUpdateDialog = () => true;
export const closeUpdateDialog: typeof Desktop.closeUpdateDialog = () => false;
export const initUpdater: typeof Desktop.initUpdater = async () => {};
export const setAutoCheck: typeof Desktop.setAutoCheck = async () => {};
export const checkForUpdates: typeof Desktop.checkForUpdates = async () => {};
export const installUpdate: typeof Desktop.installUpdate = async () => {};
