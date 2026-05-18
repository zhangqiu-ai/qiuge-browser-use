import { GENERATED_INVITATION_CODE_GROUPS } from "./generatedInvitationCodes";
import {
  ENTITLEMENT_TIER_CONFIGS,
  getTierModuleKeys,
} from "../../../shared/auth/entitlements";

export interface InvitationCodeDefinition {
  code: string;
  packageKey: string;
  packageName: string;
  grantedModules: string[];
  description?: string;
}

const getPackageConfig = (packageKey: string) => {
  const config =
    ENTITLEMENT_TIER_CONFIGS[
      packageKey as keyof typeof ENTITLEMENT_TIER_CONFIGS
    ];
  if (!config) return null;
  return config;
};

const normalizeInvitationCode = (code: string) => code.trim().toUpperCase();

const buildDefinitions = (): InvitationCodeDefinition[] =>
  GENERATED_INVITATION_CODE_GROUPS.flatMap((group) => {
    const packageConfig = getPackageConfig(group.packageKey);
    const grantedModules = packageConfig
      ? getTierModuleKeys(packageConfig.key)
      : [];

    return group.codes.map((code) => ({
      code: normalizeInvitationCode(code),
      packageKey: group.packageKey,
      packageName: packageConfig?.name || group.packageName,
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
