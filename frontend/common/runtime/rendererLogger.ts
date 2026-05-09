import config from "../../../config";
import type {
  RendererLogPayload,
  RendererRuntimeErrorPayload,
} from "../../types";

const {
  ipcKeys: { appKeys },
} = config;

const isProduction = import.meta.env.PROD;
let isReporting = false;

const originalConsole = {
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

const stringifyLogPart = (part: unknown): string => {
  if (part instanceof Error) {
    return part.stack || part.message;
  }

  if (typeof part === "string") {
    return part;
  }

  try {
    return JSON.stringify(part);
  } catch {
    return String(part);
  }
};

const sendRendererLog = (payload: RendererLogPayload) => {
  if (!window.ipcRenderer) {
    return;
  }

  try {
    window.ipcRenderer.send(appKeys.reportRendererLog, {
      ...payload,
      timestamp: payload.timestamp || new Date().toISOString(),
      url: payload.url || window.location.href,
    });
  } catch (error) {
    originalConsole.error("Failed to report renderer log:", error);
  }
};

export const rendererLogger = {
  warn(message: string, metadata?: Record<string, unknown>) {
    sendRendererLog({
      level: "warn",
      scope: "runtime",
      message,
      metadata,
    });
  },

  error(message: string, error?: unknown, metadata?: Record<string, unknown>) {
    sendRendererLog({
      level: "error",
      scope: "runtime",
      message,
      stack: error instanceof Error ? error.stack : undefined,
      reason: error instanceof Error ? error.message : undefined,
      metadata: {
        ...metadata,
        ...(error && !(error instanceof Error)
          ? { error: stringifyLogPart(error) }
          : {}),
      },
    });
  },

  infoTrace(message: string, metadata?: Record<string, unknown>) {
    sendRendererLog({
      level: "info",
      scope: "runtime",
      message,
      metadata,
    });
  },
};

export const reportRendererRuntimeError = (
  payload: RendererRuntimeErrorPayload,
) => {
  try {
    window.ipcRenderer?.send(appKeys.reportRendererRuntimeError, payload);
  } catch (error) {
    originalConsole.error("Failed to report renderer runtime error:", error);
  }
};

export const installRendererConsoleLogForwarding = () => {
  if (!isProduction || typeof window === "undefined") {
    return;
  }

  console.warn = (...args: unknown[]) => {
    originalConsole.warn(...args);
    if (isReporting) {
      return;
    }

    isReporting = true;
    try {
      sendRendererLog({
        level: "warn",
        scope: "console",
        message: args.map(stringifyLogPart).join(" "),
      });
    } finally {
      isReporting = false;
    }
  };

  console.error = (...args: unknown[]) => {
    originalConsole.error(...args);
    if (isReporting) {
      return;
    }

    isReporting = true;
    try {
      sendRendererLog({
        level: "error",
        scope: "console",
        message: args.map(stringifyLogPart).join(" "),
      });
    } finally {
      isReporting = false;
    }
  };
};
