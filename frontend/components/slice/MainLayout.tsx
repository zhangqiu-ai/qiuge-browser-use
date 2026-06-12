import {
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Avatar, Badge, Dropdown, Popover, Tooltip, message } from "antd";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CompassOutlined,
  LoadingOutlined,
  LogoutOutlined,
  MessageOutlined,
  RightOutlined,
  SettingOutlined,
  UserOutlined,
} from "@ant-design/icons";

import {
  routes,
  filterRoutesByAllowedRouteKeys,
  findRouteMatchByPathname,
  getFirstAccessiblePath,
  getRoutesByNavScope,
  type AppRoute,
} from "../../router";
import { lanWorkspaceApi } from "../../api";
import { processMenuRoutes } from "../../common/utils/slice/routeUtils";
import {
  useAuthStore,
  useBusinessWorkspaceStore,
  useBackendServerStore,
  useChatStore,
  useGlobalStore,
  useWorkspaceStore,
} from "../../stores";
import config from "../../../config";
import { CustomTitleBar } from "./CustomTitleBar";
import { NotificationDropdown } from "./NotificationDropdown";
import { UnreadMessagesDropdown } from "./UnreadMessagesDropdown";
import { UnreadMessageDock } from "./UnreadMessageDock";
import { rendererIpc } from "../../ipc";
import {
  clearAuthSnapshotForProfile,
  persistActiveAuthToCurrentServer,
  restoreAuthSnapshotForProfile,
} from "../../common/utils/slice/serverSession";
import { myAxios } from "../../common/utils";
import {
  getServerProfileIconOption,
  getServerProfileIconStyle,
} from "../../common/constants/serverProfileIcons";
import { BusinessWorkspaceRail } from "../../features/businessWorkspace/BusinessWorkspaceRail";
import { confirmDiscardBusinessWorkspaceChanges } from "../../features/businessWorkspace/useBusinessWorkspaceStore";

interface MainLayoutProps {
  children: ReactNode;
  isDarkMode: boolean;
  contentResetKey?: string;
}

const PACKAGE_BADGE_STYLES: Record<
  string,
  { label: string; className: string }
> = {
  free: { label: "FREE", className: "tier-free" },
  plus: { label: "PLUS", className: "tier-plus" },
  pro: { label: "PRO", className: "tier-pro" },
};

const MIN_SIDEBAR_WIDTH = 126;
const MAX_SIDEBAR_WIDTH = 252;
const COLLAPSED_SIDEBAR_WIDTH = 52;
const MIN_RIGHT_RAIL_WIDTH = 240;
const MAX_RIGHT_RAIL_WIDTH = 1120;
const COLLAPSED_RIGHT_RAIL_WIDTH = 0;
const WORKSPACE_SWITCH_HEALTH_TIMEOUT_MS = 2500;
const WORKSPACE_SWITCH_AUTH_TIMEOUT_MS = 2500;

const clampSidebarWidth = (width: number) =>
  Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, Math.round(width)));

const clampRightRailWidth = (width: number) =>
  Math.min(
    MAX_RIGHT_RAIL_WIDTH,
    Math.max(MIN_RIGHT_RAIL_WIDTH, Math.round(width)),
  );

const applySidebarWidthStyle = (
  element: HTMLElement | null,
  width: number,
): void => {
  if (!element) return;
  element.style.setProperty("--theme-sidebar-width", `${width}px`);
};

const applyRightRailWidthStyle = (
  element: HTMLElement | null,
  width: number,
): void => {
  if (!element) return;
  element.style.setProperty("--theme-right-rail-width", `${width}px`);
};

const uniqueKeys = (keys: string[]) => Array.from(new Set(keys));

const getSingleExpandedKey = (keys: string[]) => {
  const [firstKey] = uniqueKeys(keys);
  return firstKey || null;
};

const resolveRoutePath = (route: AppRoute, parentPath = ""): string => {
  if (route.path.startsWith("/")) return route.path;
  const normalizedParent = parentPath.endsWith("/")
    ? parentPath.slice(0, -1)
    : parentPath;
  return `${normalizedParent}/${route.path}`.replace(/\/+/g, "/");
};

const getRouteEntryPath = (route: AppRoute, parentPath = ""): string => {
  if (route.element) {
    return resolveRoutePath(route, parentPath);
  }
  return (
    getFirstAccessiblePath([route], parentPath) ||
    resolveRoutePath(route, parentPath)
  );
};

const ShellPanelToggleIcon = ({ side }: { side: "left" | "right" }) => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="4.5" y="5" width="15" height="14" rx="3" />
    <path d={side === "left" ? "M9.5 5v14" : "M14.5 5v14"} />
  </svg>
);

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  isDarkMode,
  contentResetKey,
}) => {
  const { t } = useTranslation();
  const location = useLocation();
  const shellLocation = location;
  const isToolsRoute = shellLocation.pathname === config.routeKeys.tools.path;
  const isAIAssistantRoute =
    shellLocation.pathname === config.routeKeys.aiAssistant.path ||
    shellLocation.pathname.startsWith(`${config.routeKeys.aiAssistant.path}/`);
  const isSettingsRoute =
    shellLocation.pathname === config.routeKeys.settings.path;
  const isProfileRoute =
    shellLocation.pathname === config.routeKeys.profile.path;
  const isChatWorkspaceRoute = shellLocation.pathname.startsWith(
    config.routeKeys.myChat.path,
  );
  const isQuotationsRoute =
    shellLocation.pathname ===
    `${config.routeKeys.business.path}/${config.routeKeys.quotationsManagement.path}`;
  const compactManagementPaths = [
    config.routeKeys.moldManagement.path,
    config.routeKeys.products.path,
    config.routeKeys.partners.path,
    config.routeKeys.materials.path,
    config.routeKeys.admin.path,
  ];
  const isCompactManagementRoute = compactManagementPaths.some(
    (path) =>
      shellLocation.pathname === path ||
      shellLocation.pathname.startsWith(`${path}/`),
  );
  const isFullHeightContentRoute =
    isToolsRoute ||
    isAIAssistantRoute ||
    isSettingsRoute ||
    isProfileRoute ||
    isChatWorkspaceRoute;
  const navigate = useNavigate();
  const requireAuth = config.appConfig.requireAuth;
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);

  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const userInfo = useAuthStore((state) => state.userInfo);
  const logout = useAuthStore((state) => state.logout);
  const getAvatarUrl = useAuthStore((state) => state.getAvatarUrl);
  const serverProfiles = useBackendServerStore((state) => state.profiles);
  const activeServerProfileId = useBackendServerStore(
    (state) => state.activeServerProfileId,
  );
  const syncProfilesFromIpc = useBackendServerStore(
    (state) => state.syncProfilesFromIpc,
  );
  const activateServerProfile = useBackendServerStore(
    (state) => state.activateServerProfile,
  );
  const lastVisitedPathByProfile = useWorkspaceStore(
    (state) => state.lastVisitedPathByProfile,
  );
  const saveLastVisitedPath = useWorkspaceStore(
    (state) => state.saveLastVisitedPath,
  );
  const sidebarWidth = useWorkspaceStore((state) => state.sidebarWidth);
  const sidebarCollapsed = useWorkspaceStore((state) => state.sidebarCollapsed);
  const rightRailWidth = useWorkspaceStore((state) => state.rightRailWidth);
  const rightRailCollapsed = useWorkspaceStore(
    (state) => state.rightRailCollapsed,
  );
  const setSidebarWidth = useWorkspaceStore((state) => state.setSidebarWidth);
  const setSidebarCollapsed = useWorkspaceStore(
    (state) => state.setSidebarCollapsed,
  );
  const setRightRailWidth = useWorkspaceStore(
    (state) => state.setRightRailWidth,
  );
  const setRightRailCollapsed = useWorkspaceStore(
    (state) => state.setRightRailCollapsed,
  );
  const hasDirtyBusinessWorkspaceTabs = useBusinessWorkspaceStore(
    (state) => state.hasDirtyTabs,
  );
  const closeAllBusinessWorkspaceTabs = useBusinessWorkspaceStore(
    (state) => state.closeAllTabs,
  );
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [switchingProfileId, setSwitchingProfileId] = useState<string | null>(
    null,
  );
  const [expandedWorkspaceRouteKey, setExpandedWorkspaceRouteKey] = useState<
    string | null
  >(null);
  const [expandedUtilityRouteKey, setExpandedUtilityRouteKey] = useState<
    string | null
  >(null);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [isResizingRightRail, setIsResizingRightRail] = useState(false);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const rightRailRef = useRef<HTMLElement | null>(null);
  const draftSidebarWidthRef = useRef(clampSidebarWidth(sidebarWidth));
  const draftRightRailWidthRef = useRef(clampRightRailWidth(rightRailWidth));
  const sidebarResizeRafRef = useRef<number | null>(null);
  const rightRailResizeRafRef = useRef<number | null>(null);
  const isSwitchingWorkspace = Boolean(switchingProfileId);

  const titleBadge = useMemo(() => {
    const packageKey = userInfo?.package_key?.toLowerCase();
    if (!packageKey) return null;
    const badgeConfig = PACKAGE_BADGE_STYLES[packageKey];
    if (!badgeConfig) return null;

    return (
      <span className={`license-tier-badge ${badgeConfig.className}`}>
        {badgeConfig.label}
      </span>
    );
  }, [userInfo?.package_key]);

  useEffect(() => {
    void syncProfilesFromIpc();
  }, [syncProfilesFromIpc]);

  useEffect(() => {
    const fetchAvatar = async () => {
      if (!requireAuth || !isLoggedIn || !userInfo) return;
      try {
        const url = await getAvatarUrl();
        setAvatarUrl(url);
      } catch (error) {
        console.error("Failed to load avatar in layout:", error);
      }
    };

    void fetchAvatar();
  }, [getAvatarUrl, isLoggedIn, requireAuth, userInfo]);

  const processedRoutes = useMemo(() => {
    const allowedRouteKeys = userInfo?.allowed_route_keys || [];
    const permissionFiltered = filterRoutesByAllowedRouteKeys(
      routes,
      allowedRouteKeys,
      userInfo?.permissions || [],
      userInfo?.is_admin,
      userInfo?.is_superuser,
    );
    return processMenuRoutes(permissionFiltered);
  }, [
    userInfo?.allowed_route_keys,
    userInfo?.permissions,
    userInfo?.is_admin,
    userInfo?.is_superuser,
  ]);

  const workspaceRoutes = useMemo(
    () =>
      getRoutesByNavScope(processedRoutes, "workspace").filter(
        (route) => !route.hideInMenu,
      ),
    [processedRoutes],
  );
  const globalRoutes = useMemo(
    () =>
      getRoutesByNavScope(processedRoutes, "global").filter(
        (route) => !route.hideInMenu,
      ),
    [processedRoutes],
  );
  const settingsRoute = useMemo(
    () =>
      processedRoutes.find(
        (route) => route.key === config.routeKeys.settings.key,
      ),
    [processedRoutes],
  );
  const currentMatch = useMemo(
    () => findRouteMatchByPathname(processedRoutes, shellLocation.pathname),
    [processedRoutes, shellLocation.pathname],
  );
  const currentRoute = currentMatch?.route || null;
  const currentNavScope = currentRoute?.navScope || "workspace";
  const activeWorkspaceAncestors = useMemo(
    () =>
      currentNavScope === "workspace"
        ? currentMatch?.ancestors.map((route) => route.key) || []
        : [],
    [currentMatch, currentNavScope],
  );
  const effectiveExpandedKeys = useMemo(
    () => (expandedWorkspaceRouteKey ? [expandedWorkspaceRouteKey] : []),
    [expandedWorkspaceRouteKey],
  );
  const switchingProfile = useMemo(
    () =>
      serverProfiles.find((profile) => profile.id === switchingProfileId) ||
      null,
    [serverProfiles, switchingProfileId],
  );

  useEffect(() => {
    const normalizedWidth = clampSidebarWidth(sidebarWidth);
    draftSidebarWidthRef.current = normalizedWidth;
    if (sidebarResizeRafRef.current !== null) {
      window.cancelAnimationFrame(sidebarResizeRafRef.current);
      sidebarResizeRafRef.current = null;
    }

    applySidebarWidthStyle(
      sidebarRef.current,
      sidebarCollapsed ? COLLAPSED_SIDEBAR_WIDTH : normalizedWidth,
    );
  }, [isResizingSidebar, sidebarCollapsed, sidebarWidth]);

  useEffect(() => {
    const normalizedWidth = clampRightRailWidth(rightRailWidth);
    draftRightRailWidthRef.current = normalizedWidth;
    if (rightRailResizeRafRef.current !== null) {
      window.cancelAnimationFrame(rightRailResizeRafRef.current);
      rightRailResizeRafRef.current = null;
    }

    applyRightRailWidthStyle(
      rightRailRef.current,
      rightRailCollapsed ? COLLAPSED_RIGHT_RAIL_WIDTH : normalizedWidth,
    );
  }, [isResizingRightRail, rightRailCollapsed, rightRailWidth]);

  useEffect(
    () => () => {
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
      }
      if (rightRailResizeRafRef.current !== null) {
        window.cancelAnimationFrame(rightRailResizeRafRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (currentNavScope !== "workspace" || !activeServerProfileId) return;
    saveLastVisitedPath(activeServerProfileId, shellLocation.pathname);
  }, [
    activeServerProfileId,
    currentNavScope,
    saveLastVisitedPath,
    shellLocation.pathname,
  ]);

  useEffect(() => {
    setExpandedWorkspaceRouteKey(null);
    setExpandedUtilityRouteKey(null);
  }, [activeServerProfileId]);

  const workspaceHomePath = useMemo(
    () =>
      getFirstAccessiblePath(workspaceRoutes) ||
      config.routeKeys.dashboard.path,
    [workspaceRoutes],
  );

  const handleLogout = async () => {
    try {
      await logout();
      navigate(config.routeKeys.auth.path);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleOpenFeedback = async () => {
    if (!isElectronEnv || !window.ipcRenderer) {
      window.open(`/#${config.routeKeys.feedback.path}`, "_blank", "noopener");
      return;
    }

    try {
      await rendererIpc.openFeedbackWindow();
    } catch (error) {
      console.error("Open feedback window failed:", error);
      navigate(config.routeKeys.feedback.path);
    }
  };

  const toggleWorkspaceSection = (routeKey: string) => {
    const currentExpandedKey = getSingleExpandedKey(effectiveExpandedKeys);
    setExpandedWorkspaceRouteKey(
      currentExpandedKey === routeKey ? null : routeKey,
    );
  };

  const toggleUtilitySection = (routeKey: string) => {
    setExpandedUtilityRouteKey((currentRouteKey) =>
      currentRouteKey === routeKey ? null : routeKey,
    );
  };

  const handleSwitchWorkspace = async (profileId: string) => {
    if (isSwitchingWorkspace) {
      return;
    }

    if (profileId === activeServerProfileId) {
      message.info(t("workspaceShell.serverAlreadyActive"));
      return;
    }

    if (
      hasDirtyBusinessWorkspaceTabs() &&
      !confirmDiscardBusinessWorkspaceChanges()
    ) {
      return;
    }
    closeAllBusinessWorkspaceTabs({ force: true });

    setSwitchingProfileId(profileId);

    try {
      const previousProfileId = activeServerProfileId;
      const targetProfile =
        serverProfiles.find((profile) => profile.id === profileId) || null;

      if (activeServerProfileId && currentNavScope === "workspace") {
        saveLastVisitedPath(activeServerProfileId, shellLocation.pathname);
      }

      await persistActiveAuthToCurrentServer();

      if (targetProfile?.mode === "remote") {
        const reachability = await useBackendServerStore
          .getState()
          .testServerProfile(targetProfile, {
            timeoutMs: WORKSPACE_SWITCH_HEALTH_TIMEOUT_MS,
          });

        if (!reachability.ok) {
          message.error(
            t("workspaceShell.serverUnavailable", {
              name: targetProfile.name,
            }),
          );
          return;
        }
        const identity = await lanWorkspaceApi.identity(
          `http://${targetProfile.host}:${targetProfile.port}`,
        );
        if (
          targetProfile.workspaceFingerprint &&
          targetProfile.workspaceFingerprint !== identity.fingerprint
        ) {
          await clearAuthSnapshotForProfile(targetProfile.id);
          await useBackendServerStore.getState().saveServerProfile({
            ...targetProfile,
            workspaceInstanceId: identity.workspaceInstanceId,
            workspaceFingerprint: identity.fingerprint,
            trustedAt: new Date().toISOString(),
            lastVerifiedAt: new Date().toISOString(),
          });
          message.error("工作台身份已变化，请重新确认连接后登录");
          return;
        }
        await useBackendServerStore.getState().saveServerProfile({
          ...targetProfile,
          workspaceInstanceId: identity.workspaceInstanceId,
          workspaceFingerprint: identity.fingerprint,
          trustedAt: targetProfile.trustedAt || new Date().toISOString(),
          lastVerifiedAt: new Date().toISOString(),
        });
      }

      useChatStore.getState().disconnectWebSocket();
      const activated = await activateServerProfile(profileId);
      const token = activated
        ? await restoreAuthSnapshotForProfile(activated.id)
        : null;

      if (token) {
        myAxios.defaults.headers.common.Authorization = `Bearer ${token}`;
      } else {
        delete myAxios.defaults.headers.common.Authorization;
      }

      useAuthStore.setState((state) => ({
        ...state,
        isLoggedIn: requireAuth ? !!token || state.isLoggedIn : true,
        token,
      }));

      let nextPath =
        currentNavScope === "workspace"
          ? lastVisitedPathByProfile[profileId] || workspaceHomePath
          : shellLocation.pathname;

      const hasToken = Boolean(token) || !requireAuth;
      const authReady = hasToken
        ? await useAuthStore.getState().getUserInfo({
            silent: true,
            preserveSessionOnNetworkError: true,
            timeoutMs: WORKSPACE_SWITCH_AUTH_TIMEOUT_MS,
          })
        : false;

      if (!hasToken || !authReady) {
        if (previousProfileId) {
          const rolledBack = await activateServerProfile(previousProfileId);
          const rollbackToken = rolledBack
            ? await restoreAuthSnapshotForProfile(rolledBack.id)
            : null;

          if (rollbackToken) {
            myAxios.defaults.headers.common.Authorization = `Bearer ${rollbackToken}`;
          } else {
            delete myAxios.defaults.headers.common.Authorization;
          }

          useAuthStore.setState((state) => ({
            ...state,
            isLoggedIn: requireAuth
              ? !!rollbackToken || state.isLoggedIn
              : true,
            userInfo: null,
            token: rollbackToken,
            verificationToken: null,
          }));

          if (rollbackToken && requireAuth) {
            await useAuthStore.getState().getUserInfo({
              silent: true,
              preserveSessionOnNetworkError: true,
              timeoutMs: WORKSPACE_SWITCH_AUTH_TIMEOUT_MS,
            });
          }
        } else {
          nextPath = config.routeKeys.auth.path;
          useAuthStore.setState({
            isLoggedIn: false,
            userInfo: null,
            token: null,
            verificationToken: null,
          });
        }

        message.error(
          t("workspaceShell.serverUnavailable", {
            name: activated?.name || t("workspaceShell.defaultWorkspace"),
          }),
        );
        return;
      }

      startTransition(() => {
        navigate(nextPath, { replace: true });
      });
      message.success(
        t("workspaceShell.serverSwitched", {
          name: activated?.name || t("workspaceShell.defaultWorkspace"),
        }),
      );
    } catch (error) {
      console.error("Switch workspace failed:", error);
      message.error(t("workspaceShell.serverSwitchFailed"));
    } finally {
      setSwitchingProfileId(null);
    }
  };

  const startSidebarResize = (
    event: React.MouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    if (sidebarCollapsed) {
      return;
    }

    event.preventDefault();
    const startX = event.clientX;
    const startWidth = draftSidebarWidthRef.current;

    setIsResizingSidebar(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = clampSidebarWidth(
        startWidth + moveEvent.clientX - startX,
      );
      draftSidebarWidthRef.current = nextWidth;

      if (sidebarResizeRafRef.current !== null) {
        return;
      }

      sidebarResizeRafRef.current = window.requestAnimationFrame(() => {
        applySidebarWidthStyle(
          sidebarRef.current,
          draftSidebarWidthRef.current,
        );
        sidebarResizeRafRef.current = null;
      });
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setIsResizingSidebar(false);

      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
        sidebarResizeRafRef.current = null;
      }

      applySidebarWidthStyle(sidebarRef.current, draftSidebarWidthRef.current);
      setSidebarWidth(draftSidebarWidthRef.current);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const startRightRailResize = (
    event: React.MouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    if (rightRailCollapsed) {
      return;
    }

    event.preventDefault();
    const startX = event.clientX;
    const startWidth = draftRightRailWidthRef.current;

    setIsResizingRightRail(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = clampRightRailWidth(
        startWidth + startX - moveEvent.clientX,
      );
      draftRightRailWidthRef.current = nextWidth;

      if (rightRailResizeRafRef.current !== null) {
        return;
      }

      rightRailResizeRafRef.current = window.requestAnimationFrame(() => {
        applyRightRailWidthStyle(
          rightRailRef.current,
          draftRightRailWidthRef.current,
        );
        rightRailResizeRafRef.current = null;
      });
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setIsResizingRightRail(false);

      if (rightRailResizeRafRef.current !== null) {
        window.cancelAnimationFrame(rightRailResizeRafRef.current);
        rightRailResizeRafRef.current = null;
      }

      applyRightRailWidthStyle(
        rightRailRef.current,
        draftRightRailWidthRef.current,
      );
      setRightRailWidth(draftRightRailWidthRef.current);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const renderHeaderActions = () => {
    if (!requireAuth) return null;

    if (!isLoggedIn) {
      return (
        <div
          className="cursor-pointer transition-all hover:opacity-80 interactive"
          onClick={() => navigate(config.routeKeys.auth.path)}
        >
          <Badge dot={false}>
            <UserOutlined className="mr-1 text-lg" />
            <span className="text-sm font-medium">{t("login")}</span>
          </Badge>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1">
        <UnreadMessagesDropdown isDarkMode={isDarkMode} />
        <NotificationDropdown isDarkMode={isDarkMode} />
      </div>
    );
  };

  const renderShellWindowControls = () => {
    if (!isElectronEnv) return null;

    return (
      <div className="theme-shell-window-controls" aria-label={t("title")}>
        <button
          type="button"
          className="theme-shell-window-control theme-shell-window-control--close"
          onClick={rendererIpc.closeWindow}
          aria-label={t("close")}
        />
        <button
          type="button"
          className="theme-shell-window-control theme-shell-window-control--minimize"
          onClick={rendererIpc.minimizeWindow}
          aria-label={t("minimize")}
        />
        <button
          type="button"
          className="theme-shell-window-control theme-shell-window-control--maximize"
          onClick={rendererIpc.maximizeWindow}
          aria-label={t("maximize")}
        />
      </div>
    );
  };

  const handleElectronClose = () => {
    if (
      hasDirtyBusinessWorkspaceTabs() &&
      !confirmDiscardBusinessWorkspaceChanges()
    ) {
      return;
    }
    rendererIpc.closeWindow();
  };

  const renderShellToggleButton = (
    side: "left" | "right",
    collapsed: boolean,
    onToggle: () => void,
    expandedLabel: string,
    collapsedLabel: string,
  ) => {
    const label = collapsed ? expandedLabel : collapsedLabel;

    return (
      <button
        type="button"
        className={`theme-shell-chrome-toggle theme-shell-chrome-toggle--${side}`}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
        title={label}
        aria-label={label}
        aria-pressed={!collapsed}
      >
        <span className="theme-shell-chrome-toggle__icon">
          <ShellPanelToggleIcon side={side} />
        </span>
      </button>
    );
  };

  const renderWorkspaceRoute = (route: AppRoute, parentPath = "") => {
    const routeBasePath = resolveRoutePath(route, parentPath);
    const childRoutes = route.children || [];
    const isFlattenedSingleRoute = !route.element && childRoutes.length === 1;
    const routePath = isFlattenedSingleRoute
      ? getRouteEntryPath(childRoutes[0], routeBasePath)
      : getRouteEntryPath(route, parentPath);
    const isSelected =
      currentMatch?.route.key === route.key ||
      activeWorkspaceAncestors.includes(route.key) ||
      (isFlattenedSingleRoute &&
        currentMatch?.route.key === childRoutes[0]?.key);
    const hasChildren = childRoutes.length > 1;
    const isExpanded = effectiveExpandedKeys.includes(route.key);
    const collapsedChildRoutes = childRoutes.map((child) => ({
      key: child.key,
      name: t(child.name),
      icon: child.icon,
      path: getRouteEntryPath(child, routeBasePath),
      isActive: currentMatch?.route.key === child.key,
    }));
    const routeLabel = t(route.name);

    const handleRouteClick = () => {
      if (!sidebarCollapsed && hasChildren) {
        toggleWorkspaceSection(route.key);
        return;
      }

      navigate(routePath);
    };

    const navItem = (
      <div className="space-y-0.5">
        <div
          className={`theme-shell-nav-item ${isSelected ? "is-active" : ""} ${
            sidebarCollapsed ? "is-collapsed" : ""
          }`}
        >
          <button
            type="button"
            className={`theme-shell-nav-item__main ${
              hasChildren ? "theme-shell-nav-item__main--group" : ""
            }`}
            onClick={handleRouteClick}
            title={sidebarCollapsed ? routeLabel : undefined}
            aria-expanded={
              !sidebarCollapsed && hasChildren ? isExpanded : undefined
            }
          >
            <span className="theme-shell-nav-item__icon">{route.icon}</span>
            <span
              className={`theme-shell-nav-item__label min-w-0 truncate text-left ${
                hasChildren ? "" : "flex-1"
              }`}
            >
              {routeLabel}
            </span>
            {!sidebarCollapsed && hasChildren ? (
              <span
                aria-hidden
                className={`theme-shell-nav-item__toggle ${
                  isExpanded ? "is-expanded" : ""
                }`}
              >
                <RightOutlined />
              </span>
            ) : null}
          </button>
        </div>

        {!sidebarCollapsed && hasChildren ? (
          <div
            className={`theme-shell-subnav ${isExpanded ? "is-expanded" : ""}`}
          >
            <div className="theme-shell-subnav__inner space-y-0.5 pl-3.5">
              {childRoutes.map((child) => {
                const childPath = getRouteEntryPath(child, routeBasePath);
                const isChildSelected = currentMatch?.route.key === child.key;
                const childLabel = t(child.name);

                return (
                  <button
                    key={child.key}
                    type="button"
                    className={`theme-shell-subnav-item ${isChildSelected ? "is-active" : ""}`}
                    onClick={() => navigate(childPath)}
                  >
                    <span className="theme-shell-subnav-item__icon">
                      {child.icon || route.icon}
                    </span>
                    <span className="truncate">{childLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    );

    if (!sidebarCollapsed) {
      return <div key={route.key}>{navItem}</div>;
    }

    return (
      <Popover
        key={route.key}
        trigger={["hover"]}
        placement="rightTop"
        mouseEnterDelay={0.05}
        mouseLeaveDelay={0.12}
        overlayClassName="theme-shell-nav-flyout-popover"
        content={
          <div className="theme-shell-nav-flyout">
            <button
              type="button"
              className={`theme-shell-nav-flyout__primary ${
                isSelected && !hasChildren ? "is-active" : ""
              }`}
              onClick={() => navigate(routePath)}
            >
              <span className="truncate">{routeLabel}</span>
            </button>

            {hasChildren ? (
              <div className="theme-shell-nav-flyout__children">
                {collapsedChildRoutes.map((child) => (
                  <button
                    key={child.key}
                    type="button"
                    className={`theme-shell-nav-flyout__child ${
                      child.isActive ? "is-active" : ""
                    }`}
                    onClick={() => navigate(child.path)}
                  >
                    <span className="theme-shell-subnav-item__icon">
                      {child.icon || route.icon}
                    </span>
                    <span className="truncate">{child.name}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        }
      >
        {navItem}
      </Popover>
    );
  };

  const renderUtilityRoute = ({
    key,
    name,
    icon,
    isActive,
    onClick,
    children,
  }: {
    key: string;
    name: string;
    icon?: ReactNode;
    isActive: boolean;
    onClick: () => void;
    children?: Array<{
      key: string;
      name: string;
      icon?: ReactNode;
      path: string;
      isActive: boolean;
    }>;
  }) => {
    const label = t(name);
    const hasChildren = Boolean(children?.length);
    const isExpanded = expandedUtilityRouteKey === key;
    const navItem = (
      <div className="space-y-0.5">
        <div
          className={`theme-shell-nav-item ${isActive ? "is-active" : ""} ${
            sidebarCollapsed ? "is-collapsed" : ""
          }`}
        >
          <button
            type="button"
            className={`theme-shell-nav-item__main ${
              hasChildren ? "theme-shell-nav-item__main--group" : ""
            }`}
            onClick={() => {
              if (!sidebarCollapsed && hasChildren) {
                toggleUtilitySection(key);
                return;
              }

              onClick();
            }}
            title={sidebarCollapsed ? label : undefined}
            aria-expanded={
              !sidebarCollapsed && hasChildren ? isExpanded : undefined
            }
          >
            <span className="theme-shell-nav-item__icon">
              {icon || <CompassOutlined />}
            </span>
            <span
              className={`theme-shell-nav-item__label min-w-0 truncate text-left ${
                hasChildren ? "" : "flex-1"
              }`}
            >
              {label}
            </span>
            {!sidebarCollapsed && hasChildren ? (
              <span
                aria-hidden
                className={`theme-shell-nav-item__toggle ${
                  isExpanded ? "is-expanded" : ""
                }`}
              >
                <RightOutlined />
              </span>
            ) : null}
          </button>
        </div>

        {!sidebarCollapsed && hasChildren ? (
          <div
            className={`theme-shell-subnav ${isExpanded ? "is-expanded" : ""}`}
          >
            <div className="theme-shell-subnav__inner space-y-0.5 pl-3.5">
              {children?.map((child) => (
                <button
                  key={child.key}
                  type="button"
                  className={`theme-shell-subnav-item ${
                    child.isActive ? "is-active" : ""
                  }`}
                  onClick={() => navigate(child.path)}
                >
                  <span className="theme-shell-subnav-item__icon">
                    {child.icon || icon || <CompassOutlined />}
                  </span>
                  <span className="truncate">{child.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );

    if (!sidebarCollapsed) {
      return <div key={key}>{navItem}</div>;
    }

    return (
      <Popover
        key={key}
        trigger={["hover"]}
        placement="rightTop"
        mouseEnterDelay={0.05}
        mouseLeaveDelay={0.12}
        overlayClassName="theme-shell-nav-flyout-popover"
        content={
          <div className="theme-shell-nav-flyout">
            <button
              type="button"
              className={`theme-shell-nav-flyout__primary ${
                isActive ? "is-active" : ""
              }`}
              onClick={onClick}
            >
              <span className="truncate">{label}</span>
            </button>

            {hasChildren ? (
              <div className="theme-shell-nav-flyout__children">
                {children?.map((child) => (
                  <button
                    key={child.key}
                    type="button"
                    className={`theme-shell-nav-flyout__child ${
                      child.isActive ? "is-active" : ""
                    }`}
                    onClick={() => navigate(child.path)}
                  >
                    <span className="theme-shell-subnav-item__icon">
                      {child.icon || icon || <CompassOutlined />}
                    </span>
                    <span className="truncate">{child.name}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        }
      >
        {navItem}
      </Popover>
    );
  };

  const renderSettingsAccountRoute = () => {
    if (!settingsRoute) return null;

    const isActive = location.pathname === config.routeKeys.settings.path;
    const label = t(settingsRoute.name);
    const displayName = userInfo?.nickname || userInfo?.username || t("user");
    const accountMenuItems = [
      {
        key: "settings",
        icon: <SettingOutlined />,
        label,
        onClick: () => navigate(config.routeKeys.settings.path),
      },
      {
        key: "profile",
        icon: <UserOutlined />,
        label: t("profile"),
        onClick: () => navigate(config.routeKeys.profile.path),
      },
      {
        key: "feedback",
        icon: <MessageOutlined />,
        label: t("menu.feedback"),
        onClick: () => void handleOpenFeedback(),
      },
      {
        type: "divider" as const,
      },
      {
        key: "logout",
        icon: <LogoutOutlined />,
        label: t("logout"),
        onClick: handleLogout,
        danger: true,
      },
    ];

    if (!requireAuth || !isLoggedIn) {
      return renderUtilityRoute({
        key: settingsRoute.key,
        name: settingsRoute.name,
        icon: settingsRoute.icon || <SettingOutlined />,
        isActive,
        onClick: () => navigate(config.routeKeys.settings.path),
      });
    }

    const accountButton = (
      <div
        className={`theme-shell-nav-item theme-shell-account-settings ${
          isActive ? "is-active" : ""
        } ${sidebarCollapsed ? "is-collapsed" : ""}`}
      >
        <button
          type="button"
          className="theme-shell-nav-item__main theme-shell-account-settings__main"
          aria-label={`${displayName} ${label}`}
          title={sidebarCollapsed ? `${displayName} · ${label}` : undefined}
        >
          <span className="theme-shell-nav-item__icon theme-shell-account-settings__avatar">
            <Avatar icon={<UserOutlined />} src={avatarUrl} size="small" />
          </span>
          <span className="theme-shell-nav-item__label theme-shell-account-settings__copy min-w-0 truncate text-left">
            <span className="theme-shell-account-settings__name">
              {displayName}
            </span>
          </span>
        </button>
      </div>
    );

    return (
      <Dropdown
        key={settingsRoute.key}
        trigger={["click"]}
        placement="topLeft"
        overlayClassName="theme-shell-account-menu"
        overlayStyle={{ minWidth: "176px" }}
        menu={{ items: accountMenuItems }}
      >
        {accountButton}
      </Dropdown>
    );
  };

  if (location.pathname === config.routeKeys.auth.path) {
    return <>{children}</>;
  }

  const sidebarDesktopWidth = sidebarCollapsed
    ? COLLAPSED_SIDEBAR_WIDTH
    : clampSidebarWidth(sidebarWidth);
  const rightRailDesktopWidth = rightRailCollapsed
    ? COLLAPSED_RIGHT_RAIL_WIDTH
    : clampRightRailWidth(rightRailWidth);
  const shellStyle = {
    "--theme-sidebar-width": `${sidebarDesktopWidth}px`,
    "--theme-right-rail-width": `${rightRailDesktopWidth}px`,
  } as CSSProperties;
  const sidebarStyle = {
    "--theme-sidebar-width": `${sidebarDesktopWidth}px`,
  } as CSSProperties;
  const rightRailStyle = {
    "--theme-right-rail-width": `${rightRailDesktopWidth}px`,
  } as CSSProperties;
  return (
    <div
      className={`theme-shell-stage flex h-screen flex-col ${
        isElectronEnv ? "theme-shell-stage--electron" : ""
      } ${sidebarCollapsed ? "is-left-collapsed" : "is-left-expanded"} ${
        rightRailCollapsed ? "is-right-collapsed" : "is-right-expanded"
      }`}
      style={shellStyle}
    >
      {renderShellWindowControls()}
      <div className="theme-shell-left-chrome">
        {renderShellToggleButton(
          "left",
          sidebarCollapsed,
          () => setSidebarCollapsed(!sidebarCollapsed),
          t("workspaceShell.expandSidebar"),
          t("workspaceShell.collapseSidebar"),
        )}
      </div>
      <div className="theme-shell-right-chrome">
        {renderShellToggleButton(
          "right",
          rightRailCollapsed,
          () => setRightRailCollapsed(!rightRailCollapsed),
          t("workspaceShell.expandRightRail"),
          t("workspaceShell.collapseRightRail"),
        )}
      </div>
      <div
        className={`theme-shell-frame flex min-h-0 flex-1 flex-col md:flex-row ${
          isElectronEnv ? "theme-shell-frame--electron" : ""
        } ${isResizingRightRail ? "is-resizing-right-rail" : ""}`}
      >
        <aside
          className={`theme-shell-sidebar w-full shrink-0 px-0 py-0 ${
            sidebarCollapsed ? "is-collapsed" : ""
          } ${isResizingSidebar ? "is-resizing" : ""}`}
          ref={(node) => {
            sidebarRef.current = node;
          }}
          style={sidebarStyle}
        >
          <div
            className="theme-shell-panel theme-shell-panel--sidebar flex h-full flex-col"
          >
            <div className="theme-shell-sidebar__toolbar">
              {!sidebarCollapsed ? (
                <div className="theme-shell-sidebar__switcher theme-shell-sidebar__switcher--hidden">
                  <div className="theme-shell-sidebar__switcher-track">
                    {serverProfiles.map((profile) => {
                      const isActive = profile.id === activeServerProfileId;
                      const isPending = profile.id === switchingProfileId;
                      const iconOption = getServerProfileIconOption(
                        profile.iconKey,
                        profile.mode,
                      );

                      return (
                        <Tooltip key={profile.id} title={profile.name}>
                          <span className="inline-flex">
                            <button
                              type="button"
                              className={`theme-workspace-chip ${
                                isActive ? "is-active" : ""
                              } ${isPending ? "is-pending" : ""}`}
                              onClick={() =>
                                void handleSwitchWorkspace(profile.id)
                              }
                              disabled={isSwitchingWorkspace}
                              aria-label={profile.name}
                              style={getServerProfileIconStyle(
                                profile.iconKey,
                                profile.mode,
                              )}
                            >
                              <span className="theme-workspace-chip__avatar">
                                {isPending ? (
                                  <LoadingOutlined spin />
                                ) : (
                                  iconOption.icon
                                )}
                              </span>
                              <span
                                className={`theme-workspace-chip__status ${
                                  isActive ? "is-active" : "is-inactive"
                                }`}
                              />
                            </button>
                          </span>
                        </Tooltip>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            <div
              className={`theme-shell-sidebar__nav mt-2 flex-1 overflow-y-auto ${
                sidebarCollapsed ? "pr-0" : "pr-1"
              }`}
            >
              <div className="space-y-0.5">
                {workspaceRoutes.map((route) => renderWorkspaceRoute(route))}
              </div>
            </div>

            {globalRoutes.length > 0 ? (
              <div className="theme-shell-sidebar__divider mt-2 shrink-0 pt-2">
                <div className="space-y-0.5">
                  {globalRoutes.map((route) => {
                        const routeBasePath = resolveRoutePath(route);
                        const childRoutes = (route.children || []).filter(
                          (child) => !child.hideInMenu,
                        );
                        const routePath =
                          route.key === config.routeKeys.aiAssistant.key
                            ? config.routeKeys.aiAssistantChat.path
                            : getRouteEntryPath(route);
                        const isActive =
                          currentMatch?.route.key === route.key ||
                          (currentMatch?.ancestors || []).some(
                            (ancestor) => ancestor.key === route.key,
                          ) ||
                          (route.key === config.routeKeys.discover.key &&
                            location.pathname.startsWith(
                              config.routeKeys.discover.path,
                            ));
                        const children = childRoutes.map((child) => {
                          const childPath = getRouteEntryPath(
                            child,
                            routeBasePath,
                          );
                          const isLegacyTranslationMode =
                            location.pathname ===
                              config.routeKeys.aiAssistant.path &&
                            new URLSearchParams(location.search).get("mode") ===
                              "translation";
                          const isChatChild =
                            child.key === config.routeKeys.aiAssistantChat.key;
                          const isImagesChild =
                            child.key ===
                            config.routeKeys.aiAssistantImages.key;
                          const isTranslationChild =
                            child.key ===
                            config.routeKeys.aiAssistantTranslation.key;
                          const childActive =
                            currentMatch?.route.key === child.key ||
                            (isChatChild &&
                              (location.pathname ===
                                config.routeKeys.aiAssistant.path ||
                                location.pathname ===
                                  config.routeKeys.aiAssistantChat.path) &&
                              !isLegacyTranslationMode) ||
                            (isImagesChild &&
                              location.pathname ===
                                config.routeKeys.aiAssistantImages.path) ||
                            (isTranslationChild && isLegacyTranslationMode);

                          return {
                            key: child.key,
                            name: t(child.name),
                            icon: child.icon,
                            path: childPath,
                            isActive: childActive,
                          };
                        });

                        return renderUtilityRoute({
                          key: route.key,
                          name: route.name,
                          icon: route.icon,
                          isActive,
                          onClick: () => navigate(routePath),
                          children,
                        });
                  })}
                </div>
              </div>
            ) : null}

            {settingsRoute ? (
              <div className="theme-shell-sidebar__account shrink-0">
                {renderSettingsAccountRoute()}
              </div>
            ) : null}
          </div>
        </aside>

        <div className="theme-shell-main-column flex min-h-0 flex-1 flex-col">
          <CustomTitleBar
            title={t("title")}
            titleBadge={titleBadge}
            isDarkMode={isDarkMode}
            hideBrand
            hideWindowControls
            userAction={
              <div className="flex items-center">{renderHeaderActions()}</div>
            }
            onElectronMinimize={
              isElectronEnv ? rendererIpc.minimizeWindow : undefined
            }
            onElectronMaximize={
              isElectronEnv ? rendererIpc.maximizeWindow : undefined
            }
            onElectronClose={
              isElectronEnv ? handleElectronClose : undefined
            }
            isElectronMaximized={
              isElectronEnv ? rendererIpc.isMaximized : undefined
            }
          />

          <div className="theme-shell-body flex min-h-0 flex-1">
            <main className="theme-shell-main min-w-0 flex-1 overflow-hidden pr-0 pb-3 pt-0 md:pr-0 md:pb-4 md:pt-0">
              <div
                className={`theme-shell-content relative h-full overflow-x-hidden px-3 py-4 md:px-4 md:py-5 ${
                  isFullHeightContentRoute
                    ? "theme-shell-content--tools overflow-y-hidden"
                    : "overflow-y-auto"
                } ${
                  isQuotationsRoute || isCompactManagementRoute
                    ? "theme-shell-content--management"
                    : ""
                } ${isQuotationsRoute ? "theme-shell-content--quotations" : ""}`}
              >
                {isSwitchingWorkspace ? (
                  <div className="theme-shell-content__overlay">
                    <LoadingOutlined spin />
                    <span>
                      {t("workspaceShell.switchingTo", {
                        name:
                          switchingProfile?.name ||
                          t("workspaceShell.defaultWorkspace"),
                      })}
                    </span>
                  </div>
                ) : null}
                <div
                  className={`${
                    isSwitchingWorkspace
                      ? "pointer-events-none opacity-70 transition-opacity duration-200"
                      : "transition-opacity duration-200"
                  } ${isFullHeightContentRoute ? "h-full" : ""}`}
                  key={
                    contentResetKey ||
                    `${activeServerProfileId}:${shellLocation.pathname}`
                  }
                >
                  {children}
                </div>
              </div>
            </main>
          </div>
        </div>

        <aside
          className={`theme-shell-right-rail shrink-0 ${
            rightRailCollapsed ? "is-collapsed" : ""
          } ${isResizingRightRail ? "is-resizing" : ""}`}
          ref={(node) => {
            rightRailRef.current = node;
          }}
          style={rightRailStyle}
          aria-hidden={rightRailCollapsed}
        >
          <div className="theme-shell-panel theme-shell-panel--right-rail">
            <div className="theme-shell-right-rail__body">
              <BusinessWorkspaceRail />
            </div>
          </div>
        </aside>

        <div
          className={`theme-shell-sidebar__resizer theme-shell-panel-edge-resizer theme-shell-panel-edge-resizer--left ${
            sidebarCollapsed ? "is-collapsed" : ""
          } ${isResizingSidebar ? "is-dragging" : ""}`}
          onMouseDown={startSidebarResize}
          aria-hidden="true"
        />

        <div
          className={`theme-shell-right-rail__resizer theme-shell-panel-edge-resizer theme-shell-panel-edge-resizer--right ${
            rightRailCollapsed ? "is-collapsed" : ""
          } ${isResizingRightRail ? "is-dragging" : ""}`}
          onMouseDown={startRightRailResize}
          aria-hidden="true"
        />
      </div>
      {requireAuth && isLoggedIn ? <UnreadMessageDock /> : null}
    </div>
  );
};
