import { defineConfig } from "vite";
import path from "node:path";
import electron from "vite-plugin-electron/simple";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isWeb = mode === "web";

  const baseConfig = {
    base: "./",
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./frontend"),
      },
    },
    // 多入口点配置：主应用 + 通知弹窗
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, "index.html"),
          notification: path.resolve(__dirname, "notification.html"),
        },
      },
    },
  };

  // 默认包含 electron，除非明确指定 web 模式
  if (!isWeb) {
    return {
      ...baseConfig,
      plugins: [
        ...baseConfig.plugins,
        electron({
          main: {
            entry: "electron/main.ts",
            vite: {
              build: {
                rollupOptions: {
                  // ssh2 会在运行时按需尝试加载可选原生绑定 sshcrypto.node。
                  // 开发构建阶段必须将其外置，否则 Rollup 会直接解析 .node 文件并中断主进程热更新。
                  external: ["ssh2"],
                },
              },
              resolve: {
                alias: {
                  "@": path.resolve(__dirname, "./frontend"),
                },
              },
            },
          },
          preload: {
            input: path.join(__dirname, "electron/preload/index.ts"),
          },
          renderer: process.env.NODE_ENV === "test" ? undefined : {},
        }),
      ],
    };
  }

  return baseConfig;
});
