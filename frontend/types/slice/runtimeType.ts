export type RendererLogLevel = "debug" | "info" | "warn" | "error";

export type RendererLogScope =
  | "window.error"
  | "window.unhandledrejection"
  | "react.error-boundary"
  | "console"
  | "api"
  | "ipc"
  | "runtime";

export type RendererLogPayload = {
  level: RendererLogLevel;
  scope: RendererLogScope;
  message?: string;
  stack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  reason?: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
  url?: string;
};

export type RendererRuntimeErrorPayload = {
  scope: "window.error" | "window.unhandledrejection" | "react.error-boundary";
  message?: string;
  stack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  reason?: string;
} & Partial<Pick<RendererLogPayload, "metadata" | "timestamp" | "url">>;
