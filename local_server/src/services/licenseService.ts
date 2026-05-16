import type {
  InvitationActivationCreate,
  InvitationActivationRead,
  ModuleStateRead,
} from "../models/license";
import { MODULE_CATALOG } from "../config/moduleCatalog";
import {
  getInvitationCodeDefinition,
  validateInvitationCode,
} from "../config/invitationCodes";
import {
  DEFAULT_ENTITLEMENT_TIER_KEY,
  getTierModuleKeys,
} from "../../../shared/auth/entitlements";

const LEGACY_AGGREGATE_MODULE_ALIASES: Record<string, string[]> = {
  job_tasks: ["regular_tasks", "recurring_tasks"],
  mold_management: ["mold_list", "mold_developments", "mold_modifications"],
  business: ["projects_management", "quotations_management"],
  products: ["product_management", "style_management"],
  partners: ["customers_management", "suppliers_management"],
  materials: ["plastics_management", "steels_management"],
  admin_tools: [
    "roles_management",
    "users_management",
    "positions_management",
    "position_types_management",
  ],
};

const LEGACY_SPLIT_COMPAT_ALIASES: Record<string, string[]> = {
  chat: ["chat", "contacts", "favorites"],
};

export class LicenseService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  private parseStringArray(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }

    if (typeof value !== "string" || !value.trim()) {
      return [];
    }

    try {
      const parsed = JSON.parse(value);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    } catch (error) {
      console.warn("解析字符串数组失败:", value, error);
      return [];
    }
  }

  private serializeStringArray(values: string[]): string {
    return JSON.stringify(values);
  }

  private expandLegacyModuleKeys(moduleKeys: string[]): string[] {
    const hasLegacyAggregateKey = moduleKeys.some(
      (key) => key in LEGACY_AGGREGATE_MODULE_ALIASES,
    );

    return moduleKeys.flatMap((key) => {
      if (key in LEGACY_AGGREGATE_MODULE_ALIASES) {
        return LEGACY_AGGREGATE_MODULE_ALIASES[key];
      }

      if (hasLegacyAggregateKey && key in LEGACY_SPLIT_COMPAT_ALIASES) {
        return LEGACY_SPLIT_COMPAT_ALIASES[key];
      }

      return [key];
    });
  }

  private normalizeModuleKeys(moduleKeys: unknown): string[] {
    const validKeys = new Set(MODULE_CATALOG.map((module) => module.key));
    return Array.from(
      new Set(
        this.expandLegacyModuleKeys(this.parseStringArray(moduleKeys))
          .map((item) => item.trim())
          .filter((item) => item.length > 0 && validKeys.has(item)),
      ),
    );
  }

  private async syncActivationWithCurrentDefinition(row: any): Promise<any> {
    if (!row?.invitation_code) {
      return row;
    }

    const definition = getInvitationCodeDefinition(row.invitation_code);
    if (!definition) {
      return row;
    }

    const nextGrantedModules = this.normalizeModuleKeys(
      definition.grantedModules,
    );
    const currentGrantedModules = this.normalizeModuleKeys(row.granted_modules);
    const nextGrantedModulesSnapshot =
      this.serializeStringArray(nextGrantedModules);
    const currentGrantedModulesSnapshot = this.serializeStringArray(
      currentGrantedModules,
    );

    const packageKeyChanged = row.package_key !== definition.packageKey;
    const packageNameChanged = row.package_name !== definition.packageName;
    const grantedModulesChanged =
      nextGrantedModulesSnapshot !== currentGrantedModulesSnapshot;

    if (!packageKeyChanged && !packageNameChanged && !grantedModulesChanged) {
      return {
        ...row,
        granted_modules: nextGrantedModules,
      };
    }

    const updated = await this.prisma.invitation_activation.update({
      where: { id: row.id },
      data: {
        package_key: definition.packageKey,
        package_name: definition.packageName,
        granted_modules: nextGrantedModulesSnapshot,
      },
    });

    return {
      ...updated,
      granted_modules: nextGrantedModules,
    };
  }

  private toActivationRead(row: any): InvitationActivationRead {
    return {
      id: row.id,
      invitation_code: row.invitation_code,
      package_key: row.package_key,
      package_name: row.package_name,
      granted_modules: this.normalizeModuleKeys(row.granted_modules),
      is_active: Boolean(row.is_active),
      activated_by_user_id: row.activated_by_user_id || null,
      activated_by_email: row.activated_by_email || null,
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }

  async ensureModuleDefinitions(): Promise<void> {
    const activeModuleKeys = new Set(MODULE_CATALOG.map((item) => item.key));

    for (const item of MODULE_CATALOG) {
      await this.prisma.module_definition.upsert({
        where: { key: item.key },
        update: {
          name: item.name,
          description: item.description || null,
          route_keys: this.serializeStringArray(item.routeKeys),
          permission_codes: this.serializeStringArray(item.permissionCodes),
          default_enabled: item.defaultEnabled ?? false,
          is_active: item.isActive ?? true,
        },
        create: {
          key: item.key,
          name: item.name,
          description: item.description || null,
          route_keys: this.serializeStringArray(item.routeKeys),
          permission_codes: this.serializeStringArray(item.permissionCodes),
          default_enabled: item.defaultEnabled ?? false,
          is_active: item.isActive ?? true,
        },
      });
    }

    await this.prisma.module_definition.deleteMany({
      where: {
        key: {
          notIn: Array.from(activeModuleKeys),
        },
      },
    });
  }

  async bootstrapLicenseModel(): Promise<void> {
    await this.ensureModuleDefinitions();
    await this.recalculateModuleStates();
  }

  async listInvitationActivations(): Promise<InvitationActivationRead[]> {
    const rows = await this.prisma.invitation_activation.findMany({
      orderBy: [{ is_active: "desc" }, { created_at: "desc" }],
    });
    const syncedRows = await Promise.all(
      rows.map((row: any) => this.syncActivationWithCurrentDefinition(row)),
    );
    return syncedRows.map((row: any) => this.toActivationRead(row));
  }

  async getCurrentActivation(): Promise<InvitationActivationRead | null> {
    const row = await this.prisma.invitation_activation.findFirst({
      where: { is_active: true },
      orderBy: { created_at: "desc" },
    });
    if (!row) return null;
    const syncedRow = await this.syncActivationWithCurrentDefinition(row);
    return this.toActivationRead(syncedRow);
  }

  async getUserIdentitySource(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { identity_source: true },
    });
    return user?.identity_source || null;
  }

  async activateInvitationCode(
    payload: InvitationActivationCreate,
    operator?: { userId?: string | null; email?: string | null },
  ): Promise<InvitationActivationRead> {
    const code = payload.invitation_code?.trim() || "";
    const validation = validateInvitationCode(code);
    if (!validation.valid) {
      throw new Error(validation.message);
    }

    const definition = getInvitationCodeDefinition(code);
    if (!definition) {
      throw new Error("邀请码无效");
    }

    const created = await this.prisma.$transaction(async (tx: any) => {
      await tx.invitation_activation.updateMany({
        where: { is_active: true },
        data: { is_active: false },
      });

      return tx.invitation_activation.create({
        data: {
          invitation_code: definition.code,
          package_key: definition.packageKey,
          package_name: definition.packageName,
          granted_modules: this.serializeStringArray(
            this.normalizeModuleKeys(definition.grantedModules),
          ),
          is_active: true,
          activated_by_user_id: operator?.userId || null,
          activated_by_email: operator?.email || null,
        },
      });
    });

    await this.recalculateModuleStates(operator?.userId || undefined);
    return this.toActivationRead(created);
  }

  async recalculateModuleStates(
    updatedBy?: string,
  ): Promise<ModuleStateRead[]> {
    await this.ensureModuleDefinitions();

    const [modules, activeActivation] = await Promise.all([
      this.prisma.module_definition.findMany({
        orderBy: { key: "asc" },
      }),
      this.prisma.invitation_activation
        .findFirst({
          where: { is_active: true },
          orderBy: { created_at: "desc" },
        })
        .then((row: any) =>
          row ? this.syncActivationWithCurrentDefinition(row) : null,
        ),
    ]);

    const normalizedActiveModules = activeActivation
      ? this.normalizeModuleKeys(activeActivation.granted_modules || [])
      : [];

    const enabledModuleKeys = activeActivation
      ? new Set(normalizedActiveModules)
      : new Set(getTierModuleKeys(DEFAULT_ENTITLEMENT_TIER_KEY));

    for (const module of modules) {
      const enabled = enabledModuleKeys.has(module.key);
      await this.prisma.system_module_state.upsert({
        where: { module_key: module.key },
        update: {
          enabled,
          source_activation_id: enabled ? activeActivation?.id || null : null,
          updated_by: updatedBy || null,
        },
        create: {
          module_key: module.key,
          enabled,
          source_activation_id: enabled ? activeActivation?.id || null : null,
          updated_by: updatedBy || null,
        },
      });
    }

    return this.getModuleStates();
  }

  async getModuleStates(): Promise<ModuleStateRead[]> {
    const rows = await this.prisma.system_module_state.findMany({
      orderBy: { module_key: "asc" },
      include: {
        module: true,
        source_activation: true,
      },
    });

    return rows.map((row: any) => ({
      module_key: row.module_key,
      module_name: row.module?.name || row.module_key,
      enabled: Boolean(row.enabled),
      route_keys: this.parseStringArray(row.module?.route_keys),
      permission_codes: this.parseStringArray(row.module?.permission_codes),
      default_enabled: Boolean(row.module?.default_enabled),
      source_activation_id: row.source_activation_id || null,
      source_invitation_code: row.source_activation?.invitation_code || null,
      source_package_name: row.source_activation?.package_name || null,
      updated_at: row.updated_at.toISOString(),
    }));
  }

  async getEnabledModuleKeys(): Promise<string[]> {
    const rows = await this.prisma.system_module_state.findMany({
      where: { enabled: true },
      select: { module_key: true },
    });
    return rows.map((row: { module_key: string }) => row.module_key);
  }

  async getEnabledRouteKeys(): Promise<string[]> {
    const rows = await this.prisma.system_module_state.findMany({
      where: { enabled: true },
      include: { module: true },
    });
    const routeKeys = new Set<string>();
    rows.forEach((row: any) => {
      const keys = this.parseStringArray(row.module?.route_keys);
      keys.forEach((key: string) => routeKeys.add(key));
    });
    return Array.from(routeKeys);
  }

  async getLicensedPermissionCodes(): Promise<string[]> {
    const rows = await this.prisma.system_module_state.findMany({
      where: { enabled: true },
      include: { module: true },
    });
    const permissionCodes = new Set<string>();
    rows.forEach((row: any) => {
      const codes = this.parseStringArray(row.module?.permission_codes);
      codes.forEach((code: string) => permissionCodes.add(code));
    });
    return Array.from(permissionCodes);
  }

  async isModuleEnabled(moduleKey: string): Promise<boolean> {
    const state = await this.prisma.system_module_state.findUnique({
      where: { module_key: moduleKey },
      select: { enabled: true },
    });
    return Boolean(state?.enabled);
  }
}
