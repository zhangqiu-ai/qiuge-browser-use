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
  applyBusinessEditDraftInputSchema,
  prepareBusinessEditDraftInputSchema,
  validateAiToolInput,
} from "../shared/ai";
import { AiBusinessEditRegistry } from "../local_server/src/ai/edit-actions/aiBusinessEditRegistry";
import { AiBusinessEditDraftService } from "../local_server/src/ai/edit-actions/aiBusinessEditDraftService";
import { AiBusinessEditApplyService } from "../local_server/src/ai/edit-actions/aiBusinessEditApplyService";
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
      findUnique: async ({ where }: any) =>
        (records.molds || []).find((item: any) => item.id === where.id) ||
        null,
    },
    customer: {
      findMany: async ({ where }: any = {}) => {
        const rows = records.customers || [];
        const keyword =
          where?.OR?.find((item: any) => item?.name?.contains)?.name?.contains ||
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
  assert.deepEqual(
    (toolCall.input.metadata as any).resolveBusinessRelations,
    [
      {
        field: "customer_id",
        label: "客户",
        entityType: "customer",
        keyword: "本厂",
        limit: 5,
      },
    ],
  );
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
    { label: "interactive", metadata: {} },
    { label: "background", metadata: { backgroundRun: true } },
    { label: "workflow", metadata: { workflowId: "workflow-1" } },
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
