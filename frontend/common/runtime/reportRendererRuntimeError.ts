import {
  installRendererConsoleLogForwarding,
  reportRendererRuntimeError as sendRendererRuntimeError,
} from "./rendererLogger";

export { reportRendererRuntimeError } from "./rendererLogger";

let isRendererRuntimeMonitoringInstalled = false;

export const installRendererRuntimeMonitoring = () => {
  if (isRendererRuntimeMonitoringInstalled || typeof window === "undefined") {
    return;
  }

  isRendererRuntimeMonitoringInstalled = true;
  installRendererConsoleLogForwarding();

  window.addEventListener("error", (event) => {
    sendRendererRuntimeError({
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

    sendRendererRuntimeError({
      scope: "window.unhandledrejection",
      message: "Unhandled promise rejection",
      reason,
      stack: event.reason instanceof Error ? event.reason.stack : undefined,
    });
  });
};
