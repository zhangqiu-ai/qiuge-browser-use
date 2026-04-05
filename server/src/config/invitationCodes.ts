import { MODULE_CATALOG, type ModuleKey } from "./moduleCatalog";
import { GENERATED_INVITATION_CODE_GROUPS } from "./generatedInvitationCodes";

export interface InvitationCodeDefinition {
  code: string;
  packageKey: string;
  packageName: string;
  grantedModules: string[];
  description?: string;
}

type PackageModuleSwitches = Record<ModuleKey, boolean>;

const createModuleSwitches = (
  overrides: Partial<PackageModuleSwitches>,
): PackageModuleSwitches => {
  const baseSwitches = MODULE_CATALOG.reduce<PackageModuleSwitches>(
    (result, item) => {
      result[item.key as ModuleKey] = false;
      return result;
    },
    {} as PackageModuleSwitches,
  );

  return {
    ...baseSwitches,
    ...overrides,
  };
};

const PACKAGE_CONFIG = {
  free: {
    packageName: "免费",
    description: "可使用仪表盘、工作任务和聊天",
    modules: createModuleSwitches({
      dashboard: true,
      regular_tasks: true,
      recurring_tasks: false,
      mold_list: true,
      mold_developments: true,
      mold_modifications: true,
      projects_management: true,
      quotations_management: true,
      product_management: true,
      assembly_management: true,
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
    packageName: "PLUS",
    description: "可使用除后台任务调度外的全部功能",
    modules: createModuleSwitches({
      dashboard: true,
      regular_tasks: true,
      recurring_tasks: false,
      mold_list: true,
      mold_developments: true,
      mold_modifications: true,
      projects_management: true,
      quotations_management: true,
      product_management: true,
      assembly_management: true,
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
    packageName: "PRO",
    description: "可使用全部功能",
    modules: createModuleSwitches({
      dashboard: true,
      regular_tasks: true,
      recurring_tasks: false,
      mold_list: true,
      mold_developments: true,
      mold_modifications: true,
      projects_management: true,
      quotations_management: true,
      product_management: true,
      assembly_management: true,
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
} satisfies Record<
  string,
  {
    packageName: string;
    description: string;
    modules: PackageModuleSwitches;
  }
>;

const getGrantedModules = (modules: PackageModuleSwitches): ModuleKey[] =>
  (Object.entries(modules) as [ModuleKey, boolean][])
    .filter(([, enabled]) => enabled)
    .map(([key]) => key);

const getPackageConfig = (packageKey: string) => {
  const config = PACKAGE_CONFIG[packageKey as keyof typeof PACKAGE_CONFIG];
  if (!config) return null;
  return config;
};

const normalizeInvitationCode = (code: string) => code.trim().toUpperCase();

const buildDefinitions = (): InvitationCodeDefinition[] =>
  GENERATED_INVITATION_CODE_GROUPS.flatMap((group) => {
    const packageConfig = getPackageConfig(group.packageKey);
    const grantedModules = packageConfig
      ? getGrantedModules(packageConfig.modules)
      : [];

    return group.codes.map((code) => ({
      code: normalizeInvitationCode(code),
      packageKey: group.packageKey,
      packageName: packageConfig?.packageName || group.packageName,
      grantedModules,
      description: packageConfig?.description,
    }));
  });

export const INVITATION_CODE_CATALOG: InvitationCodeDefinition[] =
  buildDefinitions();

const INVITATION_CODE_MAP = new Map(
  INVITATION_CODE_CATALOG.map((item) => [item.code, item]),
);

export interface InvitationValidationResult {
  valid: boolean;
  active: boolean;
  message: string;
  package_key: string | null;
  package_name: string | null;
  granted_modules: string[];
}

export const getInvitationCodeDefinition = (
  code: string,
): InvitationCodeDefinition | null => {
  if (typeof code !== "string") return null;
  return INVITATION_CODE_MAP.get(normalizeInvitationCode(code)) || null;
};

export const validateInvitationCode = (
  code: string,
): InvitationValidationResult => {
  const normalizedCode = normalizeInvitationCode(code);

  if (!/^[A-Z0-9]{12}$/.test(normalizedCode)) {
    return {
      valid: false,
      active: false,
      package_key: null,
      package_name: null,
      granted_modules: [],
      message: "邀请码格式不正确，必须是12位字母或数字",
    };
  }

  const definition = getInvitationCodeDefinition(normalizedCode);
  if (!definition) {
    return {
      valid: false,
      active: false,
      package_key: null,
      package_name: null,
      granted_modules: [],
      message: "邀请码无效",
    };
  }

  return {
    valid: true,
    active: true,
    package_key: definition.packageKey,
    package_name: definition.packageName,
    granted_modules: definition.grantedModules,
    message: `邀请码有效，当前对应${definition.packageName}`,
  };
};
