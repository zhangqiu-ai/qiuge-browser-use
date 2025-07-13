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
