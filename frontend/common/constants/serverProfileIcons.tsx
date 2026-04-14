import type { CSSProperties, ReactNode } from "react";
import {
  ApiOutlined,
  AppstoreOutlined,
  CloudOutlined,
  DatabaseOutlined,
  DesktopOutlined,
  GlobalOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";

import type { ServerProfile } from "../../ipc/appIpc";

export type ServerProfileIconKey =
  | "desktop"
  | "global"
  | "cloud"
  | "database"
  | "api"
  | "shield"
  | "thunderbolt"
  | "appgrid";

export interface ServerProfileIconOption {
  key: ServerProfileIconKey;
  labelKey: string;
  accent: string;
  icon: ReactNode;
}

export const SERVER_PROFILE_ICON_OPTIONS: ServerProfileIconOption[] = [
  {
    key: "desktop",
    labelKey: "settingsPage.serverEntry.icons.desktop",
    accent: "#4f7cff",
    icon: <DesktopOutlined />,
  },
  {
    key: "global",
    labelKey: "settingsPage.serverEntry.icons.global",
    accent: "#2f7ef7",
    icon: <GlobalOutlined />,
  },
  {
    key: "cloud",
    labelKey: "settingsPage.serverEntry.icons.cloud",
    accent: "#4c9bff",
    icon: <CloudOutlined />,
  },
  {
    key: "database",
    labelKey: "settingsPage.serverEntry.icons.database",
    accent: "#7a7cff",
    icon: <DatabaseOutlined />,
  },
  {
    key: "api",
    labelKey: "settingsPage.serverEntry.icons.api",
    accent: "#0aa899",
    icon: <ApiOutlined />,
  },
  {
    key: "shield",
    labelKey: "settingsPage.serverEntry.icons.shield",
    accent: "#17a34a",
    icon: <SafetyCertificateOutlined />,
  },
  {
    key: "thunderbolt",
    labelKey: "settingsPage.serverEntry.icons.thunderbolt",
    accent: "#f59f0b",
    icon: <ThunderboltOutlined />,
  },
  {
    key: "appgrid",
    labelKey: "settingsPage.serverEntry.icons.appgrid",
    accent: "#8b5cf6",
    icon: <AppstoreOutlined />,
  },
];

const ICON_OPTION_MAP = new Map(
  SERVER_PROFILE_ICON_OPTIONS.map((option) => [option.key, option]),
);

export const getDefaultServerProfileIconKey = (
  mode: ServerProfile["mode"],
): ServerProfileIconKey => (mode === "local" ? "desktop" : "global");

export const getServerProfileIconOption = (
  iconKey: string | undefined,
  mode: ServerProfile["mode"] = "remote",
): ServerProfileIconOption => {
  const fallbackKey = getDefaultServerProfileIconKey(mode);
  return (
    ICON_OPTION_MAP.get((iconKey || fallbackKey) as ServerProfileIconKey) ||
    ICON_OPTION_MAP.get(fallbackKey)!
  );
};

export const getServerProfileIconStyle = (
  iconKey: string | undefined,
  mode: ServerProfile["mode"],
) =>
  ({
    "--workspace-chip-accent": getServerProfileIconOption(iconKey, mode).accent,
  }) as CSSProperties;
