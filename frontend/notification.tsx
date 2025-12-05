/**
 * 通知弹窗独立入口
 * 这是一个轻量级的独立窗口，不包含主应用的路由、状态管理等
 */
import ReactDOM from "react-dom/client";
import NotificationWindow from "./pages/Notification";
import "./pages/Notification/styles.css";

console.log("[Notification] 入口文件加载");
console.log("[Notification] window.ipcRenderer:", !!window.ipcRenderer);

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
