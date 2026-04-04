// 导入开源组件
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfigProvider, theme, Modal } from "antd";
import {
  useRoutes,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

// 导入自定义组件
import {
  MainLayout,
  LoadingScreen,
  ErrorScreen,
  SystemStatus,
} from "./components";
import { Settings } from "./pages/Settings";
import { useInitApp, useInitAuth, useInitSettings } from "./hooks";
import {
  useAuthStore,
  useSettingsStore,
  useGlobalStore,
  useInvitationStore,
} from "./stores";
import {
  routes,
  getRouteObjects,
  filterRoutesByAllowedRouteKeys,
} from "./router";
import config from "../config";
import { useJobTaskSocket } from "./hooks/slice/useJobTaskSocket";

const App = () => {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const [invitationExpired, setInvitationExpired] = useState(false);
  const [expirationMessage, setExpirationMessage] = useState("");

  // Use settings from the settings store
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const language = useSettingsStore((state) => state.language);

  // 邀请码相关
  const isActivated = useInvitationStore((state) => state.isActivated);
  const checkInvitationValidity = useInvitationStore(
    (state) => state.checkInvitationValidity,
  );
  const clearInvitation = useInvitationStore((state) => state.clearInvitation);

  // 初始化运行环境
  const initRuntimeEnv = useGlobalStore((state) => state.initRuntimeEnv);
  useEffect(() => {
    initRuntimeEnv();
  }, [initRuntimeEnv]);

  // 初始化设置
  const { isLoading: isLoadingSettings, error: settingsError } =
    useInitSettings();
  const {
    isInitialized: isAuthInitialized,
    isLoading: isLoadingAuth,
    error: authError,
  } = useInitAuth();

  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const logout = useAuthStore((state) => state.logout);
  const userInfo = useAuthStore((state) => state.userInfo);
  const location = useLocation();
  const backgroundLocation = (
    location.state as { backgroundLocation?: Location } | null
  )?.backgroundLocation;
  const requireAuth = config.appConfig.requireAuth;

  // 检查邀请码有效性
  useEffect(() => {
    if (requireAuth && isLoggedIn && isActivated) {
      const validity = checkInvitationValidity();
      if (!validity.valid && validity.shouldLogout) {
        setExpirationMessage(validity.message);
        setInvitationExpired(true);
      }
    }
  }, [requireAuth, isLoggedIn, isActivated, checkInvitationValidity]);

  // 处理邀请码过期
  const handleInvitationExpired = async () => {
    setInvitationExpired(false);
    clearInvitation();
    await logout();
    navigate(config.routeKeys.auth.path, { replace: true });
  };

  // 基于用户权限过滤路由
  const permissionFilteredRoutes = filterRoutesByAllowedRouteKeys(
    routes,
    userInfo?.allowed_route_keys || [],
    userInfo?.permissions || [],
    userInfo?.is_admin,
    userInfo?.is_superuser,
  );

  // 构建路由元素，根据 requireAuth 配置处理路由重定向
  const routeObjects = [
    ...getRouteObjects(permissionFilteredRoutes),
    {
      path: "/",
      element: requireAuth ? (
        isLoggedIn ? (
          <Navigate
            to={`${config.routeKeys.jobTasks.path}/${config.routeKeys.regularTasks.path}`}
            replace
          />
        ) : (
          <Navigate to={config.routeKeys.auth.path} replace />
        )
      ) : (
        <Navigate
          to={`${config.routeKeys.jobTasks.path}/${config.routeKeys.regularTasks.path}`}
          replace
        />
      ),
    },
    {
      path: "*",
      element: (
        <Navigate
          to={`${config.routeKeys.jobTasks.path}/${config.routeKeys.regularTasks.path}`}
          replace
        />
      ),
    },
  ];

  const element = useRoutes(routeObjects, backgroundLocation || location);
  const settingsOverlay =
    backgroundLocation &&
    location.pathname === config.routeKeys.settings.path ? (
      <Settings />
    ) : null;
  const {
    isInitialized,
    isLoading: isLoadingApp,
    error: appError,
    status,
  } = useInitApp();

  // 初始化任务通知WS
  useJobTaskSocket();

  useEffect(() => {
    // 监听语言变化
    i18n.changeLanguage(language);
  }, [language, i18n]);

  // 合并错误和加载状态
  const error = authError || appError || settingsError;
  const isLoading =
    isLoadingApp ||
    isLoadingSettings ||
    isLoadingAuth ||
    !isInitialized ||
    !isAuthInitialized;

  // 如果是加载或错误状态，返回全屏组件
  if (error)
    return (
      <ConfigProvider
        theme={{
          algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
        }}
      >
        <div className="w-screen h-screen">
          <ErrorScreen error={new Error("初始化失败")} />
        </div>
      </ConfigProvider>
    );

  if (isLoading)
    return (
      <ConfigProvider
        theme={{
          algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
        }}
      >
        <div className="w-screen h-screen">
          <LoadingScreen status={status} />
        </div>
      </ConfigProvider>
    );

  // 检查当前路径是否为认证页面
  const isAuthPage = location.pathname === config.routeKeys.auth.path;

  // 只在requireAuth为true时显示SystemStatus组件
  const statusComponent = requireAuth ? <SystemStatus /> : null;

  // 如果是认证页面，直接渲染路由内容，不使用MainLayout
  if (isAuthPage)
    return (
      <ConfigProvider
        theme={{
          algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
        }}
      >
        {element}
      </ConfigProvider>
    );

  // 对已认证的路由使用MainLayout
  return (
    <ConfigProvider
      theme={{
        algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
    >
      {/* 邀请码过期提示 */}
      <Modal
        title="邀请码已过期"
        open={invitationExpired}
        onOk={handleInvitationExpired}
        onCancel={handleInvitationExpired}
        okText="确定"
        cancelButtonProps={{ style: { display: "none" } }}
        closable={false}
        maskClosable={false}
      >
        <p>{expirationMessage}</p>
        <p>请联系管理员获取新的邀请码后重新注册。</p>
      </Modal>
      <MainLayout isDarkMode={isDarkMode} SystemStatus={statusComponent}>
        {element}
        {settingsOverlay}
      </MainLayout>
    </ConfigProvider>
  );
};

export default App;
