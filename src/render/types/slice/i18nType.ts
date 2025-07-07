import enUS from "antd/locale/en_US";
import zhCN from "antd/locale/zh_CN";

export const locales = {
  "en-US": { antd: enUS },
  "zh-CN": { antd: zhCN },
} as const;

export type LocaleType = keyof typeof locales;
