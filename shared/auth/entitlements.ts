export const ENTITLEMENT_TIER_KEYS = ["free", "plus", "pro"] as const;

export type EntitlementTierKey = (typeof ENTITLEMENT_TIER_KEYS)[number];

export interface SharedModuleDefinition {
  key: string;
  name: string;
  description?: string;
  routeKeys: string[];
  permissionResources: string[];
  defaultEnabled?: boolean;
  isActive?: boolean;
}

export interface EntitlementTierConfig {
  key: EntitlementTierKey;
  name: string;
  description: string;
  modules: Record<string, boolean>;
}

export interface EntitlementSnapshot {
  tierKey: EntitlementTierKey;
  tierName: string;
  moduleAllowKeys: string[];
  moduleDenyKeys: string[];
  effectiveModuleKeys: string[];
  allowedRouteKeys: string[];
}

export const SHARED_MODULE_CATALOG = [
  {
    key: "dashboard",
    name: "仪表板",
    routeKeys: ["dashboard"],
    permissionResources: ["dashboard"],
    defaultEnabled: false,
  },
  {
    key: "regular_tasks",
    name: "常规任务",
    routeKeys: ["job-tasks", "regular-tasks"],
    permissionResources: ["job_task", "regular_task"],
    defaultEnabled: false,
  },
  {
    key: "recurring_tasks",
    name: "循环任务",
    routeKeys: ["job-tasks", "recurring-tasks"],
    permissionResources: ["recurring_task"],
    defaultEnabled: false,
  },
  {
    key: "mold_list",
    name: "模具管理",
    routeKeys: ["mold-management", "mold-list"],
    permissionResources: ["data"],
    defaultEnabled: false,
  },
  {
    key: "mold_developments",
    name: "模具开发",
    routeKeys: ["mold-management", "mold-developments"],
    permissionResources: ["mold_development"],
    defaultEnabled: false,
  },
  {
    key: "mold_modifications",
    name: "改模管理",
    routeKeys: ["mold-management", "mold-modifications"],
    permissionResources: ["mold_modification"],
    defaultEnabled: false,
  },
  {
    key: "projects_management",
    name: "项目管理",
    routeKeys: ["business", "projects-management"],
    permissionResources: ["data"],
    defaultEnabled: false,
  },
  {
    key: "quotations_management",
    name: "报价管理",
    routeKeys: ["business", "quotations-management"],
    permissionResources: ["quotation"],
    defaultEnabled: false,
  },
  {
    key: "product_management",
    name: "产品管理",
    routeKeys: ["products", "product-management"],
    permissionResources: ["data"],
    defaultEnabled: false,
  },
  {
    key: "style_management",
    name: "款式管理",
    routeKeys: ["products", "style-management"],
    permissionResources: ["product_style"],
    defaultEnabled: false,
  },
  {
    key: "customers_management",
    name: "客户管理",
    routeKeys: ["partners", "customers-management"],
    permissionResources: ["data"],
    defaultEnabled: false,
  },
  {
    key: "suppliers_management",
    name: "供应商管理",
    routeKeys: ["partners", "suppliers-management"],
    permissionResources: ["data"],
    defaultEnabled: false,
  },
  {
    key: "plastics_management",
    name: "塑胶材料",
    routeKeys: ["materials", "plastics-management"],
    permissionResources: ["plastics_management"],
    defaultEnabled: false,
  },
  {
    key: "steels_management",
    name: "钢材管理",
    routeKeys: ["materials", "steels-management"],
    permissionResources: ["steel_management"],
    defaultEnabled: false,
  },
  {
    key: "chat",
    name: "聊天",
    routeKeys: ["my-chat", "chat"],
    permissionResources: ["chat"],
    defaultEnabled: false,
  },
  {
    key: "contacts",
    name: "联系人",
    routeKeys: ["my-chat", "contacts"],
    permissionResources: ["chat"],
    defaultEnabled: false,
  },
  {
    key: "favorites",
    name: "收藏夹",
    routeKeys: ["my-chat", "favorites"],
    permissionResources: ["chat"],
    defaultEnabled: false,
  },
  {
    key: "roles_management",
    name: "角色管理",
    routeKeys: ["admin", "roles-management"],
    permissionResources: ["roles"],
    defaultEnabled: false,
  },
  {
    key: "users_management",
    name: "用户管理",
    routeKeys: ["admin", "users-management"],
    permissionResources: ["users"],
    defaultEnabled: false,
  },
  {
    key: "positions_management",
    name: "职务管理",
    routeKeys: ["admin", "positions-management"],
    permissionResources: ["users"],
    defaultEnabled: false,
  },
  {
    key: "position_types_management",
    name: "职务类型管理",
    routeKeys: ["admin", "position-types-management"],
    permissionResources: ["users"],
    defaultEnabled: false,
  },
  {
    key: "backend_scheduler",
    name: "后台任务调度",
    routeKeys: ["admin", "backendCronTask"],
    permissionResources: ["backend_cron_task", "tasks"],
    defaultEnabled: false,
  },
] as const satisfies readonly SharedModuleDefinition[];

export type ModuleKey = (typeof SHARED_MODULE_CATALOG)[number]["key"];

const MODULE_KEY_SET = new Set<string>(
  SHARED_MODULE_CATALOG.map((module) => module.key),
);

const createModuleSwitches = (
  overrides: Partial<Record<ModuleKey, boolean>>,
): Record<ModuleKey, boolean> => {
  const baseSwitches = SHARED_MODULE_CATALOG.reduce<Record<ModuleKey, boolean>>(
    (result, item) => {
      result[item.key] = false;
      return result;
    },
    {} as Record<ModuleKey, boolean>,
  );

  return {
    ...baseSwitches,
    ...overrides,
  };
};

export const ENTITLEMENT_TIER_CONFIGS = {
  free: {
    key: "free",
    name: "免费",
    description: "可使用仪表盘、工作任务和聊天",
    modules: createModuleSwitches({
      dashboard: true,
      regular_tasks: true,
      recurring_tasks: false,
      mold_list: true,
      mold_developments: true,
      mold_modifications: true,
      projects_management: true,
      product_management: true,
      style_management: true,
      customers_management: true,
      suppliers_management: true,
      plastics_management: true,
      steels_management: true,
      chat: true,
      contacts: true,
      favorites: true,
      roles_management: true,
      users_management: true,
      positions_management: true,
      position_types_management: true,
    }),
  },
  plus: {
    key: "plus",
    name: "PLUS",
    description: "可使用除后台任务调度外的全部功能",
    modules: createModuleSwitches({
      dashboard: true,
      regular_tasks: true,
      recurring_tasks: false,
      mold_list: true,
      mold_developments: true,
      mold_modifications: true,
      projects_management: true,
      product_management: true,
      style_management: true,
      customers_management: true,
      suppliers_management: true,
      plastics_management: true,
      steels_management: true,
      chat: true,
      contacts: true,
      favorites: true,
    }),
  },
  pro: {
    key: "pro",
    name: "PRO",
    description: "可使用全部功能",
    modules: createModuleSwitches({
      dashboard: true,
      regular_tasks: true,
      recurring_tasks: false,
      mold_list: true,
      mold_developments: true,
      mold_modifications: true,
      projects_management: true,
      product_management: true,
      style_management: true,
      customers_management: true,
      suppliers_management: true,
      plastics_management: true,
      steels_management: true,
      chat: true,
      contacts: true,
      favorites: true,
      roles_management: true,
      users_management: true,
      positions_management: true,
      position_types_management: true,
      backend_scheduler: true,
    }),
  },
} as const satisfies Record<EntitlementTierKey, EntitlementTierConfig>;

export const DEFAULT_ENTITLEMENT_TIER_KEY: EntitlementTierKey = "free";

export const isEntitlementTierKey = (
  value: unknown,
): value is EntitlementTierKey =>
  typeof value === "string" &&
  ENTITLEMENT_TIER_KEYS.includes(value as EntitlementTierKey);

export const normalizeEntitlementTierKey = (
  value: unknown,
): EntitlementTierKey =>
  isEntitlementTierKey(value) ? value : DEFAULT_ENTITLEMENT_TIER_KEY;

export const normalizeModuleKeys = (value: unknown): ModuleKey[] => {
  const items = Array.isArray(value) ? value : [];
  return Array.from(
    new Set(
      items
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item): item is ModuleKey => MODULE_KEY_SET.has(item)),
    ),
  );
};

export const getTierModuleKeys = (tierKey: unknown): ModuleKey[] => {
  const tier = ENTITLEMENT_TIER_CONFIGS[normalizeEntitlementTierKey(tierKey)];
  return (Object.entries(tier.modules) as [ModuleKey, boolean][])
    .filter(([, enabled]) => enabled)
    .map(([key]) => key);
};

export const resolveEntitlementModuleKeys = ({
  tierKey,
  moduleAllowKeys,
  moduleDenyKeys,
}: {
  tierKey: unknown;
  moduleAllowKeys?: unknown;
  moduleDenyKeys?: unknown;
}): ModuleKey[] => {
  const effective = new Set<ModuleKey>(getTierModuleKeys(tierKey));
  normalizeModuleKeys(moduleAllowKeys).forEach((key) => effective.add(key));
  normalizeModuleKeys(moduleDenyKeys).forEach((key) => effective.delete(key));
  return Array.from(effective);
};

export const getRouteKeysForModuleKeys = (moduleKeys: unknown): string[] => {
  const moduleSet = new Set(normalizeModuleKeys(moduleKeys));
  const routeKeys = new Set<string>();
  SHARED_MODULE_CATALOG.forEach((module) => {
    if (!moduleSet.has(module.key)) return;
    module.routeKeys.forEach((key) => routeKeys.add(key));
  });
  return Array.from(routeKeys);
};

export const buildEntitlementSnapshot = ({
  tierKey,
  moduleAllowKeys,
  moduleDenyKeys,
}: {
  tierKey: unknown;
  moduleAllowKeys?: unknown;
  moduleDenyKeys?: unknown;
}): EntitlementSnapshot => {
  const normalizedTierKey = normalizeEntitlementTierKey(tierKey);
  const allowKeys = normalizeModuleKeys(moduleAllowKeys);
  const denyKeys = normalizeModuleKeys(moduleDenyKeys);
  const effectiveModuleKeys = resolveEntitlementModuleKeys({
    tierKey: normalizedTierKey,
    moduleAllowKeys: allowKeys,
    moduleDenyKeys: denyKeys,
  });

  return {
    tierKey: normalizedTierKey,
    tierName: ENTITLEMENT_TIER_CONFIGS[normalizedTierKey].name,
    moduleAllowKeys: allowKeys,
    moduleDenyKeys: denyKeys,
    effectiveModuleKeys,
    allowedRouteKeys: getRouteKeysForModuleKeys(effectiveModuleKeys),
  };
};

export const getEntitlementCatalog = () => ({
  tiers: ENTITLEMENT_TIER_KEYS.map((key) => {
    const tier = ENTITLEMENT_TIER_CONFIGS[key];
    return {
      key: tier.key,
      name: tier.name,
      description: tier.description,
      moduleKeys: getTierModuleKeys(tier.key),
    };
  }),
  modules: SHARED_MODULE_CATALOG.map((module) => ({
    key: module.key,
    name: module.name,
    description: "description" in module ? module.description || null : null,
    routeKeys: [...module.routeKeys],
  })),
});
