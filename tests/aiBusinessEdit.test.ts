import test from "node:test";
import assert from "node:assert/strict";

import {
  AI_BUSINESS_EDIT_ACTION_IDS,
  businessEditActionDefinitions,
} from "../shared/ai/edit-actions";
import { chatAgent } from "../shared/ai/agents";
import {
  AI_TOOL_DEFINITIONS,
  AI_TOOL_IDS,
  DEFAULT_AI_AGENT_PERMISSION_MODE,
  applyBusinessEditDraftInputSchema,
  deleteQuotationsInputSchema,
  prepareBusinessEditDraftInputSchema,
  validateAiToolInput,
} from "../shared/ai";
import { AiBusinessEditRegistry } from "../local_server/src/ai/edit-actions/aiBusinessEditRegistry";
import { AiBusinessEditDraftService } from "../local_server/src/ai/edit-actions/aiBusinessEditDraftService";
import { AiBusinessEditApplyService } from "../local_server/src/ai/edit-actions/aiBusinessEditApplyService";
import { BusinessToolRunner } from "../local_server/src/ai/tools/business/businessToolRunner";
import { isCloudBusinessToolId } from "../local_server/src/ai/tools/cloudToolRegistry";
import { AiService } from "../local_server/src/services/aiService";
import {
  __localAgentRuntimeTestHooks,
  localAgentRuntime,
} from "../shared/ai/runtime/agent/localAgentRuntime";

const createMemoryPrisma = (records: Record<string, any> = {}) => {
  const drafts: any[] = records.drafts || [];
  const changes: any[] = [];
  const prisma: any = {
    position: {
      findMany: async () => records.positionDuplicates || [],
      findUnique: async ({ where }: any) =>
        (records.positions || []).find((item: any) => item.id === where.id) ||
        null,
      update: async ({ where, data }: any) => {
        const item = (records.positions || []).find(
          (record: any) => record.id === where.id,
        );
        if (!item) throw new Error("position not found");
        Object.assign(item, data, { updated_at: new Date() });
        return item;
      },
    },
    positionType: {
      findMany: async () => records.positionTypeDuplicates || [],
      findUnique: async ({ where }: any) =>
        (records.positionTypes || []).find(
          (item: any) => item.id === where.id,
        ) || null,
    },
    mold_development: {
      findMany: async () => [],
      findUnique: async ({ where }: any) =>
        (records.moldDevelopments || []).find(
          (item: any) => item.id === where.id,
        ) || null,
    },
    mold: {
      findMany: async () => records.molds || [],
      count: async ({ where }: any = {}) =>
        (records.molds || []).filter((item: any) =>
          where?.quotation_id ? item.quotation_id === where.quotation_id : true,
        ).length,
      findUnique: async ({ where }: any) =>
        (records.molds || []).find((item: any) => item.id === where.id) || null,
    },
    project: {
      count: async ({ where }: any = {}) =>
        (records.projects || []).filter((item: any) =>
          where?.quotation_id ? item.quotation_id === where.quotation_id : true,
        ).length,
    },
    product: {
      count: async ({ where }: any = {}) =>
        (records.products || []).filter((item: any) =>
          where?.quotation_id ? item.quotation_id === where.quotation_id : true,
        ).length,
    },
    customer: {
      findMany: async ({ where }: any = {}) => {
        const rows = records.customers || [];
        if (Array.isArray(where?.id?.in)) {
          return rows.filter((item: any) => where.id.in.includes(item.id));
        }
        const keyword =
          where?.OR?.find((item: any) => item?.name?.contains)?.name
            ?.contains ||
          where?.OR?.find((item: any) => item?.customer_code?.contains)
            ?.customer_code?.contains ||
          "";
        if (!keyword) return rows;
        return rows.filter((item: any) =>
          [item.name, item.customer_code]
            .filter(Boolean)
            .some((value) => String(value).includes(String(keyword))),
        );
      },
      findUnique: async ({ where }: any) =>
        (records.customers || []).find((item: any) => item.id === where.id) ||
        null,
    },
    quotation: {
      findMany: async ({ take }: any = {}) =>
        typeof take === "number"
          ? (records.quotations || []).slice(0, take)
          : records.quotations || [],
      count: async () => (records.quotations || []).length,
      findUnique: async ({ where }: any) =>
        (records.quotations || []).find((item: any) => item.id === where.id) ||
        null,
      delete: async ({ where }: any) => {
        const index = (records.quotations || []).findIndex(
          (item: any) => item.id === where.id,
        );
        if (index >= 0) records.quotations.splice(index, 1);
        return { id: where.id };
      },
      create: async ({ data }: any) => {
        const record = {
          id: `quotation-${(records.quotations || []).length + 1}`,
          ...data,
          created_at: data.created_at || new Date(),
          updated_at: data.updated_at || new Date(),
        };
        records.quotations = [...(records.quotations || []), record];
        return record;
      },
      update: async ({ where, data }: any) => {
        const item = (records.quotations || []).find(
          (record: any) => record.id === where.id,
        );
        if (!item) throw new Error("quotation not found");
        Object.assign(item, data, {
          updated_at: data.updated_at || new Date(),
        });
        return item;
      },
    },
    task_template: {
      findMany: async ({ where }: any = {}) =>
        (records.taskTemplates || []).filter((item: any) =>
          where?.module_type ? item.module_type === where.module_type : true,
        ),
      findUnique: async ({ where }: any) =>
        (records.taskTemplates || []).find(
          (item: any) => item.id === where.id,
        ) || null,
      create: async ({ data }: any) => {
        const record = {
          id: `task-template-${(records.taskTemplates || []).length + 1}`,
          ...data,
          created_at: data.created_at || new Date(),
          updated_at: data.updated_at || new Date(),
        };
        records.taskTemplates = [...(records.taskTemplates || []), record];
        return record;
      },
      update: async ({ where, data }: any) => {
        const item = (records.taskTemplates || []).find(
          (record: any) => record.id === where.id,
        );
        if (!item) throw new Error("task template not found");
        Object.assign(item, data, {
          updated_at: data.updated_at || new Date(),
        });
        return item;
      },
      updateMany: async ({ where, data }: any) => {
        const items = (records.taskTemplates || []).filter((item: any) =>
          where?.id?.in ? where.id.in.includes(item.id) : true,
        );
        items.forEach((item: any) => Object.assign(item, data));
        return { count: items.length };
      },
    },
    quotation_history: {
      create: async ({ data }: any) => {
        const record = {
          id: `quotation-history-${(records.quotationHistories || []).length + 1}`,
          ...data,
          created_at: new Date(),
        };
        records.quotationHistories = [
          ...(records.quotationHistories || []),
          record,
        ];
        return record;
      },
      findMany: async () => records.quotationHistories || [],
    },
    user: {
      findMany: async () => records.users || [],
      findUnique: async ({ where }: any) =>
        (records.users || []).find((item: any) => item.id === where.id) || null,
    },
    workspace_membership_cache: {
      findUnique: async ({ where }: any) =>
        (records.workspaceMembershipCaches || []).find(
          (item: any) => item.user_id === where.user_id,
        ) || null,
    },
    system_module_state: {
      findMany: async ({ where }: any = {}) =>
        (records.systemModuleStates || []).filter((item: any) =>
          where?.enabled === undefined ? true : item.enabled === where.enabled,
        ),
    },
    ai_business_edit_draft: {
      findMany: async ({ where, take }: any) =>
        drafts
          .filter((draft) => {
            const createdAt = draft.created_at
              ? new Date(draft.created_at).getTime()
              : 0;
            return (
              (!where.user_id || draft.user_id === where.user_id) &&
              (!where.status || draft.status === where.status) &&
              (!where.entity_type || draft.entity_type === where.entity_type) &&
              (!where.run_id || draft.run_id === where.run_id) &&
              (!where.created_at?.gte ||
                createdAt >= new Date(where.created_at.gte).getTime()) &&
              (!where.created_at?.lte ||
                createdAt <= new Date(where.created_at.lte).getTime())
            );
          })
          .sort(
            (left, right) =>
              new Date(right.created_at || 0).getTime() -
              new Date(left.created_at || 0).getTime(),
          )
          .slice(0, take)
          .map((draft) => ({ ...draft, changes: draft.changes || [] })),
      findFirst: async ({ where }: any) =>
        drafts.find(
          (draft) =>
            (!where.id || draft.id === where.id) &&
            (!where.user_id || draft.user_id === where.user_id) &&
            (!where.idempotency_key ||
              draft.idempotency_key === where.idempotency_key),
        ) || null,
      create: async ({ data }: any) => {
        const draft = {
          id: `draft-${drafts.length + 1}`,
          ...data,
          changes: [],
          apply_logs: [],
          created_at: new Date(),
          updated_at: new Date(),
        };
        drafts.push(draft);
        return draft;
      },
      updateMany: async ({ where, data }: any) => {
        const draft = drafts.find(
          (item) => item.id === where.id && item.user_id === where.user_id,
        );
        if (!draft) return { count: 0 };
        Object.assign(draft, data, { updated_at: new Date() });
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        const draft = drafts.find((item) => item.id === where.id);
        if (!draft) throw new Error("business edit draft not found");
        Object.assign(draft, data, { updated_at: new Date() });
        return draft;
      },
    },
    ai_business_edit_change: {
      deleteMany: async ({ where }: any) => {
        for (let index = changes.length - 1; index >= 0; index -= 1) {
          if (changes[index].draft_id === where.draft_id)
            changes.splice(index, 1);
        }
      },
      createMany: async ({ data }: any) => {
        changes.push(...data);
      },
    },
    ai_business_edit_apply_log: {
      create: async ({ data }: any) => ({
        id: "apply-log-1",
        ...data,
        created_at: new Date(),
      }),
    },
    ai_agent_approval: {
      findFirst: async ({ where }: any) =>
        (records.approvals || []).find(
          (approval: any) =>
            approval.id === where.id &&
            approval.user_id === where.user_id &&
            approval.status === where.status,
        ) || null,
    },
    $transaction: async (callback: (tx: any) => Promise<any>) =>
      await callback(prisma),
  };
  return prisma;
};

test("business edit registry exposes second-batch actions and blocks excluded fields", () => {
  const actionIds = new Set(
    businessEditActionDefinitions.map((item) => item.id),
  );
  [
    AI_BUSINESS_EDIT_ACTION_IDS.createQuotation,
    AI_BUSINESS_EDIT_ACTION_IDS.updateQuotation,
    AI_BUSINESS_EDIT_ACTION_IDS.createQuotationTemplate,
    AI_BUSINESS_EDIT_ACTION_IDS.updateQuotationTemplate,
    AI_BUSINESS_EDIT_ACTION_IDS.createMoldDevelopment,
    AI_BUSINESS_EDIT_ACTION_IDS.updateMoldDevelopment,
    AI_BUSINESS_EDIT_ACTION_IDS.changeMoldDevelopmentStatus,
    AI_BUSINESS_EDIT_ACTION_IDS.createMoldModification,
    AI_BUSINESS_EDIT_ACTION_IDS.updateMoldModification,
    AI_BUSINESS_EDIT_ACTION_IDS.changeMoldModificationStatus,
    AI_BUSINESS_EDIT_ACTION_IDS.createSteel,
    AI_BUSINESS_EDIT_ACTION_IDS.updateSteel,
    AI_BUSINESS_EDIT_ACTION_IDS.createPlastic,
    AI_BUSINESS_EDIT_ACTION_IDS.updatePlastic,
    AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
    AI_BUSINESS_EDIT_ACTION_IDS.updatePosition,
    AI_BUSINESS_EDIT_ACTION_IDS.createPositionType,
    AI_BUSINESS_EDIT_ACTION_IDS.updatePositionType,
  ].forEach((actionId) => assert.equal(actionIds.has(actionId), true));

  const quotation = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updateQuotation,
  );
  assert.ok(quotation);
  assert.equal(quotation.fieldPolicy.blockedFields.includes("items"), true);
  assert.equal(quotation.fieldPolicy.blockedFields.includes("total"), true);
  assert.equal(quotation.fieldPolicy.blockedFields.includes("status"), true);
  assert.equal(
    quotation.fieldPolicy.editableFields.includes("product_name"),
    true,
  );
  assert.equal(
    quotation.fieldPolicy.editableFields.includes("field_suggestions"),
    true,
  );

  const position = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
  );
  assert.ok(position);
  assert.equal(position.fieldPolicy.blockedFields.includes("user_id"), true);
  assert.equal(position.fieldPolicy.blockedFields.includes("is_primary"), true);

  const positionType = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.createPositionType,
  );
  assert.ok(positionType);
  assert.equal(
    positionType.fieldPolicy.blockedFields.includes("is_system"),
    true,
  );
  assert.equal(
    positionType.fieldPolicy.blockedFields.includes("parent_id"),
    true,
  );

  assert.equal(actionIds.has("user.update"), false);
  assert.equal(actionIds.has("role.update"), false);
  assert.equal(actionIds.has("permission.update"), false);
  assert.equal(actionIds.has("providerKey.update"), false);
});

test("business edit registry enforces permission and module boundaries", () => {
  const registry = new AiBusinessEditRegistry();
  const action = registry.getAction(
    AI_BUSINESS_EDIT_ACTION_IDS.updateQuotation,
  );
  assert.ok(action);

  assert.equal(
    registry.canUseAction(action, {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    }),
    true,
  );
  assert.equal(
    registry.canUseAction(action, {
      permissions: [],
      enabledModuleKeys: action.moduleKeys,
    }),
    false,
  );
  assert.equal(
    registry.canUseAction(action, {
      permissions: action.requiredPermissions,
      enabledModuleKeys: [],
      isAdmin: true,
      isSuperuser: true,
    }),
    false,
  );
});

test("ai service resolves business edit modules from cloud user entitlement", async () => {
  const prisma = createMemoryPrisma({
    users: [{ id: "cloud-user", identity_source: "cloud" }],
    workspaceMembershipCaches: [
      {
        user_id: "cloud-user",
        offline_payload: {
          entitlement: {
            tierKey: "free",
            moduleAllowKeys: ["quotations_management"],
          },
        },
      },
    ],
    systemModuleStates: [{ module_key: "system_only_module", enabled: true }],
  });
  const service = new AiService(prisma);

  const moduleKeys =
    await service.getEnabledBusinessEditModuleKeys("cloud-user");

  assert.equal(moduleKeys.includes("quotations_management"), true);
  assert.equal(moduleKeys.includes("system_only_module"), false);
});

test("ai service falls back to enabled system modules for local users", async () => {
  const prisma = createMemoryPrisma({
    users: [{ id: "local-user", identity_source: "local" }],
    systemModuleStates: [
      { module_key: "mold_list", enabled: true },
      { module_key: "quotations_management", enabled: true },
      { module_key: "regular_tasks", enabled: false },
    ],
  });
  const service = new AiService(prisma);

  const moduleKeys =
    await service.getEnabledBusinessEditModuleKeys("local-user");

  assert.deepEqual(moduleKeys, ["mold_list", "quotations_management"]);
});

test("draft service list supports created-time filtering", async () => {
  const prisma = createMemoryPrisma({
    drafts: [
      {
        id: "draft-old",
        user_id: "user-1",
        action_id: AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
        entity_type: "position",
        operation: "create",
        status: "draft",
        changes: [],
        created_at: new Date("2026-05-01T00:00:00.000Z"),
      },
      {
        id: "draft-new",
        user_id: "user-1",
        action_id: AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
        entity_type: "position",
        operation: "create",
        status: "draft",
        changes: [],
        created_at: new Date("2026-05-24T00:00:00.000Z"),
      },
    ],
  });
  const service = new AiBusinessEditDraftService(prisma);
  const result = await service.listDrafts("user-1", {
    created_from: "2026-05-20T00:00:00.000Z",
  });

  assert.deepEqual(
    result.data.map((draft: any) => draft.id),
    ["draft-new"],
  );
});

test("business edit tool schemas reject unknown top-level fields", () => {
  assert.deepEqual(
    validateAiToolInput(prepareBusinessEditDraftInputSchema, {
      actionId: AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
      fields: { name: "工程师" },
      unexpected: true,
    }).ok,
    false,
  );
  assert.deepEqual(
    validateAiToolInput(applyBusinessEditDraftInputSchema, {
      draftId: "draft-1",
      rawSql: "drop table users",
    }).ok,
    false,
  );
  assert.equal(
    validateAiToolInput(prepareBusinessEditDraftInputSchema, {
      actionId: AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
      fields: { name: "工程师" },
    }).ok,
    true,
  );
});

const quotationTemplateSchema = {
  name: "AI 模板",
  version: 1,
  total_field_id: "final_quote",
  basic_fields: [
    {
      id: "title",
      label: "标题",
      type: "text",
      group: "商务信息",
      binding_path: "title",
      required: true,
      sort_order: 10,
    },
    {
      id: "customer",
      label: "客户",
      type: "select",
      group: "商务信息",
      binding_path: "customer_id",
      required: true,
      sort_order: 20,
    },
    {
      id: "currency",
      label: "币种",
      type: "select",
      group: "商务信息",
      binding_path: "currency",
      required: true,
      sort_order: 30,
    },
    {
      id: "color",
      label: "颜色",
      type: "text",
      group: "产品模具",
      binding_path: "custom.color",
      sort_order: 110,
    },
  ],
  fields: [
    {
      id: "base_cost",
      label: "基础费用",
      type: "number",
      default_value: 0,
    },
  ],
  formulas: [
    {
      id: "final_quote",
      target_field_id: "final_quote",
      expression: "base_cost",
      precision: 2,
    },
  ],
};

test("quotation template draft can create template after approval", async () => {
  const prisma = createMemoryPrisma({
    approvals: [
      {
        id: "approval-1",
        user_id: "user-1",
        status: "approved",
        tool_id: AI_TOOL_IDS.applyBusinessEditDraft,
        metadata: { businessEditDraftId: "draft-1" },
      },
    ],
  });
  const draftService = new AiBusinessEditDraftService(prisma);
  const applyService = new AiBusinessEditApplyService(prisma);
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.createQuotationTemplate,
  )!;
  const draft = await draftService.prepareDraft(
    "user-1",
    {
      actionId: action.id,
      fields: {
        name: "手机壳报价模板",
        scope: "user_only",
        schema: quotationTemplateSchema,
      },
    },
    {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    },
  );

  assert.equal(draft.validation_result.ok, true);
  const result = await applyService.applyDraft("user-1", draft.id, {
    permissions: action.requiredPermissions,
    enabledModuleKeys: action.moduleKeys,
    approvalId: "approval-1",
  });

  assert.equal(result.applyResult.affectedEntityType, "quotationTemplate");
  assert.equal(result.draft.status, "applied");
});

test("quotation template draft rejects direct system template editing", async () => {
  const prisma = createMemoryPrisma({
    taskTemplates: [
      {
        id: "template-system",
        name: "系统模板",
        module_type: "quotation",
        is_system: true,
        template_data: {
          scope: "tenant_shared",
          schema: quotationTemplateSchema,
        },
        updated_at: new Date(),
      },
    ],
  });
  const service = new AiBusinessEditDraftService(prisma);
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updateQuotationTemplate,
  )!;
  const draft = await service.prepareDraft(
    "user-1",
    {
      actionId: action.id,
      entityId: "template-system",
      fields: { name: "不应直接修改" },
    },
    {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    },
  );

  assert.equal(draft.validation_result.ok, false);
  assert.equal(
    draft.validation_result.issues.some(
      (item: any) => item.code === "system_template_readonly",
    ),
    true,
  );
});

test("draft service keeps blocked and unknown fields as validation issues", async () => {
  const prisma = createMemoryPrisma();
  const service = new AiBusinessEditDraftService(prisma);
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.createPosition,
  )!;
  const draft = await service.prepareDraft(
    "user-1",
    {
      actionId: action.id,
      fields: {
        name: "工艺工程师",
        user_id: "other-user",
        is_primary: true,
        hidden_alias: "not allowed",
      },
    },
    {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    },
  );

  const codes = draft.validation_result.issues.map((item: any) => item.code);
  assert.equal(draft.validation_result.ok, false);
  assert.equal(codes.includes("blocked_field"), true);
  assert.equal(codes.includes("unknown_field"), true);
});

test("draft service validates entity-specific status rules", async () => {
  const prisma = createMemoryPrisma({
    moldDevelopments: [
      {
        id: "dev-1",
        status: "completed",
        progress: 100,
        updated_at: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
  });
  const service = new AiBusinessEditDraftService(prisma);
  const action = businessEditActionDefinitions.find(
    (item) =>
      item.id === AI_BUSINESS_EDIT_ACTION_IDS.changeMoldDevelopmentStatus,
  )!;
  const draft = await service.prepareDraft(
    "user-1",
    {
      actionId: action.id,
      entityId: "dev-1",
      fields: { status: "in_progress" },
    },
    {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    },
  );

  const codes = draft.validation_result.issues.map((item: any) => item.code);
  assert.equal(draft.validation_result.ok, false);
  assert.equal(codes.includes("invalid_status_transition"), true);
});

test("apply service is idempotent for already applied drafts", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updatePosition,
  )!;
  const prisma = createMemoryPrisma({
    drafts: [
      {
        id: "draft-1",
        user_id: "user-1",
        action_id: action.id,
        entity_type: "position",
        entity_id: "position-1",
        operation: "update",
        status: "applied",
        apply_result: {
          affectedEntityType: "position",
          affectedEntityId: "position-1",
        },
        changes: [],
        apply_logs: [],
      },
    ],
  });
  const service = new AiBusinessEditApplyService(prisma);
  const result = await service.applyDraft("user-1", "draft-1", {
    permissions: action.requiredPermissions,
    enabledModuleKeys: action.moduleKeys,
  });

  assert.equal(result.alreadyApplied, true);
  assert.equal(result.applyResult.affectedEntityId, "position-1");
});

test("apply service rejects stale drafts when target was updated", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updatePosition,
  )!;
  const baseUpdatedAt = new Date("2026-01-01T00:00:00.000Z");
  const currentUpdatedAt = new Date("2026-01-02T00:00:00.000Z");
  const prisma = createMemoryPrisma({
    positions: [
      {
        id: "position-1",
        name: "外部已修改职务",
        type: "sales",
        level: "L1",
        department: "sales",
        updated_at: currentUpdatedAt,
      },
    ],
    approvals: [
      {
        id: "approval-1",
        user_id: "user-1",
        status: "approved",
        metadata: { businessEditDraftId: "draft-1" },
      },
    ],
    drafts: [
      {
        id: "draft-1",
        user_id: "user-1",
        action_id: action.id,
        entity_type: "position",
        entity_id: "position-1",
        operation: "update",
        status: "draft",
        required_permissions: action.requiredPermissions,
        input: {
          actionId: action.id,
          entityId: "position-1",
          fields: { name: "新职务名称" },
        },
        normalized_payload: { name: "新职务名称" },
        field_diff: [
          {
            fieldPath: "name",
            fieldLabel: "职务名称",
            beforeValueSummary: "旧职务名称",
            afterValueSummary: "新职务名称",
          },
        ],
        validation_result: { ok: true, issues: [] },
        base_updated_at: baseUpdatedAt,
        base_snapshot: { id: "position-1", name: "旧职务名称" },
        changes: [],
        apply_logs: [],
      },
    ],
  });
  const service = new AiBusinessEditApplyService(prisma);

  await assert.rejects(
    () =>
      service.applyDraft("user-1", "draft-1", {
        permissions: action.requiredPermissions,
        enabledModuleKeys: action.moduleKeys,
        approvalId: "approval-1",
      }),
    /conflict/,
  );

  const draft = await prisma.ai_business_edit_draft.findFirst({
    where: { id: "draft-1", user_id: "user-1" },
  });
  assert.equal(draft.status, "conflict");
  assert.match(draft.error, /target entity was updated/);
});

test("apply service rejects approvals not bound to the draft", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updatePosition,
  )!;
  const baseUpdatedAt = new Date("2026-01-01T00:00:00.000Z");
  const prisma = createMemoryPrisma({
    positions: [
      {
        id: "position-1",
        name: "旧职务名称",
        type: "sales",
        level: "L1",
        department: "sales",
        updated_at: baseUpdatedAt,
      },
    ],
    approvals: [
      {
        id: "approval-unbound",
        user_id: "user-1",
        status: "approved",
        tool_id: AI_TOOL_IDS.applyBusinessEditDraft,
        run_id: "run-1",
        metadata: {},
      },
    ],
    drafts: [
      {
        id: "draft-1",
        user_id: "user-1",
        run_id: "run-1",
        action_id: action.id,
        entity_type: "position",
        entity_id: "position-1",
        operation: "update",
        status: "draft",
        required_permissions: action.requiredPermissions,
        input: {
          actionId: action.id,
          entityId: "position-1",
          fields: { name: "新职务名称" },
        },
        normalized_payload: { name: "新职务名称" },
        field_diff: [
          {
            fieldPath: "name",
            fieldLabel: "职务名称",
            beforeValueSummary: "旧职务名称",
            afterValueSummary: "新职务名称",
          },
        ],
        validation_result: { ok: true, issues: [] },
        base_updated_at: baseUpdatedAt,
        base_snapshot: { id: "position-1", name: "旧职务名称" },
        changes: [],
        apply_logs: [],
      },
    ],
  });
  const service = new AiBusinessEditApplyService(prisma);

  await assert.rejects(
    () =>
      service.applyDraft("user-1", "draft-1", {
        permissions: action.requiredPermissions,
        enabledModuleKeys: action.moduleKeys,
        approvalId: "approval-unbound",
      }),
    /does not match draft/,
  );
});

test("apply service accepts approval metadata persisted as JSON string", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updatePosition,
  )!;
  const baseUpdatedAt = new Date("2026-01-01T00:00:00.000Z");
  const prisma = createMemoryPrisma({
    positions: [
      {
        id: "position-1",
        name: "旧职务名称",
        type: "sales",
        level: "L1",
        department: "sales",
        updated_at: baseUpdatedAt,
      },
    ],
    approvals: [
      {
        id: "approval-json",
        user_id: "user-1",
        status: "approved",
        tool_id: AI_TOOL_IDS.applyBusinessEditDraft,
        run_id: "run-1",
        metadata: JSON.stringify({
          businessEditDraftId: "draft-1",
        }),
      },
    ],
    drafts: [
      {
        id: "draft-1",
        user_id: "user-1",
        run_id: "run-1",
        action_id: action.id,
        entity_type: "position",
        entity_id: "position-1",
        operation: "update",
        status: "draft",
        required_permissions: action.requiredPermissions,
        input: {
          actionId: action.id,
          entityId: "position-1",
          fields: { name: "新职务名称" },
        },
        normalized_payload: { name: "新职务名称" },
        field_diff: [
          {
            fieldPath: "name",
            fieldLabel: "职务名称",
            beforeValueSummary: "旧职务名称",
            afterValueSummary: "新职务名称",
          },
        ],
        validation_result: { ok: true, issues: [] },
        base_updated_at: baseUpdatedAt,
        base_snapshot: { id: "position-1", name: "旧职务名称" },
        changes: [],
        apply_logs: [],
      },
    ],
  });
  const service = new AiBusinessEditApplyService(prisma);

  const result = await service.applyDraft("user-1", "draft-1", {
    permissions: action.requiredPermissions,
    enabledModuleKeys: action.moduleKeys,
    approvalId: "approval-json",
  });

  assert.equal(result.draft.status, "applied");
  assert.equal(result.applyResult.affectedEntityId, "position-1");
});

test("draft service summarizes relation field diffs with display names", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.createMold,
  )!;
  const prisma = createMemoryPrisma({
    customers: [
      {
        id: "customer-1",
        name: "本厂",
        customer_code: "000",
        is_active: true,
        updated_at: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    molds: [],
  });
  const service = new AiBusinessEditDraftService(prisma);

  const draft = await service.prepareDraft(
    "user-1",
    {
      actionId: action.id,
      fields: {
        mold_number: "2026-0002",
        mold_name: "手机后盖模",
        customer_id: "customer-1",
      },
    },
    {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    },
  );

  const customerChange = draft.field_diff.find(
    (change: any) => change.fieldPath === "customer_id",
  );
  assert.ok(customerChange);
  assert.equal(customerChange.afterValueSummary, "本厂");
  assert.equal(
    (draft.metadata as Record<string, any>)?.resolvedRelations?.customer_id
      ?.displayName,
    "本厂",
  );
});

test("draft service resolves quotation virtual fields from attributes", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updateQuotation,
  )!;
  const prisma = createMemoryPrisma({
    quotations: [
      {
        id: "quotation-1",
        quotation_number: "QT-001",
        title: "旧报价",
        customer_id: "customer-1",
        currency: "CNY",
        total: 100,
        status: "draft",
        items: [],
        attributes: {
          basic_info: {
            product_name: "旧产品",
            product_weight: 20,
          },
          ai_suggestion: {
            estimated_total: 120,
          },
        },
        updated_at: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
  });
  const service = new AiBusinessEditDraftService(prisma);

  const draft = await service.prepareDraft(
    "user-1",
    {
      actionId: action.id,
      entityId: "quotation-1",
      fields: {
        product_name: "新产品",
        product_weight: 35,
        estimated_total: 188,
      },
    },
    {
      permissions: action.requiredPermissions,
      enabledModuleKeys: action.moduleKeys,
    },
  );

  const productNameChange = draft.field_diff.find(
    (change: any) => change.fieldPath === "product_name",
  );
  assert.ok(productNameChange);
  assert.equal(productNameChange.beforeValueSummary, "旧产品");
  assert.equal(productNameChange.afterValueSummary, "新产品");
  assert.equal(draft.base_snapshot.product_weight, 20);
  assert.equal(draft.base_snapshot.estimated_total, 120);
});

test("apply service stores quotation basics and AI suggestions in attributes", async () => {
  const action = businessEditActionDefinitions.find(
    (item) => item.id === AI_BUSINESS_EDIT_ACTION_IDS.updateQuotation,
  )!;
  const baseUpdatedAt = new Date("2026-01-01T00:00:00.000Z");
  const records: Record<string, any> = {
    quotations: [
      {
        id: "quotation-1",
        quotation_number: "QT-001",
        title: "旧报价",
        customer_id: "customer-1",
        currency: "CNY",
        quotation_type: "plastic_mold",
        total: 100,
        status: "draft",
        notes: null,
        terms_and_conditions: null,
        items: [],
        attributes: {
          basic_info: { product_name: "旧产品" },
          manual_total_override: true,
          manual_total_reason: "legacy manual total",
        },
        updated_at: baseUpdatedAt,
      },
    ],
    approvals: [
      {
        id: "approval-quotation",
        user_id: "user-1",
        status: "approved",
        tool_id: AI_TOOL_IDS.applyBusinessEditDraft,
        metadata: { businessEditDraftId: "draft-quotation" },
      },
    ],
    drafts: [
      {
        id: "draft-quotation",
        user_id: "user-1",
        action_id: action.id,
        entity_type: "quotation",
        entity_id: "quotation-1",
        operation: "update",
        status: "draft",
        required_permissions: action.requiredPermissions,
        input: {
          actionId: action.id,
          entityId: "quotation-1",
          fields: {
            product_name: "新产品",
            field_suggestions: { mold_base_cost: 500 },
            item_suggestions: [
              { category: "加工", name: "行位", unit_price: 300 },
            ],
            estimated_total: 800,
          },
        },
        normalized_payload: {
          product_name: "新产品",
          field_suggestions: { mold_base_cost: 500 },
          item_suggestions: [
            { category: "加工", name: "行位", unit_price: 300 },
          ],
          estimated_total: 800,
        },
        field_diff: [
          {
            fieldPath: "product_name",
            fieldLabel: "产品名称",
            beforeValueSummary: "旧产品",
            afterValueSummary: "新产品",
          },
        ],
        validation_result: { ok: true, issues: [] },
        base_updated_at: baseUpdatedAt,
        base_snapshot: { id: "quotation-1", product_name: "旧产品" },
        changes: [],
        apply_logs: [],
      },
    ],
  };
  const prisma = createMemoryPrisma(records);
  const service = new AiBusinessEditApplyService(prisma);

  const result = await service.applyDraft("user-1", "draft-quotation", {
    permissions: action.requiredPermissions,
    enabledModuleKeys: action.moduleKeys,
    approvalId: "approval-quotation",
  });

  assert.equal(result.draft.status, "applied");
  const quotation = records.quotations[0];
  assert.equal(quotation.attributes.basic_info.product_name, "新产品");
  assert.deepEqual(quotation.attributes.ai_suggestion.field_suggestions, {
    mold_base_cost: 500,
  });
  assert.equal(quotation.attributes.ai_suggestion.estimated_total, 800);
  assert.equal(quotation.total, 100);
  assert.equal(records.quotationHistories[0].actor_id, "user-1");
});

test("chat agent allows business edit tool chain", () => {
  const businessEditToolIds = new Set([
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
    AI_TOOL_IDS.deleteQuotations,
  ]);
  businessEditToolIds.forEach((toolId) =>
    assert.equal(chatAgent.allowedToolIds.includes(toolId), true),
  );
});

test("quotation delete tool requires high-risk confirmation", () => {
  const tool = AI_TOOL_DEFINITIONS.find(
    (item) => item.id === AI_TOOL_IDS.deleteQuotations,
  );

  assert.ok(tool);
  assert.equal(tool.riskLevel, "business-mutation");
  assert.equal(tool.requiresConfirmation, true);
  assert.deepEqual(tool.permissions, ["mold:quotation:delete"]);
  assert.equal(isCloudBusinessToolId(AI_TOOL_IDS.deleteQuotations), true);
  assert.equal(
    validateAiToolInput(deleteQuotationsInputSchema, {
      criteria: "missing_customer_name",
      limit: 50,
      reason: "删除没有客户名的报价单",
    }).ok,
    true,
  );
});

test("agent runtime maps approved missing-customer quotation deletion to mutation tool", () => {
  const toolCall =
    __localAgentRuntimeTestHooks.inferDeterministicBusinessMutationToolCall(
      {
        streamId: "test-delete-quotations",
        conversationId: "test-conversation",
        capability: "chat",
        agentId: "chat-agent",
        provider: {
          id: "managed",
          name: "Managed",
          provider: "openai",
          enabled: true,
          modes: ["chat"],
        } as any,
        model: "test-model",
        mode: "auto",
        prompt: "删除没有客户名的报价单",
        messages: [{ role: "user", content: "删除没有客户名的报价单" }],
        metadata: { planApproved: true },
      },
      AI_TOOL_DEFINITIONS,
    );

  assert.ok(toolCall);
  assert.equal(toolCall.toolId, AI_TOOL_IDS.deleteQuotations);
  assert.deepEqual(toolCall.input, {
    criteria: "missing_customer_name",
    limit: 50,
    reason: "删除没有客户名的报价单",
  });
});

test("agent runtime requires confirmation before quotation deletion plan", () => {
  const tools = AI_TOOL_DEFINITIONS.filter((tool) =>
    chatAgent.allowedToolIds.includes(tool.id),
  );
  const plan = __localAgentRuntimeTestHooks.buildAgentPlan({
    request: {
      streamId: "test-delete-quotations-plan",
      conversationId: "test-conversation",
      capability: "chat",
      agentId: "chat-agent",
      provider: {
        id: "managed",
        name: "Managed",
        provider: "openai",
        enabled: true,
        modes: ["chat"],
      } as any,
      model: "test-model",
      mode: "auto",
      prompt: "删除没有客户名的报价单",
      messages: [{ role: "user", content: "删除没有客户名的报价单" }],
      metadata: {},
    },
    tools,
    budget: {},
    metadata: {},
  });

  assert.equal(plan.requires_confirmation, true);
  assert.equal(plan.risk_level, "business-mutation");
  assert.equal(
    plan.items.some((item) =>
      item.tools.includes(AI_TOOL_IDS.deleteQuotations),
    ),
    true,
  );
});

test("agent runtime forwards approved plan id to quotation deletion tool", async () => {
  const originalFetch = globalThis.fetch;
  const requests: any[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    requests.push(JSON.parse(String(init?.body || "{}")));
    return new Response(
      JSON.stringify({
        toolId: AI_TOOL_IDS.deleteQuotations,
        success: true,
        status: "completed",
        toolCallId: "tool-call-1",
        output: {
          matchedCount: 1,
          deletedCount: 1,
          skippedCount: 0,
          deleted: [{ quotationNumber: "QT-empty" }],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const events: any[] = [];
    await new Promise<void>((resolve) => {
      localAgentRuntime.execute(
        {
          streamId: "test-delete-quotations-approved-plan",
          conversationId: "test-conversation",
          capability: "chat",
          agentId: "chat-agent",
          provider: {
            id: "managed",
            name: "Managed",
            provider: "openai",
            enabled: true,
            modes: ["chat"],
          } as any,
          model: "test-model",
          mode: "auto",
          prompt: "继续执行 AI 智能体任务：删除没有客户名的报价单",
          messages: [
            {
              role: "user",
              content: "继续执行 AI 智能体任务：删除没有客户名的报价单",
            },
          ],
          runtimeContext: {
            localServerBaseUrl: "http://localhost:8008",
            localAuthToken: "test-token",
          },
          metadata: {
            planApproved: true,
            runId: "run-delete-quotations",
            approvalId: "approval-delete-quotations",
            approvedToolId: AI_TOOL_IDS.deleteQuotations,
          },
        },
        (_streamId, event) => {
          events.push(event);
          if (event.type === "done") resolve();
        },
      );
    });

    assert.equal(requests.length, 1);
    assert.equal(requests[0].toolId, AI_TOOL_IDS.deleteQuotations);
    assert.equal(requests[0].metadata.approvalId, "approval-delete-quotations");
    assert.match(
      events
        .filter((event) => event.type === "text_delta")
        .map((event) => event.delta)
        .join(""),
      /已删除 1 个没有客户名的报价单/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("business tool runner deletes quotations without customer name and skips linked records", async () => {
  const records: Record<string, any> = {
    customers: [{ id: "customer-1", name: "本厂" }],
    quotations: [
      {
        id: "quotation-empty",
        quotation_number: "QT-empty",
        title: "空客户报价",
        customer_id: "",
      },
      {
        id: "quotation-missing",
        quotation_number: "QT-missing",
        title: "客户不存在报价",
        customer_id: "customer-missing",
      },
      {
        id: "quotation-valid",
        quotation_number: "QT-valid",
        title: "正常报价",
        customer_id: "customer-1",
      },
      {
        id: "quotation-linked",
        quotation_number: "QT-linked",
        title: "已关联报价",
        customer_id: "",
      },
    ],
    molds: [{ id: "mold-1", quotation_id: "quotation-linked" }],
  };
  const runner = new BusinessToolRunner(createMemoryPrisma(records));

  const result = (await runner.run(
    {
      toolId: AI_TOOL_IDS.deleteQuotations,
      input: {
        criteria: "missing_customer_name",
        reason: "删除没有客户名的报价单",
      },
    },
    { userId: "user-1", permissions: ["mold:quotation:delete"] },
  )) as Record<string, any>;

  assert.equal(result.matchedCount, 3);
  assert.equal(result.deletedCount, 2);
  assert.equal(result.skippedCount, 1);
  assert.deepEqual(
    (result.deleted as any[]).map((item) => item.quotationNumber).sort(),
    ["QT-empty", "QT-missing"],
  );
  assert.deepEqual(records.quotations.map((item: any) => item.id).sort(), [
    "quotation-linked",
    "quotation-valid",
  ]);
  assert.equal(records.quotationHistories.length, 2);
  assert.equal(records.quotationHistories[0].actor_id, "user-1");
});

test("agent runtime asks for missing create fields before draft generation", async () => {
  const events: any[] = [];
  await new Promise<void>((resolve) => {
    localAgentRuntime.execute(
      {
        streamId: "test-missing-create-fields",
        conversationId: "test-conversation",
        capability: "chat",
        agentId: "chat-agent",
        provider: {
          id: "managed",
          name: "Managed",
          provider: "openai",
          enabled: true,
          modes: ["chat"],
        } as any,
        model: "test-model",
        mode: "auto",
        prompt: "新建一套模具",
        messages: [{ role: "user", content: "新建一套模具" }],
        metadata: {
          planApproved: true,
          runId: "test-missing-create-fields-run",
          localServerBaseUrl: "http://localhost:8008",
          localAuthToken: "test-token",
        },
      },
      (_streamId, event) => {
        events.push(event);
        if (event.type === "done") resolve();
      },
    );
  });

  const text = events
    .filter((event) => event.type === "text_delta")
    .map((event) => event.delta)
    .join("");
  assert.match(text, /模具编号、模具名称、客户/);
  assert.equal(
    events.some((event) => event.type === "business_edit_draft_created"),
    false,
  );
  assert.equal(events.at(-1)?.type, "done");
});

test("agent runtime parses shorthand answers after missing create field prompt", () => {
  const toolCall =
    __localAgentRuntimeTestHooks.inferDeterministicBusinessEditToolCall(
      {
        streamId: "test-shorthand-create-fields",
        conversationId: "test-conversation",
        capability: "chat",
        agentId: "chat-agent",
        provider: {
          id: "managed",
          name: "Managed",
          provider: "openai",
          enabled: true,
          modes: ["chat"],
        } as any,
        model: "test-model",
        mode: "auto",
        prompt: "2026-002、手机后盖、本厂",
        messages: [
          { role: "user", content: "随便新建一套模具" },
          {
            role: "assistant",
            content:
              "可以，我需要先补齐必填字段再生成 mold.create 草稿：模具编号、模具名称、客户。",
          },
          { role: "user", content: "2026-002、手机后盖、本厂" },
        ],
        metadata: { planApproved: true },
      },
      AI_TOOL_DEFINITIONS,
    );

  assert.ok(toolCall);
  assert.equal(toolCall.input.actionId, AI_BUSINESS_EDIT_ACTION_IDS.createMold);
  assert.deepEqual(toolCall.input.fields, {
    mold_number: "2026-002",
    mold_name: "手机后盖",
  });
  assert.equal(
    __localAgentRuntimeTestHooks.getCreateDraftMissingQuestion(toolCall),
    null,
  );
  assert.deepEqual((toolCall.input.metadata as any).resolveBusinessRelations, [
    {
      field: "customer_id",
      label: "客户",
      entityType: "customer",
      keyword: "本厂",
      limit: 5,
    },
  ]);
});

test("agent runtime asks for missing quotation create fields", async () => {
  const events: any[] = [];
  await new Promise<void>((resolve) => {
    localAgentRuntime.execute(
      {
        streamId: "test-missing-quotation-fields",
        conversationId: "test-conversation",
        capability: "chat",
        agentId: "chat-agent",
        provider: {
          id: "managed",
          name: "Managed",
          provider: "openai",
          enabled: true,
          modes: ["chat"],
        } as any,
        model: "test-model",
        mode: "auto",
        prompt: "新建报价单",
        messages: [{ role: "user", content: "新建报价单" }],
        metadata: {
          planApproved: true,
          runId: "test-missing-quotation-fields-run",
          localServerBaseUrl: "http://localhost:8008",
          localAuthToken: "test-token",
        },
      },
      (_streamId, event) => {
        events.push(event);
        if (event.type === "done") resolve();
      },
    );
  });

  const text = events
    .filter((event) => event.type === "text_delta")
    .map((event) => event.delta)
    .join("");
  assert.match(text, /报价标题、客户/);
  assert.equal(
    events.some((event) => event.type === "business_edit_draft_created"),
    false,
  );
});

test("agent runtime parses quotation shorthand answers", () => {
  const toolCall =
    __localAgentRuntimeTestHooks.inferDeterministicBusinessEditToolCall(
      {
        streamId: "test-quotation-shorthand-create-fields",
        conversationId: "test-conversation",
        capability: "chat",
        agentId: "chat-agent",
        provider: {
          id: "managed",
          name: "Managed",
          provider: "openai",
          enabled: true,
          modes: ["chat"],
        } as any,
        model: "test-model",
        mode: "auto",
        prompt: "手机后盖模报价、本厂",
        messages: [
          { role: "user", content: "新建报价单" },
          {
            role: "assistant",
            content:
              "可以，我需要先补齐必填字段再生成 quotation.create 草稿：报价标题、客户。",
          },
          { role: "user", content: "手机后盖模报价、本厂" },
        ],
        metadata: { planApproved: true },
      },
      AI_TOOL_DEFINITIONS,
    );

  assert.ok(toolCall);
  assert.equal(
    toolCall.input.actionId,
    AI_BUSINESS_EDIT_ACTION_IDS.createQuotation,
  );
  assert.deepEqual(toolCall.input.fields, {
    title: "手机后盖模报价",
  });
  assert.equal(
    __localAgentRuntimeTestHooks.getCreateDraftMissingQuestion(toolCall),
    null,
  );
  assert.deepEqual((toolCall.input.metadata as any).resolveBusinessRelations, [
    {
      field: "customer_id",
      label: "客户",
      entityType: "customer",
      keyword: "本厂",
      limit: 5,
    },
  ]);
});

test("agent runtime expands budget for deterministic batch quotation creation", () => {
  const budget = __localAgentRuntimeTestHooks.buildAdaptiveAgentBudget(
    {
      streamId: "test-batch-quotation-budget",
      conversationId: "test-conversation",
      capability: "chat",
      agentId: "chat-agent",
      provider: {
        id: "managed",
        name: "Managed",
        provider: "openai",
        enabled: true,
        modes: ["chat"],
      } as any,
      model: "test-model",
      mode: "auto",
      prompt: "随机生成2个测试报价",
      messages: [{ role: "user", content: "随机生成2个测试报价" }],
      metadata: {},
    },
    {},
  );

  assert.equal(
    __localAgentRuntimeTestHooks.inferDeterministicBatchQuotationCreateCount({
      streamId: "test-batch-quotation-count",
      conversationId: "test-conversation",
      capability: "chat",
      agentId: "chat-agent",
      provider: {
        id: "managed",
        name: "Managed",
        provider: "openai",
        enabled: true,
        modes: ["chat"],
      } as any,
      model: "test-model",
      mode: "auto",
      prompt: "随机生成两个测试报价",
      messages: [{ role: "user", content: "随机生成两个测试报价" }],
      metadata: {},
    }),
    2,
  );
  assert.equal(Number(budget.maxToolCalls) >= 6, true);
  assert.equal(Number(budget.maxSteps) >= 8, true);
});

test("agent plan treats generated quotation drafts as write-draft intent", () => {
  const tools = AI_TOOL_DEFINITIONS.filter((tool) =>
    chatAgent.allowedToolIds.includes(tool.id),
  );
  const prompt =
    "请生成2个测试报价草稿，并允许使用 generateQuotationDraft 工具";
  const metadata = { agentPermissionMode: "full-access" };
  const plan = __localAgentRuntimeTestHooks.buildAgentPlan({
    request: {
      streamId: "test-generated-quotation-drafts-plan",
      conversationId: "test-conversation",
      capability: "chat",
      agentId: "chat-agent",
      provider: {
        id: "managed",
        name: "Managed",
        provider: "openai",
        enabled: true,
        modes: ["chat"],
      } as any,
      model: "test-model",
      mode: "auto",
      prompt,
      messages: [{ role: "user", content: prompt }],
      metadata,
    },
    tools,
    budget: {},
    metadata,
  });

  assert.equal(plan.requires_confirmation, false);
  assert.equal(
    plan.items.some((item) => item.id === "prepare-drafts"),
    true,
  );
  assert.equal(
    (plan.metadata.plannedToolIds || []).includes(
      AI_TOOL_IDS.prepareBusinessEditDraft,
    ),
    true,
  );
  assert.equal(
    (plan.metadata.plannedToolIds || []).includes(
      AI_TOOL_IDS.applyBusinessEditDraft,
    ),
    true,
  );
});

test("agent runtime creates two approved test quotations without model loop", async () => {
  const originalFetch = globalThis.fetch;
  const requests: any[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body || "{}"));
    requests.push(body);
    if (body.toolId === AI_TOOL_IDS.resolveBusinessEntity) {
      return new Response(
        JSON.stringify({
          toolId: AI_TOOL_IDS.resolveBusinessEntity,
          success: true,
          status: "completed",
          toolCallId: "tool-call-resolve-customer",
          output: {
            candidates: [
              {
                id: "customer-1",
                displayName: "本厂",
                name: "本厂",
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (body.toolId === AI_TOOL_IDS.prepareBusinessEditDraft) {
      const draftIndex = requests.filter(
        (request) => request.toolId === AI_TOOL_IDS.prepareBusinessEditDraft,
      ).length;
      return new Response(
        JSON.stringify({
          toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
          success: true,
          status: "completed",
          toolCallId: `tool-call-prepare-${draftIndex}`,
          output: {
            id: `draft-${draftIndex}`,
            action_id: AI_BUSINESS_EDIT_ACTION_IDS.createQuotation,
            entity_type: "quotation",
            status: "draft",
            validation_result: { ok: true, issues: [] },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (body.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
      const applyIndex = requests.filter(
        (request) => request.toolId === AI_TOOL_IDS.applyBusinessEditDraft,
      ).length;
      return new Response(
        JSON.stringify({
          toolId: AI_TOOL_IDS.applyBusinessEditDraft,
          success: true,
          status: "completed",
          toolCallId: `tool-call-apply-${applyIndex}`,
          output: {
            draft: {
              id: body.input.draftId,
              status: "applied",
            },
            applyResult: {
              affectedEntityType: "quotation",
              affectedEntityId: `quotation-${applyIndex}`,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(JSON.stringify({ success: false }), { status: 500 });
  }) as typeof fetch;

  try {
    const events: any[] = [];
    await new Promise<void>((resolve) => {
      localAgentRuntime.execute(
        {
          streamId: "test-batch-quotation-create",
          conversationId: "test-conversation",
          capability: "chat",
          agentId: "chat-agent",
          provider: {
            id: "managed",
            name: "Managed",
            provider: "openai",
            enabled: true,
            modes: ["chat"],
          } as any,
          model: "test-model",
          mode: "auto",
          prompt: "随机生成2个测试报价",
          messages: [{ role: "user", content: "随机生成2个测试报价" }],
          runtimeContext: {
            localServerBaseUrl: "http://localhost:8008",
            localAuthToken: "test-token",
          },
          metadata: {
            planApproved: true,
            runId: "run-batch-quotation-create",
            agentPermissionMode: "full-access",
          },
        },
        (_streamId, event) => {
          events.push(event);
          if (event.type === "done") resolve();
        },
      );
    });

    assert.deepEqual(
      requests.map((request) => request.toolId),
      [
        AI_TOOL_IDS.resolveBusinessEntity,
        AI_TOOL_IDS.prepareBusinessEditDraft,
        AI_TOOL_IDS.applyBusinessEditDraft,
        AI_TOOL_IDS.prepareBusinessEditDraft,
        AI_TOOL_IDS.applyBusinessEditDraft,
      ],
    );
    assert.equal(
      requests[1].input.actionId,
      AI_BUSINESS_EDIT_ACTION_IDS.createQuotation,
    );
    assert.equal(requests[1].input.fields.customer_id, "customer-1");
    assert.equal(requests[3].input.fields.customer_id, "customer-1");
    assert.equal(
      events.filter((event) => event.type === "business_edit_applied").length,
      2,
    );
    assert.match(
      events
        .filter((event) => event.type === "text_delta")
        .map((event) => event.delta)
        .join(""),
      /已生成并创建 2 个测试报价/,
    );
    assert.equal(
      events.some(
        (event) =>
          event.type === "run_failed" &&
          /最大步骤数/.test(String(event.message || "")),
      ),
      false,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("agent runtime routes draft redisplay requests without model fallback", () => {
  const draftId = "cbbffb37-b110-45e7-b9da-ace305c44f18";
  const redisplayId = __localAgentRuntimeTestHooks.inferDraftRedisplayId({
    streamId: "test-draft-redisplay",
    conversationId: "test-conversation",
    capability: "chat",
    agentId: "chat-agent",
    provider: {
      id: "managed",
      name: "Managed",
      provider: "openai",
      enabled: true,
      modes: ["chat"],
    } as any,
    model: "test-model",
    mode: "auto",
    prompt: "未显示，重新生成",
    messages: [
      {
        role: "assistant",
        content: `当前草稿 ${draftId} 已就绪，内容如下：`,
      },
      { role: "user", content: "未显示，重新生成" },
    ],
    metadata: { planApproved: true },
  });

  assert.equal(redisplayId, draftId);
});

test("agent runtime keeps read-only mold queries out of approval flow", () => {
  const tools = AI_TOOL_DEFINITIONS.filter((tool) =>
    chatAgent.allowedToolIds.includes(tool.id),
  );
  const cases = [
    { label: "interactive", metadata: { agentPermissionMode: "smart" } },
    {
      label: "background",
      metadata: { backgroundRun: true, agentPermissionMode: "smart" },
    },
    {
      label: "workflow",
      metadata: { workflowId: "workflow-1", agentPermissionMode: "smart" },
    },
  ];
  const queryCases = [
    {
      label: "mold-query",
      prompt: "目前有几套模具",
      expectedReadTool: AI_TOOL_IDS.searchMolds,
    },
    {
      label: "task-query",
      prompt: "查询下目前有多少任务，并列出前几条任务标题",
      expectedReadTool: AI_TOOL_IDS.searchTasks,
    },
    {
      label: "quotation-query",
      prompt: "查询下最近有哪些报价单",
      expectedReadTool: AI_TOOL_IDS.searchQuotations,
    },
  ];

  for (const queryCase of queryCases) {
    for (const testCase of cases) {
      const label = `${queryCase.label}:${testCase.label}`;
      const plan = __localAgentRuntimeTestHooks.buildAgentPlan({
        request: {
          streamId: `test-read-only-query-${label}`,
          conversationId: "test-conversation",
          capability: "chat",
          agentId: "chat-agent",
          provider: {
            id: "managed",
            name: "Managed",
            provider: "openai",
            enabled: true,
            modes: ["chat"],
          } as any,
          model: "test-model",
          mode: "auto",
          prompt: queryCase.prompt,
          messages: [{ role: "user", content: queryCase.prompt }],
          metadata: testCase.metadata,
        },
        tools,
        budget: {},
        metadata: testCase.metadata,
      });

      assert.equal(plan.requires_confirmation, false, label);
      assert.equal(
        plan.items.some((item) => item.id === "prepare-drafts"),
        false,
        label,
      );
      assert.equal(
        plan.items.some((item) =>
          item.tools.some(
            (toolId) =>
              toolId === AI_TOOL_IDS.prepareBusinessEditDraft ||
              toolId === AI_TOOL_IDS.applyBusinessEditDraft ||
              toolId === AI_TOOL_IDS.createTaskDraft ||
              toolId === AI_TOOL_IDS.updateTaskStatusDraft ||
              toolId === AI_TOOL_IDS.addTaskNoteDraft,
          ),
        ),
        false,
        label,
      );
      assert.equal(
        plan.items.some((item) =>
          item.tools.includes(queryCase.expectedReadTool),
        ),
        true,
        label,
      );
    }
  }
});

test("agent runtime defaults to manual permission for read-sensitive tools", () => {
  const tools = AI_TOOL_DEFINITIONS.filter((tool) =>
    chatAgent.allowedToolIds.includes(tool.id),
  );
  const prompt = "目前有几套模具";
  const metadata = {};
  const plan = __localAgentRuntimeTestHooks.buildAgentPlan({
    request: {
      streamId: "test-manual-permission-read-query",
      conversationId: "test-conversation",
      capability: "chat",
      agentId: "chat-agent",
      provider: {
        id: "managed",
        name: "Managed",
        provider: "openai",
        enabled: true,
        modes: ["chat"],
      } as any,
      model: "test-model",
      mode: "auto",
      prompt,
      messages: [{ role: "user", content: prompt }],
      metadata,
    },
    tools,
    budget: {},
    metadata,
  });

  assert.equal(DEFAULT_AI_AGENT_PERMISSION_MODE, "manual");
  assert.equal(plan.requires_confirmation, true);
  assert.equal(
    plan.items.some(
      (item) =>
        item.id === "collect-context" &&
        item.requires_confirmation &&
        item.tools.includes(AI_TOOL_IDS.searchMolds),
    ),
    true,
  );
});
