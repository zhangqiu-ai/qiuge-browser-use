import type { Config } from "tailwindcss";
import { heroui } from "@heroui/react";

const config: Config = {
  content: [
    "./index.html",
    "./frontend/**/*.{js,ts,jsx,tsx}",
    "./node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  corePlugins: {
    preflight: false, // 避免与 Ant Design 冲突
  },
  darkMode: "class",
  plugins: [
    heroui({
      defaultTheme: "light",
      defaultExtendTheme: "light",
      layout: {
        radius: {
          small: "var(--radius-xs)",
          medium: "var(--radius-sm)",
          large: "var(--radius-md)",
        },
        borderWidth: {
          small: "1px",
          medium: "1px",
          large: "1px",
        },
        boxShadow: {
          small: "var(--shadow-soft)",
          medium: "var(--shadow-soft)",
          large: "var(--shadow-elevated)",
        },
      },
      themes: {
        // HeroUI 2.x parses theme colors at build time, so these values must
        // stay concrete and mirror frontend/styles/tokens.css.
        light: {
          colors: {
            background: "#eef3fb",
            foreground: "#0f172a",
            divider: "rgba(148, 163, 184, 0.22)",
            overlay: "rgba(15, 23, 42, 0.22)",
            focus: "rgba(37, 99, 235, 0.32)",
            content1: "#ffffff",
            content2: "#f6f8fc",
            content3: "#e7efff",
            content4: "#ffffff",
            default: {
              DEFAULT: "#f6f8fc",
              foreground: "#0f172a",
            },
            primary: {
              DEFAULT: "#2563eb",
              foreground: "#eff6ff",
            },
            success: {
              DEFAULT: "#059669",
              foreground: "#f0fdf4",
            },
            danger: {
              DEFAULT: "#dc2626",
              foreground: "#fff1f2",
            },
          },
        },
        dark: {
          colors: {
            background: "#09111f",
            foreground: "#e5eefb",
            divider: "rgba(148, 163, 184, 0.2)",
            overlay: "rgba(2, 6, 23, 0.52)",
            focus: "rgba(96, 165, 250, 0.34)",
            content1: "#111827",
            content2: "#0f172a",
            content3: "#172554",
            content4: "#111827",
            default: {
              DEFAULT: "#0f172a",
              foreground: "#e5eefb",
            },
            primary: {
              DEFAULT: "#60a5fa",
              foreground: "#eff6ff",
            },
            success: {
              DEFAULT: "#34d399",
              foreground: "#f0fdf4",
            },
            danger: {
              DEFAULT: "#f87171",
              foreground: "#fff1f2",
            },
          },
        },
      },
    }),
  ],
};

export default config;
