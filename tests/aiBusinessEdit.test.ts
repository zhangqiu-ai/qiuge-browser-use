import test from "node:test";
import assert from "node:assert/strict";

import {
  AI_BUSINESS_EDIT_ACTION_IDS,
  businessEditActionDefinitions,
} from "../shared/ai/edit-actions";
import { chatAgent } from "../shared/ai/agents";
import {
  AI_TOOL_IDS,
  applyBusinessEditDraftInputSchema,
  prepareBusinessEditDraftInputSchema,
  validateAiToolInput,
} from "../shared/ai";
import { AiBusinessEditRegistry } from "../local_server/src/ai/edit-actions/aiBusinessEditRegistry";
import { AiBusinessEditDraftService } from "../local_server/src/ai/edit-actions/aiBusinessEditDraftService";
import { AiBusinessEditApplyService } from "../local_server/src/ai/edit-actions/aiBusinessEditApplyService";

const createMemoryPrisma = (records: Record<string, any> = {}) => {
  const drafts: any[] = records.drafts || [];
  const changes: any[] = [];
  const prisma: any = {
    position: {
      findMany: async () => records.positionDuplicates || [],
      findUnique: async ({ where }: any) =>
        (records.positions || []).find((item: any) => item.id === where.id) ||
        null,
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
              (!where.entity_type ||
                draft.entity_type === where.entity_type) &&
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
  assert.equal(quotation.fieldPolicy.highRiskFields.includes("total"), true);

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

test("chat agent allows business edit tool chain", () => {
  const businessEditToolIds = new Set([
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ]);
  businessEditToolIds.forEach((toolId) =>
    assert.equal(chatAgent.allowedToolIds.includes(toolId), true),
  );
});
