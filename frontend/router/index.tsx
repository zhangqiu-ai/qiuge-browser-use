// 导入开源组件
import { matchPath, RouteObject } from "react-router-dom";
import { lazy, ReactNode, Suspense } from "react";
import {
  DashboardOutlined,
  LoginOutlined,
  SettingOutlined,
  UserOutlined,
  ScheduleOutlined,
  ToolOutlined,
  CodeSandboxOutlined,
  TeamOutlined,
  ProjectOutlined,
  AppstoreOutlined,
  WechatOutlined,
  MessageOutlined,
  ContactsOutlined,
  StarOutlined,
  CompassOutlined,
  PictureOutlined,
  TranslationOutlined,
} from "@ant-design/icons";

// 导入自定义组件
import {
  Dashboard,
  Auth,
  Settings,
  Profile,
  BackendCronTask,
  Chat,
  Contacts,
  Favorites,
  Discover,
  AIAssistant,
  TranslationMini,
  Tools,
  Feedback,
  LicenseManagement,
  Users,
} from "../pages";
import config from "../../config";
import { Molds } from "../pages/Molds";
import { Customers } from "../pages/Customers";
import { Plastics } from "../pages/Plastics";
import { Projects } from "../pages/Projects";
import { MoldDevelopments } from "../pages/MoldDevelopments";
import { MoldModifications } from "../pages/MoldModifications";
import { Quotations } from "../pages/Quotations";
import { Roles } from "../pages/Roles";
import { PositionsManagement } from "../pages/Positions/PositionsManagement";
import { PositionTypesManagement } from "../pages/Positions/PositionTypesManagement";
import { Steels } from "../pages/Steels";
import { Suppliers } from "../pages/Suppliers";
import { StyleManagement } from "../pages/Products/StyleManagement";
import { ProductManagement } from "../pages/Products/ProductManagement";
import { RegularTasks, RecurringTasks } from "../pages/JobTasks";
import { AiProviderIcon } from "../components/AiProviderIcon";

const DiscoverImagePrompts = lazy(() =>
  import("../pages/Discover/ImagePrompts").then((module) => ({
    default: module.DiscoverImagePrompts,
  })),
);

export interface AppRoute {
  path: string;
  key: string;
  name: string;
  icon?: ReactNode;
  element?: ReactNode;
  children?: AppRoute[];
  hideInMenu?: boolean;
  navScope?: "workspace" | "global" | "utility";
  // Add a flag to mark routes that should only be accessible when authenticated
  requiresAuth?: boolean;
  // Deprecated: kept for compatibility with historical config.
  requiredAnyPermissions?: string[];
  requiredAllPermissions?: string[];
  requiresSuperuser?: boolean;
}

export const routes: AppRoute[] = [
  {
    path: config.routeKeys.dashboard.path,
    key: config.routeKeys.dashboard.key,
    name: config.routeKeys.dashboard.name,
    icon: <DashboardOutlined />,
    element: <Dashboard />,
    hideInMenu: false,
    navScope: "workspace",
    requiredAnyPermissions: ["dashboard:view"],
  },
  {
    path: config.routeKeys.jobTasks.path,
    key: config.routeKeys.jobTasks.key,
    name: config.routeKeys.jobTasks.name,
    icon: <UserOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    requiredAnyPermissions: [
      "job_task:read",
      "job_task:create",
      "job_task:update",
      "job_task:delete",
      "regular_task:read",
      "regular_task:create",
      "regular_task:update",
      "regular_task:delete",
      "recurring_task:read",
      "recurring_task:create",
      "recurring_task:update",
      "recurring_task:delete",
    ],
    children: [
      {
        path: config.routeKeys.regularTasks.path,
        key: config.routeKeys.regularTasks.key,
        name: config.routeKeys.regularTasks.name,
        element: <RegularTasks />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: [
          "regular_task:read",
          "regular_task:create",
          "regular_task:update",
          "regular_task:delete",
        ],
      },
      {
        path: config.routeKeys.recurringTasks.path,
        key: config.routeKeys.recurringTasks.key,
        name: config.routeKeys.recurringTasks.name,
        element: <RecurringTasks />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: [
          "recurring_task:read",
          "recurring_task:create",
          "recurring_task:update",
          "recurring_task:delete",
        ],
      },
    ],
  },
  {
    path: config.routeKeys.moldManagement.path,
    key: config.routeKeys.moldManagement.key,
    name: config.routeKeys.moldManagement.name,
    icon: <ToolOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    children: [
      {
        path: config.routeKeys.moldList.path,
        key: config.routeKeys.moldList.key,
        name: config.routeKeys.moldList.name,
        element: <Molds />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["mold:development:read", "data:view"],
      },
      {
        path: config.routeKeys.moldDevelopments.path,
        key: config.routeKeys.moldDevelopments.key,
        name: config.routeKeys.moldDevelopments.name,
        element: <MoldDevelopments />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: [
          "mold:development:read",
          "mold:development:create",
          "mold:development:update",
          "mold:development:delete",
        ],
      },
      {
        path: config.routeKeys.moldModifications.path,
        key: config.routeKeys.moldModifications.key,
        name: config.routeKeys.moldModifications.name,
        element: <MoldModifications />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: [
          "mold:modification:read",
          "mold:modification:create",
          "mold:modification:update",
          "mold:modification:delete",
        ],
      },
    ],
  },
  {
    path: config.routeKeys.products.path,
    key: config.routeKeys.products.key,
    name: config.routeKeys.products.name,
    icon: <AppstoreOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    children: [
      {
        path: config.routeKeys.productManagement.path,
        key: config.routeKeys.productManagement.key,
        name: config.routeKeys.productManagement.name,
        element: <ProductManagement />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.styleManagement.path,
        key: config.routeKeys.styleManagement.key,
        name: config.routeKeys.styleManagement.name,
        element: <StyleManagement />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: [
          "product_style:read",
          "product_style:create",
          "product_style:update",
          "product_style:delete",
        ],
      },
    ],
  },
  {
    path: config.routeKeys.business.path,
    key: config.routeKeys.business.key,
    name: config.routeKeys.business.name,
    icon: <ProjectOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    children: [
      {
        path: config.routeKeys.projectsManagement.path,
        key: config.routeKeys.projectsManagement.key,
        name: config.routeKeys.projectsManagement.name,
        element: <Projects />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.quotationsManagement.path,
        key: config.routeKeys.quotationsManagement.key,
        name: config.routeKeys.quotationsManagement.name,
        element: <Quotations />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: [
          "mold:quotation:read",
          "mold:quotation:create",
          "mold:quotation:update",
          "mold:quotation:approve",
          "mold:quotation:delete",
        ],
      },
    ],
  },
  {
    path: config.routeKeys.partners.path,
    key: config.routeKeys.partners.key,
    name: config.routeKeys.partners.name,
    icon: <TeamOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    children: [
      {
        path: config.routeKeys.customersManagement.path,
        key: config.routeKeys.customersManagement.key,
        name: config.routeKeys.customersManagement.name,
        element: <Customers />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.suppliersManagement.path,
        key: config.routeKeys.suppliersManagement.key,
        name: config.routeKeys.suppliersManagement.name,
        element: <Suppliers />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
    ],
  },
  {
    path: config.routeKeys.aiAssistant.path,
    key: config.routeKeys.aiAssistant.key,
    name: config.routeKeys.aiAssistant.name,
    icon: <AiProviderIcon iconKey="openai" />,
    element: <AIAssistant />,
    hideInMenu: false,
    navScope: "global",
    requiresAuth: true,
    children: [
      {
        path: config.routeKeys.aiAssistantChat.path,
        key: config.routeKeys.aiAssistantChat.key,
        name: config.routeKeys.aiAssistantChat.name,
        icon: <AiProviderIcon iconKey="openai" />,
        element: <AIAssistant />,
        hideInMenu: false,
        navScope: "global",
        requiresAuth: true,
      },
      {
        path: config.routeKeys.aiAssistantAgents.path,
        key: config.routeKeys.aiAssistantAgents.key,
        name: config.routeKeys.aiAssistantAgents.name,
        icon: <MessageOutlined />,
        element: <AIAssistant />,
        hideInMenu: true,
        navScope: "global",
        requiresAuth: true,
      },
      {
        path: config.routeKeys.aiAssistantImages.path,
        key: config.routeKeys.aiAssistantImages.key,
        name: config.routeKeys.aiAssistantImages.name,
        icon: <PictureOutlined />,
        element: <AIAssistant />,
        hideInMenu: true,
        navScope: "global",
        requiresAuth: true,
      },
      {
        path: config.routeKeys.aiAssistantTranslation.path,
        key: config.routeKeys.aiAssistantTranslation.key,
        name: config.routeKeys.aiAssistantTranslation.name,
        icon: <TranslationOutlined />,
        element: <AIAssistant />,
        hideInMenu: false,
        navScope: "global",
        requiresAuth: true,
      },
    ],
  },
  {
    path: config.routeKeys.translationMini.path,
    key: config.routeKeys.translationMini.key,
    name: config.routeKeys.translationMini.name,
    element: <TranslationMini />,
    hideInMenu: true,
    navScope: "utility",
    requiresAuth: true,
  },
  {
    path: config.routeKeys.feedback.path,
    key: config.routeKeys.feedback.key,
    name: config.routeKeys.feedback.name,
    icon: <MessageOutlined />,
    element: <Feedback />,
    hideInMenu: true,
    navScope: "utility",
  },
  {
    path: `${config.routeKeys.discoverImagePrompts.path}/:caseId`,
    key: config.routeKeys.discoverImagePrompts.key,
    name: config.routeKeys.discoverImagePrompts.name,
    icon: <CompassOutlined />,
    element: (
      <Suspense fallback={null}>
        <DiscoverImagePrompts />
      </Suspense>
    ),
    hideInMenu: true,
    navScope: "global",
    requiresAuth: true,
  },
  {
    path: config.routeKeys.discoverImagePrompts.path,
    key: config.routeKeys.discoverImagePrompts.key,
    name: config.routeKeys.discoverImagePrompts.name,
    icon: <CompassOutlined />,
    element: (
      <Suspense fallback={null}>
        <DiscoverImagePrompts />
      </Suspense>
    ),
    hideInMenu: true,
    navScope: "global",
    requiresAuth: true,
  },
  {
    path: config.routeKeys.discover.path,
    key: config.routeKeys.discover.key,
    name: config.routeKeys.discover.name,
    icon: <CompassOutlined />,
    element: <Discover />,
    hideInMenu: false,
    navScope: "global",
    requiresAuth: true,
  },
  {
    path: config.routeKeys.tools.path,
    key: config.routeKeys.tools.key,
    name: config.routeKeys.tools.name,
    icon: <ToolOutlined />,
    element: <Tools />,
    hideInMenu: false,
    navScope: "global",
    requiresAuth: true,
  },
  {
    path: config.routeKeys.auth.path,
    key: config.routeKeys.auth.key,
    name: config.routeKeys.auth.name,
    icon: <LoginOutlined />,
    element: <Auth />,
    hideInMenu: true,
    navScope: "utility",
  },
  {
    path: config.routeKeys.settings.path,
    key: config.routeKeys.settings.key,
    name: config.routeKeys.settings.name,
    icon: <SettingOutlined />,
    element: <Settings />,
    hideInMenu: false,
    navScope: "utility",
    requiresAuth: true,
  },
  {
    path: config.routeKeys.profile.path,
    key: config.routeKeys.profile.key,
    name: config.routeKeys.profile.name,
    icon: <UserOutlined />,
    element: <Profile />,
    hideInMenu: true,
    navScope: "utility",
    requiresAuth: true, // Profile should only be accessible when authenticated
  },
  {
    path: config.routeKeys.licenseManagement.path,
    key: config.routeKeys.licenseManagement.key,
    name: config.routeKeys.licenseManagement.name,
    element: <LicenseManagement />,
    hideInMenu: true,
    navScope: "utility",
    requiresAuth: true,
    requiresSuperuser: true,
  },
  {
    path: config.routeKeys.materials.path,
    key: config.routeKeys.materials.key,
    name: config.routeKeys.materials.name,
    icon: <CodeSandboxOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    requiredAnyPermissions: [
      "plastics_management:read",
      "steel_management:read",
    ],
    children: [
      {
        path: config.routeKeys.plasticsManagement.path,
        key: config.routeKeys.plasticsManagement.key,
        name: config.routeKeys.plasticsManagement.name,
        element: <Plastics />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["plastics_management:read"],
      },
      {
        path: config.routeKeys.steelsManagement.path,
        key: config.routeKeys.steelsManagement.key,
        name: config.routeKeys.steelsManagement.name,
        requiredAnyPermissions: ["steel_management:read"],
        element: <Steels />,
        hideInMenu: false,
        navScope: "workspace",
      },
    ],
  },
  {
    path: config.routeKeys.admin.path,
    key: config.routeKeys.admin.key,
    name: config.routeKeys.admin.name,
    icon: <SettingOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    requiredAnyPermissions: [
      "roles:manage",
      "users:manage",
      "backend_cron_task:access",
      "tasks:view",
      "tasks:manage",
      "tasks:execute",
    ],
    children: [
      {
        path: config.routeKeys.backendCronTask.path.replace(/^\//, ""),
        key: config.routeKeys.backendCronTask.key,
        name: config.routeKeys.backendCronTask.name,
        icon: <ScheduleOutlined />,
        element: <BackendCronTask />,
        hideInMenu: false,
        navScope: "workspace",
        requiresAuth: true,
        requiredAnyPermissions: [
          "backend_cron_task:access",
          "tasks:view",
          "tasks:manage",
          "tasks:execute",
        ],
      },
      {
        path: config.routeKeys.rolesManagement.path,
        key: config.routeKeys.rolesManagement.key,
        name: config.routeKeys.rolesManagement.name,
        element: <Roles />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["roles:manage"],
      },
      {
        path: config.routeKeys.usersManagement.path,
        key: config.routeKeys.usersManagement.key,
        name: config.routeKeys.usersManagement.name,
        element: <Users />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["users:manage"],
      },
      {
        path: config.routeKeys.positionsManagement.path,
        key: config.routeKeys.positionsManagement.key,
        name: config.routeKeys.positionsManagement.name,
        element: <PositionsManagement />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["users:manage"],
      },
      {
        path: config.routeKeys.positionTypesManagement.path,
        key: config.routeKeys.positionTypesManagement.key,
        name: config.routeKeys.positionTypesManagement.name,
        element: <PositionTypesManagement />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["users:manage"],
      },
    ],
  },
  {
    path: config.routeKeys.myChat.path,
    key: config.routeKeys.myChat.key,
    name: config.routeKeys.myChat.name,
    icon: <WechatOutlined />,
    hideInMenu: false,
    navScope: "workspace",
    requiredAnyPermissions: ["chat:access"],
    children: [
      {
        path: config.routeKeys.chat.path,
        key: config.routeKeys.chat.key,
        name: config.routeKeys.chat.name,
        icon: <MessageOutlined />,
        element: <Chat />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["chat:access"],
      },
      {
        path: config.routeKeys.contacts.path,
        key: config.routeKeys.contacts.key,
        name: config.routeKeys.contacts.name,
        icon: <ContactsOutlined />,
        element: <Contacts />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["chat:access"],
      },
      {
        path: config.routeKeys.favorites.path,
        key: config.routeKeys.favorites.key,
        name: config.routeKeys.favorites.name,
        icon: <StarOutlined />,
        element: <Favorites />,
        hideInMenu: false,
        navScope: "workspace",
        requiredAnyPermissions: ["chat:access"],
      },
    ],
  },
];

// Function to filter routes based on authentication requirements
export const getFilteredRoutes = (routes: AppRoute[]): AppRoute[] => {
  // If authentication is not required, filter out routes that specifically require auth
  if (!config.appConfig.requireAuth) {
    return routes.filter((route) => !route.requiresAuth);
  }

  // If authentication is required, return all routes
  return routes;
};

export const getRouteObjects = (routes: AppRoute[]): RouteObject[] => {
  // Filter routes based on authentication requirements
  const filteredRoutes = getFilteredRoutes(routes);

  return filteredRoutes.map((route) => {
    const routeObject: RouteObject = {
      path: route.path,
      element: route.element,
    };

    if (route.children) {
      routeObject.children = getRouteObjects(route.children);
    }

    return routeObject;
  });
};

// 根据后端下发的 route keys 过滤路由
export const filterRoutesByAllowedRouteKeys = (
  routes: AppRoute[],
  allowedRouteKeys: string[],
  _userPermissions?: string[],
  _isAdmin?: boolean,
  isSuperuser?: boolean,
): AppRoute[] => {
  const routeSet = new Set(allowedRouteKeys || []);

  const canAccess = (route: AppRoute): boolean => {
    if (route.key === config.routeKeys.auth.key) return true;
    if (
      route.key === config.routeKeys.aiAssistant.key ||
      route.key === config.routeKeys.aiAssistantChat.key ||
      route.key === config.routeKeys.aiAssistantAgents.key ||
      route.key === config.routeKeys.aiAssistantImages.key ||
      route.key === config.routeKeys.aiAssistantTranslation.key ||
      route.key === config.routeKeys.translationMini.key ||
      route.key === config.routeKeys.feedback.key ||
      route.key === config.routeKeys.discover.key ||
      route.key === config.routeKeys.discoverImagePrompts.key ||
      route.key === config.routeKeys.tools.key ||
      route.key === config.routeKeys.settings.key ||
      route.key === config.routeKeys.profile.key
    ) {
      return true;
    }
    if (route.requiresSuperuser) {
      return Boolean(isSuperuser);
    }
    return routeSet.has(route.key);
  };

  const walk = (list: AppRoute[]): AppRoute[] => {
    const result: AppRoute[] = [];
    for (const route of list) {
      const selfAllowed = canAccess(route);
      const filteredChildren = route.children
        ? walk(route.children)
        : undefined;
      const hasElement = !!route.element;
      const hasChildren = !!(filteredChildren && filteredChildren.length > 0);
      // Keep route when itself allowed, or when any child is allowed (parent container).
      if (
        (selfAllowed && (hasElement || hasChildren)) ||
        (!selfAllowed && hasChildren)
      ) {
        result.push({ ...route, children: filteredChildren });
      }
    }
    return result;
  };

  return walk(routes);
};

const normalizePath = (path: string): string => {
  if (!path) return "/";
  return path.startsWith("/") ? path : `/${path}`;
};

const joinRoutePath = (parentPath: string, childPath: string): string => {
  if (!childPath) return normalizePath(parentPath);
  if (childPath.startsWith("/")) return normalizePath(childPath);
  const normalizedParent = normalizePath(parentPath).replace(/\/$/, "");
  return `${normalizedParent}/${childPath}`.replace(/\/+/g, "/");
};

export const getFirstAccessiblePath = (
  routes: AppRoute[],
  parentPath = "",
): string | null => {
  for (const route of routes) {
    if (
      route.key === config.routeKeys.auth.key ||
      route.key === config.routeKeys.feedback.key ||
      route.key === config.routeKeys.settings.key ||
      route.key === config.routeKeys.profile.key ||
      route.key === config.routeKeys.licenseManagement.key
    ) {
      continue;
    }

    const currentPath = joinRoutePath(parentPath, route.path);
    if (route.element) {
      return currentPath;
    }

    if (route.children?.length) {
      const childPath = getFirstAccessiblePath(route.children, currentPath);
      if (childPath) {
        return childPath;
      }
    }
  }

  return null;
};

export const getRoutesByNavScope = (
  routeList: AppRoute[],
  navScope: NonNullable<AppRoute["navScope"]>,
): AppRoute[] =>
  routeList.filter((route) => (route.navScope || "workspace") === navScope);

interface AppRouteMatch {
  route: AppRoute;
  fullPath: string;
  ancestors: AppRoute[];
}

export const findRouteMatchByPathname = (
  routeList: AppRoute[],
  pathname: string,
  parentPath = "",
  ancestors: AppRoute[] = [],
): AppRouteMatch | null => {
  for (const route of routeList) {
    const fullPath = joinRoutePath(parentPath, route.path);

    if (matchPath({ path: fullPath, end: true }, pathname)) {
      if (route.element) {
        return { route, fullPath, ancestors };
      }
    }

    if (route.children?.length) {
      const childMatch = findRouteMatchByPathname(
        route.children,
        pathname,
        fullPath,
        [...ancestors, route],
      );
      if (childMatch) {
        return childMatch;
      }
    }

    if (matchPath({ path: `${fullPath}/*`, end: false }, pathname)) {
      if (route.element) {
        return { route, fullPath, ancestors };
      }
    }
  }

  return null;
};
