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
    key: "job_tasks",
    name: "任务管理",
    routeKeys: ["job-tasks", "regular-tasks", "recurring-tasks"],
    permissionCodes: permissionCodesByResource([
      "job_task",
      "regular_task",
      "recurring_task",
    ]),
    defaultEnabled: false,
  },
  {
    key: "mold_management",
    name: "模具管理",
    routeKeys: [
      "mold-management",
      "mold-list",
      "mold-developments",
      "mold-modifications",
    ],
    permissionCodes: permissionCodesByResource([
      "data",
      "mold_development",
      "mold_modification",
    ]),
    defaultEnabled: false,
  },
  {
    key: "business",
    name: "业务管理",
    routeKeys: ["business", "projects-management", "quotations-management"],
    permissionCodes: permissionCodesByResource(["quotation", "data"]),
    defaultEnabled: false,
  },
  {
    key: "products",
    name: "产品管理",
    routeKeys: [
      "products",
      "product-management",
      "assembly-management",
      "style-management",
    ],
    permissionCodes: permissionCodesByResource(["data", "product_style"]),
    defaultEnabled: false,
  },
  {
    key: "partners",
    name: "合作方管理",
    routeKeys: ["partners", "customers-management", "suppliers-management"],
    permissionCodes: permissionCodesByResource(["data"]),
    defaultEnabled: false,
  },
  {
    key: "materials",
    name: "材料管理",
    routeKeys: ["materials", "plastics-management", "steels-management"],
    permissionCodes: permissionCodesByResource([
      "plastics_management",
      "steel_management",
    ]),
    defaultEnabled: false,
  },
  {
    key: "chat",
    name: "聊天协作",
    routeKeys: ["my-chat", "chat", "contacts", "favorites"],
    permissionCodes: permissionCodesByResource(["chat"]),
    defaultEnabled: false,
  },
  {
    key: "admin_tools",
    name: "后台管理",
    routeKeys: [
      "admin",
      "roles-management",
      "users-management",
      "positions-management",
      "position-types-management",
    ],
    permissionCodes: permissionCodesByResource(["roles", "users"]),
    defaultEnabled: false,
  },
  {
    key: "backend_scheduler",
    name: "后台任务调度",
    routeKeys: ["backendCronTask"],
    permissionCodes: permissionCodesByResource(["backend_cron_task", "tasks"]),
    defaultEnabled: false,
  },
] as const satisfies readonly ModuleDefinitionConfig[];

export type ModuleKey = (typeof MODULE_CATALOG_SOURCE)[number]["key"];

export const MODULE_CATALOG: ModuleDefinitionConfig[] = [
  ...MODULE_CATALOG_SOURCE,
];
