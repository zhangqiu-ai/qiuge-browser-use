import { ProLayout } from "@ant-design/pro-components";
import { Dropdown, Avatar, Badge, Menu } from "antd";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
} from "@ant-design/icons";

import { routes, filterRoutesByAllowedRouteKeys } from "../../router";
import { processMenuRoutes } from "../../common/utils/slice/routeUtils";
import { useAuthStore, useGlobalStore } from "../../stores";
import { useMemo, useState, useEffect } from "react";
import { authApi } from "../../api";
import config from "../../../config";
import { CustomTitleBar } from "./CustomTitleBar";
import { NotificationDropdown } from "./NotificationDropdown";
import { UnreadMessagesDropdown } from "./UnreadMessagesDropdown";
import { rendererIpc } from "../../ipc";
import { PromotionalInfo } from "./PromotionalInfo";

interface MainLayoutProps {
  children: React.ReactNode;
  isDarkMode: boolean;
  SystemStatus?: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  isDarkMode,
  SystemStatus,
}) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const requireAuth = config.appConfig.requireAuth;
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);

  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const userInfo = useAuthStore((state) => state.userInfo);
  const logout = useAuthStore((state) => state.logout);
  const [avatarUrl, setAvatarUrl] = useState<string>("");

  // Only fetch avatar if authentication is required and user is logged in
  useEffect(() => {
    const fetchAvatar = async () => {
      if (requireAuth && isLoggedIn && userInfo) {
        try {
          const url = await authApi.getAvatarApi();
          setAvatarUrl(url);
        } catch (error) {
          console.error("Failed to load avatar in layout:", error);
        }
      }
    };

    fetchAvatar();
  }, [isLoggedIn, userInfo, requireAuth]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate(config.routeKeys.auth.path);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  // Render user action based on auth mode
  const renderUserAction = () => {
    // If auth is not required, don't show the user action section
    if (!requireAuth) {
      return null;
    }

    // If auth is required but user is not logged in, show login button
    if (!isLoggedIn) {
      return (
        <div
          className="cursor-pointer hover:opacity-80 transition-all interactive"
          onClick={() => navigate(config.routeKeys.auth.path)}
        >
          <Badge dot={false}>
            <UserOutlined className="text-lg mr-1" />
            <span className="text-sm font-medium">{t("login")}</span>
          </Badge>
        </div>
      );
    }

    // User is logged in, show user dropdown with notifications
    return (
      <div className="flex items-center gap-2">
        <UnreadMessagesDropdown isDarkMode={isDarkMode} />
        <NotificationDropdown isDarkMode={isDarkMode} />

        <Dropdown
          trigger={["click"]}
          placement="top"
          overlayStyle={{ minWidth: "150px" }}
          menu={{
            items: [
              {
                key: "profile",
                icon: <UserOutlined />,
                label: t("profile"),
                onClick: () => navigate(config.routeKeys.profile.path),
              },
              {
                type: "divider",
              },
              {
                key: "logout",
                icon: <LogoutOutlined />,
                label: t("logout"),
                onClick: handleLogout,
                danger: true,
              },
            ],
          }}
        >
          <div className="flex items-center cursor-pointer hover:opacity-80 transition-all px-2 py-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 interactive">
            <Badge dot={false} offset={[-2, 2]}>
              <Avatar
                icon={<UserOutlined />}
                src={avatarUrl}
                className="mr-1 shadow-sm"
                size="small"
                style={{ width: 28, height: 28 }}
              />
            </Badge>
            <span className="text-sm font-medium ml-1.5">
              {userInfo?.nickname || userInfo?.username || t("user")}
            </span>
          </div>
        </Dropdown>
      </div>
    );
  };

  // 处理分离常规菜单项和设置项
  const { mainMenuRoutes, settingsRoute } = useMemo(() => {
    // 基于用户权限过滤菜单
    const allowedRouteKeys = userInfo?.allowed_route_keys || [];
    const permissionFiltered = filterRoutesByAllowedRouteKeys(
      routes,
      allowedRouteKeys,
      userInfo?.permissions || [],
      userInfo?.is_admin,
      userInfo?.is_superuser,
    );
    const processedRoutes = processMenuRoutes(permissionFiltered);
    const settings = processedRoutes.find(
      (route) => route.key === config.routeKeys.settings.key,
    );
    const mainRoutes = processedRoutes.filter(
      (route) => route.key !== config.routeKeys.settings.key,
    );

    return {
      mainMenuRoutes: mainRoutes,
      settingsRoute: settings,
    };
  }, [
    userInfo?.allowed_route_keys,
    userInfo?.permissions,
    userInfo?.is_admin,
    userInfo?.is_superuser,
  ]);

  // Skip layout for Auth page
  if (location.pathname === config.routeKeys.auth.path) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col h-screen">
      <CustomTitleBar
        title={t("title")}
        isDarkMode={isDarkMode}
        systemStatus={SystemStatus}
        userAction={
          <div className="flex items-center space-x-2">
            <PromotionalInfo isDarkMode={isDarkMode} />
            {renderUserAction()}
          </div>
        }
        onElectronMinimize={
          isElectronEnv ? rendererIpc.minimizeWindow : undefined
        }
        onElectronMaximize={
          isElectronEnv ? rendererIpc.maximizeWindow : undefined
        }
        onElectronClose={isElectronEnv ? rendererIpc.closeWindow : undefined}
        isElectronMaximized={
          isElectronEnv ? rendererIpc.isMaximized : undefined
        }
      />

      <ProLayout
        title=""
        layout="mix"
        location={location}
        fixedHeader
        fixSiderbar
        headerRender={false}
        defaultCollapsed={true}
        style={{
          // Keep content area below the custom top bar in all environments.
          // Using 100vh here can push the top bar out of view on web pages
          // with nested scrolling (e.g. chat).
          height: "calc(100vh - 48px)",
          ...(isDarkMode ? { background: "#141414" } : {}),
        }}
        token={
          isDarkMode
            ? {
                header: {
                  colorBgHeader: "#141414",
                  colorHeaderTitle: "#fff",
                  heightLayoutHeader: 0,
                },
                sider: {
                  colorMenuBackground: isDarkMode ? "#141414" : "#fff",
                  paddingInlineLayoutMenu: 8,
                  paddingBlockLayoutMenu: 0,
                },
              }
            : {
                header: {
                  heightLayoutHeader: 0,
                },
                sider: {
                  paddingInlineLayoutMenu: 8,
                  paddingBlockLayoutMenu: 0,
                },
              }
        }
        siderWidth={160}
        menuItemRender={(item, dom) => (
          <div
            onClick={() => navigate(item.path || "/")}
            style={{
              transition: "all 0.3s",
              padding: "0 4px",
            }}
          >
            {dom}
          </div>
        )}
        actionsRender={() => []}
        route={{ routes: mainMenuRoutes }}
        links={[]}
        contentStyle={{
          backgroundColor: isDarkMode ? "#141414" : "#f5f5f5",
          padding: "16px 16px",
          transition: "all 0.3s",
          overflow: "auto",
          height: "100%",
        }}
        menuProps={{
          style: {
            padding: "0px 0",
            paddingBottom: "60px",
          },
        }}
        menuExtraRender={() => {
          if (!settingsRoute) return null;

          return (
            <div
              className={`absolute bottom-0 left-0 right-0 py-3 border-t ${
                isDarkMode
                  ? "border-gray-700 bg-[#1f1f1f]"
                  : "border-gray-200 bg-white"
              }`}
              style={{
                boxShadow: isDarkMode
                  ? "0 -2px 6px rgba(0,0,0,0.2)"
                  : "0 -2px 6px rgba(0,0,0,0.05)",
                zIndex: 100,
              }}
            >
              <Menu
                mode="inline"
                selectedKeys={[location.pathname]}
                items={[
                  {
                    key: config.routeKeys.settings.key,
                    icon: settingsRoute.icon || <SettingOutlined />,
                    label: t(settingsRoute.name),
                    onClick: () => navigate(config.routeKeys.settings.path),
                  },
                ]}
                style={{
                  border: "none",
                  background: "transparent",
                }}
                className={isDarkMode ? "ant-menu-dark" : ""}
              />
            </div>
          );
        }}
      >
        {children}
      </ProLayout>
    </div>
  );
};
