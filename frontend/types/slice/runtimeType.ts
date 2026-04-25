export type RendererRuntimeErrorPayload = {
  scope: "window.error" | "window.unhandledrejection" | "react.error-boundary";
  message?: string;
  stack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  reason?: string;
};
