import { Component, type ErrorInfo, type ReactNode } from "react";
import ErrorScreen from "./ErrorScreen";
import { reportRendererRuntimeError } from "../../common/runtime/reportRendererRuntimeError";

type AppRuntimeErrorBoundaryProps = {
  children: ReactNode;
};

type AppRuntimeErrorBoundaryState = {
  error: Error | null;
};

export class AppRuntimeErrorBoundary extends Component<
  AppRuntimeErrorBoundaryProps,
  AppRuntimeErrorBoundaryState
> {
  state: AppRuntimeErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    reportRendererRuntimeError({
      scope: "react.error-boundary",
      message: error.message,
      stack: `${error.stack || ""}\n${errorInfo.componentStack || ""}`.trim(),
    });
  }

  render() {
    if (this.state.error) {
      return <ErrorScreen error={this.state.error} />;
    }

    return this.props.children;
  }
}
