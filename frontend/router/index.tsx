// 导入开源组件
import { RouteObject } from "react-router-dom";
import { ReactNode } from "react";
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
import { AssemblyManagement } from "../pages/Products/AssemblyManagement";
import { StyleManagement } from "../pages/Products/StyleManagement";
import { ProductManagement } from "../pages/Products/ProductManagement";
import { RegularTasks, RecurringTasks } from "../pages/JobTasks";

export interface AppRoute {
  path: string;
  key: string;
  name: string;
  icon?: ReactNode;
  element?: ReactNode;
  children?: AppRoute[];
  hideInMenu?: boolean;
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
    requiredAnyPermissions: ["dashboard:view"],
  },
  {
    path: config.routeKeys.jobTasks.path,
    key: config.routeKeys.jobTasks.key,
    name: config.routeKeys.jobTasks.name,
    icon: <UserOutlined />,
    hideInMenu: false,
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
    children: [
      {
        path: config.routeKeys.moldList.path,
        key: config.routeKeys.moldList.key,
        name: config.routeKeys.moldList.name,
        element: <Molds />,
        hideInMenu: false,
        requiredAnyPermissions: ["mold:development:read", "data:view"],
      },
      {
        path: config.routeKeys.moldDevelopments.path,
        key: config.routeKeys.moldDevelopments.key,
        name: config.routeKeys.moldDevelopments.name,
        element: <MoldDevelopments />,
        hideInMenu: false,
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
    children: [
      {
        path: config.routeKeys.productManagement.path,
        key: config.routeKeys.productManagement.key,
        name: config.routeKeys.productManagement.name,
        element: <ProductManagement />,
        hideInMenu: false,
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.assemblyManagement.path,
        key: config.routeKeys.assemblyManagement.key,
        name: config.routeKeys.assemblyManagement.name,
        element: <AssemblyManagement />,
        hideInMenu: false,
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.styleManagement.path,
        key: config.routeKeys.styleManagement.key,
        name: config.routeKeys.styleManagement.name,
        element: <StyleManagement />,
        hideInMenu: false,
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
    children: [
      {
        path: config.routeKeys.projectsManagement.path,
        key: config.routeKeys.projectsManagement.key,
        name: config.routeKeys.projectsManagement.name,
        element: <Projects />,
        hideInMenu: false,
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.quotationsManagement.path,
        key: config.routeKeys.quotationsManagement.key,
        name: config.routeKeys.quotationsManagement.name,
        element: <Quotations />,
        hideInMenu: false,
        requiredAnyPermissions: [
          "mold:quotation:read",
          "mold:quotation:create",
          "mold:quotation:update",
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
    children: [
      {
        path: config.routeKeys.customersManagement.path,
        key: config.routeKeys.customersManagement.key,
        name: config.routeKeys.customersManagement.name,
        element: <Customers />,
        hideInMenu: false,
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
      {
        path: config.routeKeys.suppliersManagement.path,
        key: config.routeKeys.suppliersManagement.key,
        name: config.routeKeys.suppliersManagement.name,
        element: <Suppliers />,
        hideInMenu: false,
        requiredAnyPermissions: ["data:view", "data:manage"],
      },
    ],
  },
  {
    path: config.routeKeys.auth.path,
    key: config.routeKeys.auth.key,
    name: config.routeKeys.auth.name,
    icon: <LoginOutlined />,
    element: <Auth />,
    hideInMenu: true,
  },
  {
    path: config.routeKeys.settings.path,
    key: config.routeKeys.settings.key,
    name: config.routeKeys.settings.name,
    icon: <SettingOutlined />,
    element: <Settings />,
    hideInMenu: false,
    requiresAuth: true,
  },
  {
    path: config.routeKeys.profile.path,
    key: config.routeKeys.profile.key,
    name: config.routeKeys.profile.name,
    icon: <UserOutlined />,
    element: <Profile />,
    hideInMenu: true,
    requiresAuth: true, // Profile should only be accessible when authenticated
  },
  {
    path: config.routeKeys.licenseManagement.path,
    key: config.routeKeys.licenseManagement.key,
    name: config.routeKeys.licenseManagement.name,
    element: <LicenseManagement />,
    hideInMenu: true,
    requiresAuth: true,
    requiresSuperuser: true,
  },
  {
    path: config.routeKeys.materials.path,
    key: config.routeKeys.materials.key,
    name: config.routeKeys.materials.name,
    icon: <CodeSandboxOutlined />,
    hideInMenu: false,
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
        requiredAnyPermissions: ["plastics_management:read"],
      },
      {
        path: config.routeKeys.steelsManagement.path,
        key: config.routeKeys.steelsManagement.key,
        name: config.routeKeys.steelsManagement.name,
        requiredAnyPermissions: ["steel_management:read"],
        element: <Steels />,
        hideInMenu: false,
      },
    ],
  },
  {
    path: config.routeKeys.admin.path,
    key: config.routeKeys.admin.key,
    name: config.routeKeys.admin.name,
    icon: <SettingOutlined />,
    hideInMenu: false,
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
        requiredAnyPermissions: ["roles:manage"],
      },
      {
        path: config.routeKeys.usersManagement.path,
        key: config.routeKeys.usersManagement.key,
        name: config.routeKeys.usersManagement.name,
        element: <Users />,
        hideInMenu: false,
        requiredAnyPermissions: ["users:manage"],
      },
      {
        path: config.routeKeys.positionsManagement.path,
        key: config.routeKeys.positionsManagement.key,
        name: config.routeKeys.positionsManagement.name,
        element: <PositionsManagement />,
        hideInMenu: false,
        requiredAnyPermissions: ["users:manage"],
      },
      {
        path: config.routeKeys.positionTypesManagement.path,
        key: config.routeKeys.positionTypesManagement.key,
        name: config.routeKeys.positionTypesManagement.name,
        element: <PositionTypesManagement />,
        hideInMenu: false,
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
    requiredAnyPermissions: ["chat:access"],
    children: [
      {
        path: config.routeKeys.chat.path,
        key: config.routeKeys.chat.key,
        name: config.routeKeys.chat.name,
        icon: <MessageOutlined />,
        element: <Chat />,
        hideInMenu: false,
        requiredAnyPermissions: ["chat:access"],
      },
      {
        path: config.routeKeys.contacts.path,
        key: config.routeKeys.contacts.key,
        name: config.routeKeys.contacts.name,
        icon: <ContactsOutlined />,
        element: <Contacts />,
        hideInMenu: false,
        requiredAnyPermissions: ["chat:access"],
      },
      {
        path: config.routeKeys.favorites.path,
        key: config.routeKeys.favorites.key,
        name: config.routeKeys.favorites.name,
        icon: <StarOutlined />,
        element: <Favorites />,
        hideInMenu: false,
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
  userPermissions: string[] = [],
  _isAdmin?: boolean,
  isSuperuser?: boolean,
): AppRoute[] => {
  const routeSet = new Set(allowedRouteKeys || []);
  const permissionSet = new Set(userPermissions || []);

  const hasPermissionByRouteRule = (route: AppRoute): boolean => {
    const anyPerms = route.requiredAnyPermissions || [];
    const allPerms = route.requiredAllPermissions || [];
    if (anyPerms.length === 0 && allPerms.length === 0) return false;
    const anyOk =
      anyPerms.length === 0 || anyPerms.some((perm) => permissionSet.has(perm));
    const allOk =
      allPerms.length === 0 ||
      allPerms.every((perm) => permissionSet.has(perm));
    return anyOk && allOk;
  };

  const canAccess = (route: AppRoute): boolean => {
    if (route.key === config.routeKeys.auth.key) return true;
    if (
      route.key === config.routeKeys.settings.key ||
      route.key === config.routeKeys.profile.key
    ) {
      return true;
    }
    if (route.requiresSuperuser) {
      return Boolean(isSuperuser);
    }
    // Priority: explicit route-key grant, fallback to permission-rule evaluation.
    if (routeSet.has(route.key)) return true;
    return hasPermissionByRouteRule(route);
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
