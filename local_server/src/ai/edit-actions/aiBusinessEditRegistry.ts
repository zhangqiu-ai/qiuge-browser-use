import {
  businessEditActionDefinitions,
  type AiBusinessEditActionDefinition,
  type AiBusinessEditFieldDefinition,
  type AiBusinessEditOperation,
} from "../../../../shared/ai";

export interface AiBusinessEditEntityConfig {
  entityType: string;
  prismaModel: string;
  tableName: string;
  displayFields: string[];
  searchFields: string[];
  duplicateFields: string[];
  dateFields: string[];
  jsonFields: string[];
  numberFields: string[];
  integerFields: string[];
  booleanFields: string[];
  defaultOrderBy?: Record<string, string> | Record<string, string>[];
  activeField?: string;
  versionField?: string;
  revisionField?: string;
}

export interface AiBusinessEditAccessContext {
  permissions?: string[];
  enabledModuleKeys?: string[];
  isAdmin?: boolean;
  isSuperuser?: boolean;
}

const fieldNames = (
  action: AiBusinessEditActionDefinition,
  type: AiBusinessEditFieldDefinition["valueType"],
) =>
  action.fields
    .filter((field) => field.valueType === type)
    .map((field) => field.path);

const baseEntityConfig = (
  entityType: string,
  prismaModel: string,
  tableName: string,
  displayFields: string[],
  searchFields: string[],
  duplicateFields: string[],
  actionId: string,
): AiBusinessEditEntityConfig => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === actionId,
  );
  return {
    entityType,
    prismaModel,
    tableName,
    displayFields,
    searchFields,
    duplicateFields,
    dateFields: action ? fieldNames(action, "date") : [],
    jsonFields: action ? fieldNames(action, "json") : [],
    numberFields: action ? fieldNames(action, "number") : [],
    integerFields: action ? fieldNames(action, "integer") : [],
    booleanFields: action ? fieldNames(action, "boolean") : [],
    defaultOrderBy: { updated_at: "desc" },
  };
};

export const BUSINESS_EDIT_ENTITY_CONFIGS: Record<
  string,
  AiBusinessEditEntityConfig
> = {
  customer: {
    ...baseEntityConfig(
      "customer",
      "customer",
      "customer",
      ["name", "contact_name"],
      ["name", "contact_name", "email", "phone", "tax_id"],
      ["name", "tax_id"],
      "customer.create",
    ),
    activeField: "is_active",
  },
  supplier: {
    ...baseEntityConfig(
      "supplier",
      "supplier",
      "supplier",
      ["name", "contact_name"],
      ["name", "contact_name", "email", "phone", "tax_id"],
      ["name", "tax_id", "bank_account"],
      "supplier.create",
    ),
    activeField: "is_active",
  },
  project: baseEntityConfig(
    "project",
    "project",
    "project",
    ["project_number", "name"],
    ["project_number", "name", "description"],
    ["project_number", "name"],
    "project.create",
  ),
  mold: {
    ...baseEntityConfig(
      "mold",
      "mold",
      "mold",
      ["mold_number", "mold_name"],
      ["mold_number", "mold_name", "mold_type", "location"],
      ["mold_number", "mold_name"],
      "mold.create",
    ),
    activeField: "is_active",
    versionField: "current_version",
    revisionField: "revision",
  },
  product: {
    ...baseEntityConfig(
      "product",
      "product",
      "product",
      ["product_number", "product_name"],
      ["product_number", "product_name", "product_type"],
      ["product_number", "product_name"],
      "product.create",
    ),
    activeField: "is_active",
    versionField: "current_version",
    revisionField: "revision",
  },
  productStyle: {
    ...baseEntityConfig(
      "productStyle",
      "product_style",
      "product_style",
      ["style_code", "style_name"],
      ["style_code", "style_name", "description", "category"],
      ["style_code", "style_name"],
      "productStyle.create",
    ),
    activeField: "is_active",
  },
  productAssembly: {
    ...baseEntityConfig(
      "productAssembly",
      "product_assembly",
      "product_assembly",
      ["assembly_name", "parent_product_id", "child_product_id"],
      ["assembly_name", "parent_product_id", "child_product_id"],
      ["parent_product_id", "child_product_id"],
      "productAssembly.create",
    ),
    activeField: "is_active",
  },
  jobTask: baseEntityConfig(
    "jobTask",
    "job_task",
    "job_task",
    ["title"],
    ["title", "task_content", "notes"],
    ["title"],
    "jobTask.create",
  ),
  recurringTask: baseEntityConfig(
    "recurringTask",
    "recurring_task",
    "recurring_task",
    ["title"],
    ["title", "description", "task_content"],
    ["title"],
    "recurringTask.create",
  ),
  quotation: baseEntityConfig(
    "quotation",
    "quotation",
    "quotation",
    ["quotation_number", "title"],
    ["quotation_number", "title", "quotation_type", "notes"],
    ["quotation_number", "title"],
    "quotation.create",
  ),
  quotationTemplate: baseEntityConfig(
    "quotationTemplate",
    "task_template",
    "task_template",
    ["name"],
    ["name", "description"],
    ["name"],
    "quotationTemplate.create",
  ),
  user: baseEntityConfig(
    "user",
    "user",
    "users",
    ["nickname", "username", "email"],
    ["nickname", "username", "email", "employee_id"],
    ["email", "employee_id"],
    "project.create",
  ),
  steel: baseEntityConfig(
    "steel",
    "steel",
    "steel",
    ["material_code", "material_name"],
    ["material_code", "material_name", "steel_type"],
    ["material_code", "material_name"],
    "steel.create",
  ),
  plastic: baseEntityConfig(
    "plastic",
    "plastic",
    "plastic",
    ["material_code", "material_name"],
    ["material_code", "material_name", "plastic_type", "color"],
    ["material_code", "material_name"],
    "plastic.create",
  ),
  moldDevelopment: baseEntityConfig(
    "moldDevelopment",
    "mold_development",
    "mold_development",
    ["development_number", "stage", "status"],
    ["development_number", "stage", "status", "notes"],
    ["development_number"],
    "moldDevelopment.create",
  ),
  moldModification: baseEntityConfig(
    "moldModification",
    "mold_modification",
    "mold_modification",
    ["modification_number", "reason_description"],
    ["modification_number", "reason_description", "notes"],
    ["modification_number"],
    "moldModification.create",
  ),
  position: baseEntityConfig(
    "position",
    "position",
    "positions",
    ["name", "type", "level"],
    ["name", "type", "department"],
    ["name", "type", "department"],
    "position.create",
  ),
  positionType: baseEntityConfig(
    "positionType",
    "positionType",
    "position_types",
    ["code", "name", "category"],
    ["code", "name", "category", "description"],
    ["code", "name"],
    "positionType.create",
  ),
};

export class AiBusinessEditRegistry {
  private actions = new Map<string, AiBusinessEditActionDefinition>(
    businessEditActionDefinitions.map((action) => [action.id, action]),
  );

  listActions(
    context: AiBusinessEditAccessContext,
    filters: {
      entityType?: string;
      operation?: string;
      moduleKey?: string;
    } = {},
  ) {
    return businessEditActionDefinitions.filter((action) => {
      if (filters.entityType && action.entityType !== filters.entityType) {
        return false;
      }
      if (filters.operation && action.operation !== filters.operation) {
        return false;
      }
      if (filters.moduleKey && !action.moduleKeys.includes(filters.moduleKey)) {
        return false;
      }
      return this.canUseAction(action, context);
    });
  }

  getAction(actionId: string) {
    return this.actions.get(actionId) || null;
  }

  getEntityConfig(entityType: string) {
    return BUSINESS_EDIT_ENTITY_CONFIGS[entityType] || null;
  }

  getActionsForEntity(entityType: string, operation?: AiBusinessEditOperation) {
    return businessEditActionDefinitions.filter(
      (action) =>
        action.entityType === entityType &&
        (!operation || action.operation === operation),
    );
  }

  canUseAction(
    action: AiBusinessEditActionDefinition,
    context: AiBusinessEditAccessContext,
  ) {
    const granted = new Set(context.permissions || []);
    const hasPermissions = action.requiredPermissions.every((permission) =>
      granted.has(permission),
    );
    if (!hasPermissions) return false;
    if (context.enabledModuleKeys) {
      const enabledModules = new Set(context.enabledModuleKeys);
      return action.moduleKeys.every((moduleKey) =>
        enabledModules.has(moduleKey),
      );
    }
    return true;
  }

  assertCanUseAction(
    action: AiBusinessEditActionDefinition,
    context: AiBusinessEditAccessContext,
  ) {
    if (this.canUseAction(action, context)) return;
    if (context.enabledModuleKeys) {
      const enabledModules = new Set(context.enabledModuleKeys);
      const missingModules = action.moduleKeys.filter(
        (moduleKey) => !enabledModules.has(moduleKey),
      );
      if (missingModules.length) {
        throw new Error(
          `Missing business edit modules: ${missingModules.join(", ")}`,
        );
      }
    }
    throw new Error(
      `Missing business edit permissions: ${action.requiredPermissions.join(", ")}`,
    );
  }
}
