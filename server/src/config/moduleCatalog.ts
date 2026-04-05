import type { ModuleDefinitionConfig } from "../models/license";
import { PERMISSION_CATALOG } from "./permissionCatalog";

const permissionCodesByResource = (resources: string[]): string[] =>
  PERMISSION_CATALOG.filter((item) => resources.includes(item.resource)).map(
    (item) => item.code,
  );

const MODULE_CATALOG_SOURCE = [
  {
    key: "dashboard",
    name: "仪表板",
    routeKeys: ["dashboard"],
    permissionCodes: ["dashboard:view"],
    defaultEnabled: false,
  },
  {
    key: "regular_tasks",
    name: "常规任务",
    routeKeys: ["job-tasks", "regular-tasks"],
    permissionCodes: permissionCodesByResource(["job_task", "regular_task"]),
    defaultEnabled: false,
  },
  {
    key: "recurring_tasks",
    name: "循环任务",
    routeKeys: ["job-tasks", "recurring-tasks"],
    permissionCodes: permissionCodesByResource(["recurring_task"]),
    defaultEnabled: false,
  },
  {
    key: "mold_list",
    name: "模具管理",
    routeKeys: ["mold-management", "mold-list"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "mold_developments",
    name: "模具开发",
    routeKeys: ["mold-management", "mold-developments"],
    permissionCodes: permissionCodesByResource(["mold_development"]),
    defaultEnabled: false,
  },
  {
    key: "mold_modifications",
    name: "改模管理",
    routeKeys: ["mold-management", "mold-modifications"],
    permissionCodes: permissionCodesByResource(["mold_modification"]),
    defaultEnabled: false,
  },
  {
    key: "projects_management",
    name: "项目管理",
    routeKeys: ["business", "projects-management"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "quotations_management",
    name: "报价管理",
    routeKeys: ["business", "quotations-management"],
    permissionCodes: permissionCodesByResource(["quotation"]),
    defaultEnabled: false,
  },
  {
    key: "product_management",
    name: "产品管理",
    routeKeys: ["products", "product-management"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "assembly_management",
    name: "装配管理",
    routeKeys: ["products", "assembly-management"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "style_management",
    name: "款式管理",
    routeKeys: ["products", "style-management"],
    permissionCodes: permissionCodesByResource(["product_style"]),
    defaultEnabled: false,
  },
  {
    key: "customers_management",
    name: "客户管理",
    routeKeys: ["partners", "customers-management"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "suppliers_management",
    name: "供应商管理",
    routeKeys: ["partners", "suppliers-management"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "plastics_management",
    name: "塑胶材料",
    routeKeys: ["materials", "plastics-management"],
    permissionCodes: permissionCodesByResource(["plastics_management"]),
    defaultEnabled: false,
  },
  {
    key: "steels_management",
    name: "钢材管理",
    routeKeys: ["materials", "steels-management"],
    permissionCodes: permissionCodesByResource(["steel_management"]),
    defaultEnabled: false,
  },
  {
    key: "chat",
    name: "聊天",
    routeKeys: ["my-chat", "chat"],
    permissionCodes: permissionCodesByResource(["chat"]),
    defaultEnabled: false,
  },
  {
    key: "contacts",
    name: "联系人",
    routeKeys: ["my-chat", "contacts"],
    permissionCodes: permissionCodesByResource(["chat"]),
    defaultEnabled: false,
  },
  {
    key: "favorites",
    name: "收藏夹",
    routeKeys: ["my-chat", "favorites"],
    permissionCodes: permissionCodesByResource(["chat"]),
    defaultEnabled: false,
  },
  {
    key: "roles_management",
    name: "角色管理",
    routeKeys: ["admin", "roles-management"],
    permissionCodes: permissionCodesByResource(["roles"]),
    defaultEnabled: false,
  },
  {
    key: "users_management",
    name: "用户管理",
    routeKeys: ["admin", "users-management"],
    permissionCodes: permissionCodesByResource(["users"]),
    defaultEnabled: false,
  },
  {
    key: "positions_management",
    name: "职务管理",
    routeKeys: ["admin", "positions-management"],
    permissionCodes: permissionCodesByResource(["users"]),
    defaultEnabled: false,
  },
  {
    key: "position_types_management",
    name: "职务类型管理",
    routeKeys: ["admin", "position-types-management"],
    permissionCodes: permissionCodesByResource(["users"]),
    defaultEnabled: false,
  },
  {
    key: "backend_scheduler",
    name: "后台任务调度",
    routeKeys: ["admin", "backendCronTask"],
    permissionCodes: permissionCodesByResource(["backend_cron_task", "tasks"]),
    defaultEnabled: false,
  },
] as const satisfies readonly ModuleDefinitionConfig[];

export type ModuleKey = (typeof MODULE_CATALOG_SOURCE)[number]["key"];

export const MODULE_CATALOG: ModuleDefinitionConfig[] = [
  ...MODULE_CATALOG_SOURCE,
];
