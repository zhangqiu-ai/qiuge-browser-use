import config from "../../../config";
import type { RendererRuntimeErrorPayload } from "../../types";

const {
  ipcKeys: { appKeys },
} = config;

export const reportRendererRuntimeError = (
  payload: RendererRuntimeErrorPayload,
) => {
  try {
    window.ipcRenderer?.send(appKeys.reportRendererRuntimeError, payload);
  } catch (error) {
    console.error("Failed to report renderer runtime error:", error);
  }
};

let isRendererRuntimeMonitoringInstalled = false;

export const installRendererRuntimeMonitoring = () => {
  if (isRendererRuntimeMonitoringInstalled || typeof window === "undefined") {
    return;
  }

  isRendererRuntimeMonitoringInstalled = true;

  window.addEventListener("error", (event) => {
    reportRendererRuntimeError({
      scope: "window.error",
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    let reason = "Unknown rejection reason";

    if (event.reason instanceof Error) {
      reason = event.reason.message;
    } else if (typeof event.reason === "string") {
      reason = event.reason;
    } else {
      try {
        reason = JSON.stringify(event.reason);
      } catch {
        reason = String(event.reason);
      }
    }

    reportRendererRuntimeError({
      scope: "window.unhandledrejection",
      message: "Unhandled promise rejection",
      reason,
      stack: event.reason instanceof Error ? event.reason.stack : undefined,
    });
  });
};
