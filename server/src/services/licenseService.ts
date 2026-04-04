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

  private normalizeModuleKeys(moduleKeys: unknown): string[] {
    const validKeys = new Set(MODULE_CATALOG.map((module) => module.key));
    return Array.from(
      new Set(
        this.parseStringArray(moduleKeys)
          .map((item) => item.trim())
          .filter((item) => item.length > 0 && validKeys.has(item)),
      ),
    );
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
  }

  async bootstrapLicenseModel(): Promise<void> {
    await this.ensureModuleDefinitions();
    await this.recalculateModuleStates();
  }

  async listInvitationActivations(): Promise<InvitationActivationRead[]> {
    const rows = await this.prisma.invitation_activation.findMany({
      orderBy: [{ is_active: "desc" }, { created_at: "desc" }],
    });
    return rows.map((row: any) => this.toActivationRead(row));
  }

  async getCurrentActivation(): Promise<InvitationActivationRead | null> {
    const row = await this.prisma.invitation_activation.findFirst({
      where: { is_active: true },
      orderBy: { created_at: "desc" },
    });
    return row ? this.toActivationRead(row) : null;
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
      this.prisma.invitation_activation.findFirst({
        where: { is_active: true },
        orderBy: { created_at: "desc" },
      }),
    ]);

    const enabledModuleKeys = activeActivation
      ? new Set(
          this.normalizeModuleKeys(activeActivation.granted_modules || []),
        )
      : new Set(
          modules
            .filter((module: any) => Boolean(module.default_enabled))
            .map((module: any) => module.key),
        );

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
