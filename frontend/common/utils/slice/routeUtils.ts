import { AppRoute } from "../../../router";
import i18next from "i18next";
import config from "../../../../config";

// Filter routes based on authentication mode
export const filterRoutesByAuth = (routes: AppRoute[]): AppRoute[] => {
  // If authentication is required, show all routes
  if (config.appConfig.requireAuth) {
    return routes;
  }

  // If authentication is not required, filter out routes that specifically require auth
  return routes.filter((route) => {
    // Skip routes that require authentication when auth is disabled
    if (route.requiresAuth) {
      return false;
    }

    // Process children routes recursively
    if (route.children && route.children.length > 0) {
      route.children = filterRoutesByAuth(route.children);
    }

    return true;
  });
};

export const processRoutes = (routes: AppRoute[]): AppRoute[] => {
  // First filter routes based on auth requirements
  const filteredRoutes = filterRoutesByAuth(routes);

  // Then apply translations and other processing
  return filteredRoutes.map((route) => ({
    ...route,
    name: i18next.t(route.name),
    children: route.children ? processRoutes(route.children) : undefined,
  }));
};

// 专门用于菜单构建的路由处理函数，不额外过滤权限
export const processMenuRoutes = (routes: AppRoute[]): AppRoute[] => {
  return routes.map((route) => ({
    ...route,
    name: i18next.t(route.name),
    children: route.children ? processMenuRoutes(route.children) : undefined,
  }));
};
