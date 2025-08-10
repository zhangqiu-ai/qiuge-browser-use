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
} from "@ant-design/icons";

// 导入自定义组件
import { Dashboard, Auth, Settings, Profile, BackendCronTask } from "../pages";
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
import { ProductManagement } from "../pages/Products/ProductManagement";
import { PersonalTasks } from "../pages/PersonalTasks";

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
}

export const routes: AppRoute[] = [
  {
    path: config.routeKeys.dashboard.path,
    key: config.routeKeys.dashboard.key,
    name: config.routeKeys.dashboard.name,
    icon: <DashboardOutlined />,
    element: <Dashboard />,
    hideInMenu: false,
  },
  {
    path: config.routeKeys.personalTasks.path,
    key: config.routeKeys.personalTasks.key,
    name: config.routeKeys.personalTasks.name,
    icon: <UserOutlined />,
    element: <PersonalTasks />,
    hideInMenu: false,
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
      },
      {
        path: config.routeKeys.quotationsManagement.path,
        key: config.routeKeys.quotationsManagement.key,
        name: config.routeKeys.quotationsManagement.name,
        element: <Quotations />,
        hideInMenu: false,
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
      },
      {
        path: config.routeKeys.assemblyManagement.path,
        key: config.routeKeys.assemblyManagement.key,
        name: config.routeKeys.assemblyManagement.name,
        element: <AssemblyManagement />,
        hideInMenu: false,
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
      },
      {
        path: config.routeKeys.moldDevelopments.path,
        key: config.routeKeys.moldDevelopments.key,
        name: config.routeKeys.moldDevelopments.name,
        element: <MoldDevelopments />,
        hideInMenu: false,
      },
      {
        path: config.routeKeys.moldModifications.path,
        key: config.routeKeys.moldModifications.key,
        name: config.routeKeys.moldModifications.name,
        element: <MoldModifications />,
        hideInMenu: false,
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
      },
      {
        path: config.routeKeys.suppliersManagement.path,
        key: config.routeKeys.suppliersManagement.key,
        name: config.routeKeys.suppliersManagement.name,
        element: <Suppliers />,
        hideInMenu: false,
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
    path: config.routeKeys.backendCronTask.path,
    key: config.routeKeys.backendCronTask.key,
    name: config.routeKeys.backendCronTask.name,
    icon: <ScheduleOutlined />,
    element: <BackendCronTask />,
    hideInMenu: true,
  },
  {
    path: config.routeKeys.materials.path,
    key: config.routeKeys.materials.key,
    name: config.routeKeys.materials.name,
    icon: <CodeSandboxOutlined />,
    hideInMenu: false,
    children: [
      {
        path: config.routeKeys.plasticsManagement.path,
        key: config.routeKeys.plasticsManagement.key,
        name: config.routeKeys.plasticsManagement.name,
        element: <Plastics />,
        hideInMenu: false,
      },
      {
        path: config.routeKeys.steelsManagement.path,
        key: config.routeKeys.steelsManagement.key,
        name: config.routeKeys.steelsManagement.name,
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
    children: [
      {
        path: config.routeKeys.rolesManagement.path,
        key: config.routeKeys.rolesManagement.key,
        name: config.routeKeys.rolesManagement.name,
        element: <Roles />,
        hideInMenu: false,
      },
      {
        path: config.routeKeys.positionsManagement.path,
        key: config.routeKeys.positionsManagement.key,
        name: config.routeKeys.positionsManagement.name,
        element: <PositionsManagement />,
        hideInMenu: false,
      },
      {
        path: config.routeKeys.positionTypesManagement.path,
        key: config.routeKeys.positionTypesManagement.key,
        name: config.routeKeys.positionTypesManagement.name,
        element: <PositionTypesManagement />,
        hideInMenu: false,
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
