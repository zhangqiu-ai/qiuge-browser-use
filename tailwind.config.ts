import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./frontend/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {},
  },
  corePlugins: {
    preflight: false, // 避免与 Ant Design 冲突
  },
  darkMode: "class",
  plugins: [],
};

export default config;
