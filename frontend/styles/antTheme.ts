import { theme, type ThemeConfig } from "antd";

interface AppPalette {
  appBg: string;
  surface1: string;
  surface2: string;
  surface3: string;
  surfaceOverlay: string;
  borderDefault: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  danger: string;
  success: string;
  focusRing: string;
  shadowSoft: string;
  shadowElevated: string;
}

const LIGHT_PALETTE: AppPalette = {
  appBg: "#ffffff",
  surface1: "#ffffff",
  surface2: "#f7f7f7",
  surface3: "#f1f1f1",
  surfaceOverlay: "#ffffff",
  borderDefault: "#e5e7eb",
  textPrimary: "#000000",
  textSecondary: "#666666",
  textMuted: "#8f8f8f",
  accent: "#000000",
  accentHover: "#333333",
  danger: "#dc2626",
  success: "#059669",
  focusRing: "rgba(0, 0, 0, 0.18)",
  shadowSoft:
    "rgba(0, 0, 0, 0.02) 0px 4px 6px 0px, rgba(0, 0, 0, 0.05) 0px 0px 2px 0px",
  shadowElevated: "0 18px 48px rgba(0, 0, 0, 0.12)",
};

const DARK_PALETTE: AppPalette = {
  appBg: "#09111f",
  surface1: "#111827",
  surface2: "#0f172a",
  surface3: "#172554",
  surfaceOverlay: "#111827",
  borderDefault: "rgba(148, 163, 184, 0.2)",
  textPrimary: "#e5eefb",
  textSecondary: "#cbd5e1",
  textMuted: "#94a3b8",
  accent: "#60a5fa",
  accentHover: "#93c5fd",
  danger: "#f87171",
  success: "#34d399",
  focusRing: "rgba(96, 165, 250, 0.34)",
  shadowSoft: "0 16px 38px rgba(2, 6, 23, 0.36)",
  shadowElevated: "0 28px 70px rgba(2, 6, 23, 0.52)",
};

export const getAppThemeConfig = (isDarkMode: boolean): ThemeConfig =>
  (() => {
    const palette = isDarkMode ? DARK_PALETTE : LIGHT_PALETTE;

    return {
      algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
      token: {
        colorPrimary: palette.accent,
        colorSuccess: palette.success,
        colorError: palette.danger,
        colorText: palette.textPrimary,
        colorTextSecondary: palette.textSecondary,
        colorTextTertiary: palette.textMuted,
        colorBorder: palette.borderDefault,
        colorBorderSecondary: palette.borderDefault,
        colorBgBase: palette.surface1,
        colorBgContainer: palette.surface1,
        colorBgElevated: palette.surfaceOverlay,
        colorBgLayout: palette.appBg,
        colorFillAlter: palette.surface2,
        colorFillSecondary: palette.surface2,
        colorFillTertiary: palette.surface3,
        colorSplit: palette.borderDefault,
        controlItemBgActive: palette.surface3,
        controlItemBgActiveHover: palette.surface3,
        controlItemBgHover: palette.surface2,
        controlOutline: palette.focusRing,
        boxShadow: palette.shadowSoft,
        boxShadowSecondary: palette.shadowElevated,
        borderRadius: 8,
        borderRadiusLG: 8,
        borderRadiusSM: 6,
      },
      components: {
        Layout: {
          bodyBg: palette.appBg,
          siderBg: palette.surface1,
          headerBg: palette.surface1,
          triggerBg: palette.surface1,
          triggerColor: palette.textPrimary,
        },
        Menu: {
          itemBg: "transparent",
          subMenuItemBg: "transparent",
          popupBg: palette.surfaceOverlay,
          itemColor: palette.textSecondary,
          itemHoverColor: palette.textPrimary,
          itemHoverBg: palette.surface2,
          itemSelectedColor: palette.accent,
          itemSelectedBg: palette.surface3,
          itemActiveBg: palette.surface3,
          activeBarBorderWidth: 0,
          darkItemBg: "transparent",
          darkSubMenuItemBg: "transparent",
          darkPopupBg: palette.surfaceOverlay,
          darkItemColor: palette.textSecondary,
          darkItemHoverColor: palette.textPrimary,
          darkItemHoverBg: palette.surface2,
          darkItemSelectedColor: palette.accent,
          darkItemSelectedBg: palette.surface3,
          darkItemActiveBg: palette.surface3,
        },
        Card: {
          colorBgContainer: palette.surface1,
        },
        Modal: {
          contentBg: palette.surfaceOverlay,
          headerBg: "transparent",
          footerBg: "transparent",
        },
        Drawer: {
          colorBgElevated: palette.surfaceOverlay,
        },
        Table: {
          headerBg: palette.surface2,
          headerColor: palette.textPrimary,
          rowHoverBg: palette.surface2,
          borderColor: palette.borderDefault,
          headerSplitColor: palette.borderDefault,
          colorBgContainer: palette.surface1,
          footerBg: "transparent",
        },
        Descriptions: {
          labelBg: palette.surface2,
        },
        Tabs: {
          itemColor: palette.textSecondary,
          itemHoverColor: palette.textPrimary,
          itemSelectedColor: palette.accent,
          inkBarColor: palette.accent,
        },
        Pagination: {
          itemBg: "transparent",
          itemActiveBg: palette.surface3,
          itemInputBg: palette.surface1,
        },
        Button: {
          defaultBg: palette.surface1,
          defaultBorderColor: palette.borderDefault,
          defaultColor: palette.textPrimary,
          defaultHoverBg: palette.surface2,
          defaultHoverBorderColor: palette.borderDefault,
          defaultHoverColor: palette.textPrimary,
          defaultActiveBg: palette.surface2,
          defaultActiveBorderColor: palette.accent,
          defaultActiveColor: palette.textPrimary,
          defaultShadow: "none",
          primaryShadow: "none",
          dangerShadow: "none",
          colorTextLightSolid: "#ffffff",
        },
        Input: {
          activeBg: palette.surface1,
          hoverBorderColor: palette.accentHover,
          activeBorderColor: palette.accent,
        },
        Select: {
          optionSelectedBg: palette.surface3,
          optionActiveBg: palette.surface2,
        },
        Tag: {
          defaultBg: palette.surface2,
          defaultColor: palette.textSecondary,
          colorBorder: palette.borderDefault,
        },
      },
    } as ThemeConfig;
  })();
