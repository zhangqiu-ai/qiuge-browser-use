import type { ModuleDefinitionConfig } from "../models/license";
import { PERMISSION_CATALOG } from "./permissionCatalog";
import {
  SHARED_MODULE_CATALOG,
  type SharedModuleDefinition,
  type ModuleKey,
} from "../../../shared/auth/entitlements";

const permissionCodesByResource = (resources: string[]): string[] =>
  PERMISSION_CATALOG.filter((item) => resources.includes(item.resource)).map(
    (item) => item.code,
  );

const getOptionalString = (
  module: SharedModuleDefinition,
  key: "description",
): string | undefined =>
  typeof module[key] === "string" ? module[key] : undefined;

const getOptionalBoolean = (
  module: SharedModuleDefinition,
  key: "isActive",
): boolean | undefined =>
  typeof module[key] === "boolean" ? module[key] : undefined;

export type { ModuleKey };

export const MODULE_CATALOG: ModuleDefinitionConfig[] =
  SHARED_MODULE_CATALOG.map((module) => {
    const typedModule = module as SharedModuleDefinition;
    return {
      key: module.key,
      name: module.name,
      description: getOptionalString(typedModule, "description"),
      routeKeys: [...module.routeKeys],
      permissionCodes: permissionCodesByResource([
        ...module.permissionResources,
      ]),
      defaultEnabled: module.defaultEnabled,
      isActive: getOptionalBoolean(typedModule, "isActive"),
    };
  });
