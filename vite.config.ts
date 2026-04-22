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
                  // ssh2-sftp-client 与 basic-ftp 在部分 Windows + bundler 模式下
                  // 也会出现主进程构建期解析失败。
                  // 这几个依赖都应保持运行时加载，避免 Rollup 在 Electron main
                  // 构建阶段误解析。
                  external: ["ssh2", "ssh2-sftp-client", "basic-ftp"],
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
