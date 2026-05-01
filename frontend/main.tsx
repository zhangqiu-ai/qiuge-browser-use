// 导入开源组件
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { App as AntApp } from "antd";
import "./index.css";
import "antd/dist/reset.css";
import "sonner/dist/styles.css";
import "./styles/tokens.css";
import "./styles/theme.css";
import "./styles/layout.css"; // Import layout CSS

// 导入自定义组件
import App from "./App";
import { i18n } from "./i18n";
import { AppRuntimeErrorBoundary, AuthGuard } from "./components";
import { installRendererRuntimeMonitoring } from "./common/runtime/reportRendererRuntimeError";

installRendererRuntimeMonitoring();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <I18nextProvider i18n={i18n}>
    <HashRouter>
      <AntApp>
        <AppRuntimeErrorBoundary>
          <AuthGuard>
            <App />
          </AuthGuard>
        </AppRuntimeErrorBoundary>
      </AntApp>
    </HashRouter>
  </I18nextProvider>,
);
