// 导入开源组件
import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useTranslation } from "react-i18next";
import { ConfigProvider } from "antd";
import { HeroUIProvider } from "@heroui/react";
import { Toaster } from "sonner";
import {
  useRoutes,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

// 导入自定义组件
import {
  AppUpdateConfirmDialog,
  MainLayout,
  ErrorScreen,
} from "./components";
import {
  useAppUpdate,
  useInitApp,
  useInitAuth,
  useInitSettings,
} from "./hooks";
import {
  useAuthStore,
  useBackendServerStore,
  useSettingsStore,
  useGlobalStore,
} from "./stores";
import {
  routes,
  findRouteMatchByPathname,
  getRouteObjects,
  filterRoutesByAllowedRouteKeys,
  getFirstAccessiblePath,
} from "./router";
import config from "../config";
import { useJobTaskSocket } from "./hooks/slice/useJobTaskSocket";
import { getAppThemeConfig } from "./styles/antTheme";

const App = () => {
  const { i18n, t } = useTranslation();

  // Use settings from the settings store
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const language = useSettingsStore((state) => state.language);

  // 初始化运行环境
  const initRuntimeEnv = useGlobalStore((state) => state.initRuntimeEnv);
  useEffect(() => {
    initRuntimeEnv();
  }, [initRuntimeEnv]);
  useAppUpdate();

  // 初始化设置
  const { isLoading: isLoadingSettings, error: settingsError } =
    useInitSettings();
  const {
    isInitialized: isAuthInitialized,
    isLoading: isLoadingAuth,
    error: authError,
  } = useInitAuth();

  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const userInfo = useAuthStore((state) => state.userInfo);
  const getUserInfo = useAuthStore((state) => state.getUserInfo);
  const refreshCloudSession = useAuthStore(
    (state) => state.refreshCloudSession,
  );
  const activeServerProfileId = useBackendServerStore(
    (state) => state.activeServerProfileId,
  );
  const location = useLocation();
  const navigate = useNavigate();
  const requireAuth = config.appConfig.requireAuth;

  // 基于用户权限过滤路由
  const permissionFilteredRoutes = filterRoutesByAllowedRouteKeys(
    routes,
    userInfo?.allowed_route_keys || [],
    userInfo?.permissions || [],
    userInfo?.is_admin,
    userInfo?.is_superuser,
  );
  const authenticatedHomePath =
    getFirstAccessiblePath(permissionFilteredRoutes) ||
    (requireAuth
      ? isLoggedIn && userInfo
        ? config.routeKeys.dashboard.path
        : config.routeKeys.auth.path
      : config.routeKeys.dashboard.path);

  // 构建路由元素，根据 requireAuth 配置处理路由重定向
  const routeObjects = [
    ...getRouteObjects(permissionFilteredRoutes),
    {
      path: "/",
      element: requireAuth ? (
        isLoggedIn ? (
          <Navigate to={authenticatedHomePath} replace />
        ) : (
          <Navigate to={config.routeKeys.auth.path} replace />
        )
      ) : (
        <Navigate to={authenticatedHomePath} replace />
      ),
    },
    {
      path: "*",
      element: (
        <Navigate
          to={
            requireAuth && !isLoggedIn
              ? config.routeKeys.auth.path
              : authenticatedHomePath
          }
          replace
        />
      ),
    },
  ];

  const element = useRoutes(routeObjects, location);
  const contentRouteMatch = findRouteMatchByPathname(
    permissionFilteredRoutes,
    location.pathname,
  );
  const contentResetKey =
    (contentRouteMatch?.route.navScope || "workspace") === "workspace"
      ? `${activeServerProfileId}:${location.pathname}`
      : location.pathname;
  useInitApp();

  // 初始化任务通知WS
  useJobTaskSocket();

  const lastPrivilegeRefreshAt = useRef(0);
  const lastCloudRefreshAt = useRef(0);

  // 合并错误和加载状态
  const error = authError || settingsError;
  const isBootstrapping =
    isLoadingSettings || isLoadingAuth || !isAuthInitialized;

  useEffect(() => {
    const isPrivilegedUser = !!userInfo?.is_admin || !!userInfo?.is_superuser;
    if (!requireAuth || !isLoggedIn || !isPrivilegedUser) {
      return;
    }

    const refreshPrivilegedSession = () => {
      const now = Date.now();
      if (now - lastPrivilegeRefreshAt.current < 5000) {
        return;
      }

      lastPrivilegeRefreshAt.current = now;
      void getUserInfo({ silent: true });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshPrivilegedSession();
      }
    };

    refreshPrivilegedSession();
    window.addEventListener("focus", refreshPrivilegedSession);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", refreshPrivilegedSession);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    getUserInfo,
    isLoggedIn,
    requireAuth,
    userInfo?.id,
    userInfo?.is_admin,
    userInfo?.is_superuser,
  ]);

  useEffect(() => {
    if (!requireAuth || !isLoggedIn || userInfo?.identity_source !== "cloud") {
      return;
    }

    const refreshCloudEntitlement = () => {
      const now = Date.now();
      if (now - lastCloudRefreshAt.current < 30000) {
        return;
      }

      lastCloudRefreshAt.current = now;
      void refreshCloudSession();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshCloudEntitlement();
      }
    };

    refreshCloudEntitlement();
    window.addEventListener("focus", refreshCloudEntitlement);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", refreshCloudEntitlement);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    isLoggedIn,
    refreshCloudSession,
    requireAuth,
    userInfo?.id,
    userInfo?.identity_source,
  ]);

  useEffect(() => {
    // 监听语言变化
    i18n.changeLanguage(language);
  }, [language, i18n]);

  useEffect(() => {
    const root = document.documentElement;
    const themeMode = isDarkMode ? "dark" : "light";

    root.setAttribute("data-theme", themeMode);
    root.classList.toggle("light", !isDarkMode);
    root.classList.toggle("dark", isDarkMode);
    root.style.colorScheme = themeMode;
  }, [isDarkMode]);

  const appThemeConfig = useMemo(
    () => getAppThemeConfig(isDarkMode),
    [isDarkMode],
  );
  const renderWithProviders = (children: ReactNode) => (
    <HeroUIProvider
      locale={language}
      navigate={(path) => navigate(String(path))}
      reducedMotion="user"
    >
      <Toaster
        theme={isDarkMode ? "dark" : "light"}
        position="top-right"
        richColors
        toastOptions={{
          className: "qiuge-toast",
          duration: 3200,
        }}
      />
      <ConfigProvider theme={appThemeConfig}>
        {children}
        <AppUpdateConfirmDialog />
      </ConfigProvider>
    </HeroUIProvider>
  );

  // 如果是加载或错误状态，返回全屏组件
  if (error)
    return renderWithProviders(
      <div className="w-screen h-screen theme-app-shell">
        <ErrorScreen error={new Error("初始化失败")} />
      </div>,
    );

  if (isBootstrapping)
    return renderWithProviders(
      <div className="flex h-screen w-screen items-center justify-center theme-app-shell">
        <div className="flex items-center gap-3 text-sm font-medium text-[var(--text-secondary)]">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--text-primary)]" />
          <span>{t("common.status.loading")}</span>
        </div>
      </div>,
    );

  // 检查当前路径是否为认证页面
  const isAuthPage = location.pathname === config.routeKeys.auth.path;
  const isTranslationMiniPage =
    location.pathname === config.routeKeys.translationMini.path;
  const isFeedbackPage = location.pathname === config.routeKeys.feedback.path;

  // 如果是认证页面，直接渲染路由内容，不使用MainLayout
  if (isAuthPage || isTranslationMiniPage || isFeedbackPage)
    return renderWithProviders(
      <div className="theme-app-shell">{element}</div>,
    );

  // 对已认证的路由使用MainLayout
  return renderWithProviders(
    <div className="theme-app-shell">
      <MainLayout isDarkMode={isDarkMode} contentResetKey={contentResetKey}>
        {element}
      </MainLayout>
    </div>,
  );
};

export default App;
