export type AppUpdateStatus =
  | "idle"
  | "checking"
  | "downloading"
  | "downloaded"
  | "not-available"
  | "error";

export interface AppUpdateState {
  status: AppUpdateStatus;
  currentVersion: string;
  latestVersion?: string;
  downloadedVersion?: string;
  lastCheckedAt?: string;
  errorMessage?: string;
  manual?: boolean;
}
