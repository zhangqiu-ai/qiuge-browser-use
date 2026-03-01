/**
 * 通知弹窗独立入口
 * 这是一个轻量级的独立窗口，不包含主应用的路由、状态管理等
 */
import ReactDOM from "react-dom/client";
import NotificationWindow from "./pages/Notification";
import "./pages/Notification/styles.css";

console.log("[Notification] 入口文件加载");
console.log("[Notification] window.ipcRenderer:", !!window.ipcRenderer);

// #region agent log
window.addEventListener("error", (event) => {
  fetch("http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Debug-Session-Id": "3324eb",
    },
    body: JSON.stringify({
      sessionId: "3324eb",
      runId: "pre-fix",
      hypothesisId: "H6",
      location: "frontend/notification.tsx:window.error",
      message: "notification renderer runtime error",
      data: {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
      timestamp: Date.now(),
    }),
  }).catch(() => {});
});
// #endregion

// #region agent log
window.addEventListener("unhandledrejection", (event) => {
  fetch("http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Debug-Session-Id": "3324eb",
    },
    body: JSON.stringify({
      sessionId: "3324eb",
      runId: "pre-fix",
      hypothesisId: "H6",
      location: "frontend/notification.tsx:window.unhandledrejection",
      message: "notification renderer unhandled rejection",
      data: {
        reason:
          typeof event.reason === "string"
            ? event.reason
            : String(event.reason),
      },
      timestamp: Date.now(),
    }),
  }).catch(() => {});
});
// #endregion

// 最小化的样式重置
const styleReset = document.createElement("style");
styleReset.textContent = `
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }
  html, body, #root {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent;
  }
`;
document.head.appendChild(styleReset);

const root = document.getElementById("root");
console.log("[Notification] root 元素:", !!root);

if (root) {
  ReactDOM.createRoot(root).render(<NotificationWindow />);
  console.log("[Notification] React 渲染完成");
}
