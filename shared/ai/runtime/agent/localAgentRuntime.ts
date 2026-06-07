import type {
  AiAgentPlan,
  AiAgentPlanItem,
  AiToolRiskLevel,
  AiExecutionRequest,
  AiStreamEvent,
  AiToolCallRequest,
  AiToolCallResult,
  AiToolDefinition,
} from "../../contracts";
import { AI_AGENT_DEFINITIONS } from "../../agents";
import { assembleAgentPrompt } from "../../prompts";
import {
  AI_TOOL_DEFINITIONS,
  AI_TOOL_IDS,
  normalizeAiAgentPermissionMode,
  requiresAiToolApprovalForMode,
} from "../../tools";
import {
  AI_BUSINESS_EDIT_ACTION_IDS,
  businessEditActionDefinitions,
} from "../../edit-actions";
import { localAiExecutor } from "../executors";
import { streamControllerRegistry } from "../streaming";

type SendStreamEvent = (streamId: string, event: AiStreamEvent) => void;

type ActiveAgentRunRecord = {
  streamId: string;
  runId: string;
  usageRecordId?: string;
  capability: string;
  localServerBaseUrl: string;
  localAuthToken: string;
  startedAt: number;
  sendEvent: SendStreamEvent;
};

const DEFAULT_INTERACTIVE_LIMITS = {
  maxSteps: 5,
  maxToolCalls: 3,
  maxModelCalls: 5,
  maxRuntimeSeconds: 180,
  maxStepSeconds: 60,
};

const MAX_DETERMINISTIC_BATCH_QUOTATION_CREATES = 5;

const AGENT_PLAN_VERSION = "agent-plan-v1";

const RISK_ORDER: AiToolRiskLevel[] = [
  "read-public",
  "read-sensitive",
  "external-network",
  "write-draft",
  "business-mutation",
  "local-file",
  "shell",
];

const activeAgentRuns = new Map<string, ActiveAgentRunRecord>();
const interruptedStreamIds = new Set<string>();
const pausedStreamIds = new Set<string>();

const resolveAgent = (agentId: string) =>
  AI_AGENT_DEFINITIONS.find((agent) => agent.id === agentId) ||
  AI_AGENT_DEFINITIONS.find((agent) => agent.id === "chat-agent") ||
  AI_AGENT_DEFINITIONS[0];

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const isBusinessEditToolId = (toolId: string) =>
  [
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ].includes(toolId as any);

const stringifyForPrompt = (value: unknown): string => {
  const text = JSON.stringify(value);
  return text.length > 6000 ? `${text.slice(0, 6000)}...` : text;
};

const hashText = (value: string): string => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
};

const estimateTextTokens = (text: string): number =>
  Math.ceil([...text].length / 4);

const estimateMessagesTokens = (
  messages: Array<{ content?: string }>,
): number =>
  messages.reduce(
    (total, message) => total + estimateTextTokens(message.content || ""),
    0,
  );

const safeJsonParse = (text: string): Record<string, unknown> | null => {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const parseToolCallRequest = (text: string): AiToolCallRequest | null => {
  const trimmed = text.trim();
  const tagged = trimmed.match(/<tool_call>([\s\S]*?)<\/tool_call>/i)?.[1];
  const payload = safeJsonParse(tagged || trimmed);
  const toolId = payload?.toolId;
  const input = payload?.input;
  if (typeof toolId !== "string" || !input || typeof input !== "object") {
    return null;
  }
  return {
    toolId,
    input: input as Record<string, unknown>,
    metadata: {
      reason: typeof payload.reason === "string" ? payload.reason : undefined,
      impactSummary:
        typeof payload.impactSummary === "string"
          ? payload.impactSummary
          : undefined,
    },
  };
};

const latestUserText = (request: AiExecutionRequest): string => {
  const latest = [...request.messages]
    .reverse()
    .find((message) => message.role === "user");
  const content = latest?.content || "";
  const goalMatch = content.match(/目标[:：]\s*([\s\S]+)$/);
  return (goalMatch?.[1] || content).trim();
};

const previousAssistantText = (request: AiExecutionRequest): string => {
  const latestUserIndex = request.messages
    .map((message, index) => ({ message, index }))
    .reverse()
    .find((item) => item.message.role === "user")?.index;
  if (latestUserIndex === undefined) return "";
  const previousAssistant = request.messages
    .slice(0, latestUserIndex)
    .reverse()
    .find((message) => message.role === "assistant");
  return previousAssistant?.content || "";
};

const previousAssistantDraftId = (
  request: AiExecutionRequest,
): string | null => {
  const assistantText = previousAssistantText(request);
  const match =
    assistantText.match(
      /(?:当前草稿|草稿[（(]?)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
    ) ||
    assistantText.match(
      /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i,
    );
  return match?.[1] || null;
};

const inferDraftRedisplayId = (request: AiExecutionRequest): string | null => {
  const text = latestUserText(request);
  if (
    !/(未显示|没显示|没有显示|看不到|重新生成|重显|显示.*草稿|草稿卡片|重新预览)/.test(
      text,
    )
  ) {
    return null;
  }
  return previousAssistantDraftId(request);
};

const extractInlineValue = (text: string, labels: string[]): string | null => {
  const labelPattern = labels
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const match = text.match(
    new RegExp(
      `(?:${labelPattern})\\s*(?:为|是|=|:|：)?\\s*([^，,。；;\\n\\s]+)`,
      "i",
    ),
  );
  return match?.[1]?.trim() || null;
};

const extractChangeValue = (text: string, labels: string[]): string | null => {
  const labelPattern = labels
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const match = text.match(
    new RegExp(
      `(?:${labelPattern})\\s*(?:改成|改为|修改为|更新为|调整为|设置为|设为|变成|变为|to|as|为|是|=|:|：)\\s*([^，,。；;\\n]+)`,
      "i",
    ),
  );
  return match?.[1]?.trim() || null;
};

const extractNumericValue = (text: string, labels: string[]): number | null => {
  const raw =
    extractInlineValue(text, labels) || extractChangeValue(text, labels);
  if (!raw) return null;
  const match = raw.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : null;
};

const extractTargetKeyword = (
  text: string,
  entityLabels: string[],
  fieldLabels: string[],
): string | null => {
  const fieldPattern = fieldLabels
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const beforeField = text.match(
    new RegExp(`把\\s*([^，,。；;\\n]+?)\\s*的\\s*(?:${fieldPattern})`, "i"),
  );
  const raw =
    beforeField?.[1] ||
    entityLabels
      .map(
        (label) =>
          text.match(
            new RegExp(
              `${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*([^，,。；;\\n\\s]+)`,
              "i",
            ),
          )?.[1],
      )
      .find(Boolean);
  const keyword = raw
    ?.replace(new RegExp(`(?:${entityLabels.join("|")})`, "gi"), "")
    .trim();
  if (!keyword || /^(名称|名字|编号|状态|类型|电话|邮箱|地址)/.test(keyword)) {
    return null;
  }
  return keyword;
};

const assignIfPresent = (
  fields: Record<string, unknown>,
  field: string,
  value: string | null,
) => {
  if (value) fields[field] = value;
};

const extractPositionalCreateValues = (text: string): string[] =>
  text
    .split(/[，,、；;\n]+/)
    .map((item) =>
      item
        .trim()
        .replace(
          /^(报价标题|报价名称|报价单标题|标题|模具编号|编号|模具名称|名称|客户名称|客户|产品编号|产品名称|产品类型|项目编号|项目名称|项目类型|供应商名称|供应商)\s*(?:为|是|=|:|：)?\s*/i,
          "",
        )
        .trim(),
    )
    .filter(Boolean);

const inferPendingCreateActionId = (
  request: AiExecutionRequest,
): string | null => {
  const assistantText = previousAssistantText(request);
  if (!/需要先补齐必填字段|缺少必填字段|请回复/.test(assistantText)) {
    return null;
  }
  if (/mold\.create|模具编号|模具名称/.test(assistantText)) {
    return AI_BUSINESS_EDIT_ACTION_IDS.createMold;
  }
  if (/quotation\.create|报价标题|报价单标题/.test(assistantText)) {
    return AI_BUSINESS_EDIT_ACTION_IDS.createQuotation;
  }
  if (/product\.create|产品编号|产品名称|产品类型/.test(assistantText)) {
    return AI_BUSINESS_EDIT_ACTION_IDS.createProduct;
  }
  if (/project\.create|项目编号|项目名称|项目类型/.test(assistantText)) {
    return AI_BUSINESS_EDIT_ACTION_IDS.createProject;
  }
  if (/customer\.create|客户名称/.test(assistantText)) {
    return AI_BUSINESS_EDIT_ACTION_IDS.createCustomer;
  }
  if (/supplier\.create|供应商名称/.test(assistantText)) {
    return AI_BUSINESS_EDIT_ACTION_IDS.createSupplier;
  }
  return null;
};

const isBlankBusinessFieldValue = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim().length === 0);

const getCreateDraftMissingQuestion = (
  toolCall: AiToolCallRequest,
): string | null => {
  const input = asRecord(toolCall.input);
  const actionId = String(input.actionId || "");
  const action = businessEditActionDefinitions.find(
    (definition) => definition.id === actionId,
  );
  if (!action || action.operation !== "create") return null;

  const fields = asRecord(input.fields);
  const relationRequests = Array.isArray(
    asRecord(input.metadata).resolveBusinessRelations,
  )
    ? (asRecord(input.metadata).resolveBusinessRelations as unknown[])
        .map(asRecord)
        .filter((item) => typeof item.field === "string")
    : [];
  const pendingRelationFields = new Set(
    relationRequests.map((item) => String(item.field)),
  );
  const missingFields = action.fields.filter(
    (field) =>
      field.requiredForCreate &&
      isBlankBusinessFieldValue(fields[field.path]) &&
      !pendingRelationFields.has(field.path),
  );
  if (!missingFields.length) return null;

  const fieldNames = missingFields.map((field) => field.label).join("、");
  const examples: Record<string, string> = {
    [AI_BUSINESS_EDIT_ACTION_IDS.createMold]:
      "模具编号 2026-0002，模具名称 手机后盖模，客户 本厂",
    [AI_BUSINESS_EDIT_ACTION_IDS.createProduct]:
      "产品编号 P-2026-001，产品名称 手机后盖，产品类型 注塑件，客户 本厂",
    [AI_BUSINESS_EDIT_ACTION_IDS.createProject]:
      "项目编号 PRJ-2026-001，项目名称 手机后盖项目，项目类型 模具开发，客户 本厂",
    [AI_BUSINESS_EDIT_ACTION_IDS.createCustomer]: "客户名称 本厂",
    [AI_BUSINESS_EDIT_ACTION_IDS.createSupplier]: "供应商名称 XX钢材",
    [AI_BUSINESS_EDIT_ACTION_IDS.createQuotation]:
      "报价标题 手机后盖模报价，客户 本厂",
  };
  const example = examples[actionId] || fieldNames;
  return [
    `可以，我需要先补齐必填字段再生成 ${actionId} 草稿：${fieldNames}。`,
    `请直接回复这些字段，例如：${example}。`,
  ].join("\n");
};

const addCustomerRelationResolution = (
  text: string,
  relationResolutions: Array<Record<string, unknown>>,
  fallbackKeyword?: string | null,
) => {
  const keyword =
    fallbackKeyword ||
    extractInlineValue(text, ["客户名称", "客户", "customer name", "customer"]);
  if (!keyword) return;
  if (
    relationResolutions.some(
      (item) =>
        item.field === "customer_id" &&
        String(item.keyword || "").trim() === keyword.trim(),
    )
  ) {
    return;
  }
  relationResolutions.push({
    field: "customer_id",
    label: "客户",
    entityType: "customer",
    keyword,
    limit: 5,
  });
};

const extractRequestedCount = (
  text: string,
  fallback = 1,
  max = MAX_DETERMINISTIC_BATCH_QUOTATION_CREATES,
): number => {
  const numberMatch = text.match(/(\d{1,2})\s*(?:个|条|份|张)?/);
  const rawNumber = numberMatch ? Number(numberMatch[1]) : null;
  const chineseNumbers: Array<[RegExp, number]> = [
    [/(?:两|二)\s*(?:个|条|份|张)?/, 2],
    [/三\s*(?:个|条|份|张)?/, 3],
    [/四\s*(?:个|条|份|张)?/, 4],
    [/五\s*(?:个|条|份|张)?/, 5],
    [/一\s*(?:个|条|份|张)?/, 1],
  ];
  const chineseNumber =
    chineseNumbers.find(([pattern]) => pattern.test(text))?.[1] ?? null;
  const count = rawNumber ?? chineseNumber ?? fallback;
  return Math.max(1, Math.min(max, Math.trunc(count)));
};

const inferDeterministicBatchQuotationCreateCount = (
  request: AiExecutionRequest,
): number | null => {
  const text = latestUserText(request);
  if (!/(报价|报价单|quotation|quote)/i.test(text)) return null;
  if (!/(随机|测试|示例|样例|批量)/i.test(text)) return null;
  if (!/(生成|创建|新建|新增|create|add)/i.test(text)) return null;
  return extractRequestedCount(text);
};

const createTestQuotationFields = (
  index: number,
  customerName: string,
): Record<string, unknown> => {
  const scenarios = [
    {
      productName: "测试手机后盖",
      productSize: "150 x 72 x 8 mm",
      productWeight: 38,
      runnerType: "冷流道",
      machineTonnage: "120T",
      plasticType: "ABS",
      steelType: "P20",
      moldCavityCount: 1,
    },
    {
      productName: "测试遥控器外壳",
      productSize: "180 x 45 x 22 mm",
      productWeight: 52,
      runnerType: "热流道",
      machineTonnage: "160T",
      plasticType: "PC",
      steelType: "718H",
      moldCavityCount: 2,
    },
    {
      productName: "测试连接器盖板",
      productSize: "62 x 34 x 12 mm",
      productWeight: 18,
      runnerType: "冷流道",
      machineTonnage: "90T",
      plasticType: "POM",
      steelType: "S136",
      moldCavityCount: 4,
    },
    {
      productName: "测试仪表面板",
      productSize: "220 x 96 x 18 mm",
      productWeight: 86,
      runnerType: "热流道",
      machineTonnage: "250T",
      plasticType: "PP",
      steelType: "NAK80",
      moldCavityCount: 1,
    },
    {
      productName: "测试支架组件",
      productSize: "120 x 80 x 35 mm",
      productWeight: 64,
      runnerType: "冷流道",
      machineTonnage: "180T",
      plasticType: "PA",
      steelType: "H13",
      moldCavityCount: 2,
    },
  ];
  const scenario = scenarios[index % scenarios.length];
  return {
    title: `${scenario.productName}报价-${index + 1}`,
    currency: "CNY",
    quotation_type: "plastic_mold",
    mold_type: "塑料模具",
    product_name: scenario.productName,
    product_size: scenario.productSize,
    product_weight: scenario.productWeight,
    runner_type: scenario.runnerType,
    machine_tonnage: scenario.machineTonnage,
    plastic_type: scenario.plasticType,
    steel_type: scenario.steelType,
    mold_cavity_count: scenario.moldCavityCount,
    notes: `AI 生成的测试报价，用于验证报价流程。默认客户：${customerName}。`,
    terms_and_conditions: "测试报价仅用于流程验证，正式报价请按实际需求复核。",
  };
};

const buildAdaptiveAgentBudget = (
  request: AiExecutionRequest,
  metadata: Record<string, unknown>,
) => {
  const budget: Record<string, unknown> = {
    ...DEFAULT_INTERACTIVE_LIMITS,
    ...asRecord(metadata.budget),
  };
  const batchQuotationCount =
    inferDeterministicBatchQuotationCreateCount(request);
  if (batchQuotationCount) {
    const minToolCalls = batchQuotationCount * 2 + 2;
    const minSteps = batchQuotationCount * 2 + 4;
    budget.maxToolCalls = Math.max(
      Number(budget.maxToolCalls || 0),
      minToolCalls,
    );
    budget.maxSteps = Math.max(Number(budget.maxSteps || 0), minSteps);
    budget.maxModelCalls = Math.max(Number(budget.maxModelCalls || 0), 5);
  }
  return budget;
};

const buildDeterministicQuotationTemplateSchema = (
  name: string,
  text: string,
) => {
  const customBasicFields = [
    { keyword: /颜色|color/i, id: "color", label: "颜色" },
    { keyword: /工艺|process|craft/i, id: "process", label: "工艺" },
    { keyword: /包装|包装方式|package|packaging/i, id: "packaging", label: "包装方式" },
  ]
    .filter((item) => item.keyword.test(text))
    .map((item, index) => ({
      id: item.id,
      label: item.label,
      type: "text",
      group: "产品模具",
      binding_path: `custom.${item.id}`,
      sort_order: 210 + index * 10,
    }));

  return {
    name,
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
        default_value: "CNY",
        sort_order: 30,
      },
      {
        id: "product_name",
        label: "产品名称",
        type: "text",
        group: "产品模具",
        binding_path: "product_name",
        sort_order: 110,
      },
      {
        id: "product_size",
        label: "产品尺寸",
        type: "text",
        group: "产品模具",
        binding_path: "product_size",
        sort_order: 120,
      },
      ...customBasicFields,
      {
        id: "notes",
        label: "备注",
        type: "textarea",
        group: "备注条款",
        binding_path: "notes",
        sort_order: 300,
      },
    ],
    fields: [
      {
        id: "base_cost",
        label: "基础费用",
        type: "number",
        group: "报价测算",
        amount_unit: "yuan",
        default_value: 0,
      },
      {
        id: "tax_rate",
        label: "税率(%)",
        type: "number",
        group: "报价测算",
        default_value: 13,
      },
      {
        id: "profit_rate",
        label: "利润率(%)",
        type: "number",
        group: "报价测算",
        default_value: 15,
      },
    ],
    formulas: [
      {
        id: "before_tax_total",
        target_field_id: "before_tax_total",
        target_label: "税前小计",
        expression: "base_cost",
        precision: 2,
      },
      {
        id: "tax_amount",
        target_field_id: "tax_amount",
        target_label: "税金",
        expression: "before_tax_total * (tax_rate / 100)",
        precision: 2,
      },
      {
        id: "profit_amount",
        target_field_id: "profit_amount",
        target_label: "利润",
        expression: "before_tax_total * (profit_rate / 100)",
        precision: 2,
      },
      {
        id: "final_quote",
        target_field_id: "final_quote",
        target_label: "最终报价",
        expression: "before_tax_total + tax_amount + profit_amount",
        precision: 2,
      },
    ],
  };
};

const inferDeterministicBusinessEditToolCall = (
  request: AiExecutionRequest,
  availableTools: AiToolDefinition[],
): AiToolCallRequest | null => {
  if (
    !availableTools.some(
      (tool) => tool.id === AI_TOOL_IDS.prepareBusinessEditDraft,
    )
  ) {
    return null;
  }

  const text = latestUserText(request);
  const pendingCreateActionId = inferPendingCreateActionId(request);
  const isCreateIntent =
    /(新建|新增|创建|create|add)/i.test(text) || Boolean(pendingCreateActionId);
  const isUpdateIntent =
    /(编辑|修改|更新|改成|改为|调整|设置|change|update|edit)/i.test(text);
  if (!isCreateIntent && !isUpdateIntent) return null;

  let actionId: string | null = null;
  let entityType: string | null = null;
  let targetKeyword: string | null = null;
  const fields: Record<string, unknown> = {};
  const relationResolutions: Array<Record<string, unknown>> = [];
  const positionalValues = pendingCreateActionId
    ? extractPositionalCreateValues(text)
    : [];
  if (
    /(报价模板|模板|quotation template|quote template)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createQuotationTemplate
  ) {
    entityType = "quotationTemplate";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createQuotationTemplate
      : AI_BUSINESS_EDIT_ACTION_IDS.updateQuotationTemplate;
    const templateName =
      extractInlineValue(text, ["模板名称", "模板", "名称", "name"]) ||
      extractChangeValue(text, ["模板名称", "模板", "名称", "name"]) ||
      "AI 报价模板";
    fields.name = templateName;
    fields.scope = /企业共享|公司共享|tenant_shared|shared/i.test(text)
      ? "tenant_shared"
      : "user_only";
    fields.schema = buildDeterministicQuotationTemplateSchema(
      templateName,
      text,
    );
    targetKeyword = extractTargetKeyword(
      text,
      ["报价模板", "模板", "quotation template", "quote template"],
      ["模板名称", "名称", "字段", "公式", "基本信息"],
    );
  } else if (
    /(报价|报价单|quotation|quote)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createQuotation
  ) {
    entityType = "quotation";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createQuotation
      : AI_BUSINESS_EDIT_ACTION_IDS.updateQuotation;
    const title = isCreateIntent
      ? extractInlineValue(text, [
          "报价标题",
          "报价单标题",
          "报价名称",
          "标题",
          "title",
        ])
      : extractChangeValue(text, [
          "报价标题",
          "报价单标题",
          "报价名称",
          "标题",
          "title",
        ]);
    assignIfPresent(fields, "title", title);
    assignIfPresent(
      fields,
      "quotation_type",
      extractInlineValue(text, ["报价类型", "模具类型", "类型", "type"]) ||
        extractChangeValue(text, ["报价类型", "模具类型", "类型", "type"]),
    );
    assignIfPresent(
      fields,
      "product_name",
      extractInlineValue(text, [
        "产品名称",
        "产品",
        "product name",
        "product",
      ]) ||
        extractChangeValue(text, [
          "产品名称",
          "产品",
          "product name",
          "product",
        ]),
    );
    assignIfPresent(
      fields,
      "product_size",
      extractInlineValue(text, ["产品尺寸", "尺寸", "size"]) ||
        extractChangeValue(text, ["产品尺寸", "尺寸", "size"]),
    );
    assignIfPresent(
      fields,
      "runner_type",
      extractInlineValue(text, [
        "进胶类型",
        "流道类型",
        "runner type",
        "runner",
      ]) ||
        extractChangeValue(text, [
          "进胶类型",
          "流道类型",
          "runner type",
          "runner",
        ]),
    );
    assignIfPresent(
      fields,
      "machine_tonnage",
      extractInlineValue(text, ["机台吨位", "吨位", "machine tonnage"]) ||
        extractChangeValue(text, ["机台吨位", "吨位", "machine tonnage"]),
    );
    assignIfPresent(
      fields,
      "plastic_type",
      extractInlineValue(text, ["塑料类型", "塑胶类型", "塑料", "plastic"]) ||
        extractChangeValue(text, ["塑料类型", "塑胶类型", "塑料", "plastic"]),
    );
    assignIfPresent(
      fields,
      "steel_type",
      extractInlineValue(text, ["钢材类型", "钢材", "steel"]) ||
        extractChangeValue(text, ["钢材类型", "钢材", "steel"]),
    );
    assignIfPresent(
      fields,
      "delivery_date",
      extractInlineValue(text, ["交期", "交付日期", "delivery date"]) ||
        extractChangeValue(text, ["交期", "交付日期", "delivery date"]),
    );
    assignIfPresent(
      fields,
      "notes",
      extractInlineValue(text, ["备注", "说明", "notes"]) ||
        extractChangeValue(text, ["备注", "说明", "notes"]),
    );
    assignIfPresent(
      fields,
      "terms_and_conditions",
      extractInlineValue(text, ["条款", "条款和条件", "terms"]) ||
        extractChangeValue(text, ["条款", "条款和条件", "terms"]),
    );
    const productWeight = extractNumericValue(text, [
      "产品重量",
      "重量",
      "weight",
    ]);
    if (productWeight !== null) fields.product_weight = productWeight;
    const cavityCount = extractNumericValue(text, [
      "模具穴数",
      "穴数",
      "cavities",
    ]);
    if (cavityCount !== null)
      fields.mold_cavity_count = Math.trunc(cavityCount);
    const estimatedTotal = extractNumericValue(text, [
      "预估总额",
      "预估报价",
      "估价",
      "报价总额",
      "总额",
    ]);
    if (estimatedTotal !== null) fields.estimated_total = estimatedTotal;
    if (pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createQuotation) {
      assignIfPresent(
        fields,
        "title",
        String(positionalValues[0] || "").trim() || null,
      );
    }
    if (isCreateIntent) {
      addCustomerRelationResolution(
        text,
        relationResolutions,
        pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createQuotation
          ? String(positionalValues[1] || "").trim() || null
          : null,
      );
    }
    targetKeyword = extractTargetKeyword(
      text,
      ["报价单", "报价", "quotation", "quote"],
      [
        "报价单号",
        "编号",
        "报价标题",
        "报价单标题",
        "标题",
        "客户",
        "产品名称",
        "产品",
        "产品尺寸",
        "产品重量",
        "机台吨位",
        "进胶类型",
        "塑料类型",
        "钢材类型",
        "备注",
        "条款",
      ],
    );
  } else if (
    /(模具|mold)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createMold
  ) {
    entityType = "mold";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createMold
      : AI_BUSINESS_EDIT_ACTION_IDS.updateMold;
    const moldNumber = isCreateIntent
      ? extractInlineValue(text, ["模具编号", "编号", "mold number", "number"])
      : extractChangeValue(text, ["模具编号", "编号", "mold number", "number"]);
    const moldName = isCreateIntent
      ? extractInlineValue(text, [
          "模具名称",
          "名称",
          "名字",
          "mold name",
          "name",
        ])
      : extractChangeValue(text, [
          "模具名称",
          "名称",
          "名字",
          "mold name",
          "name",
        ]);
    const status = !isCreateIntent
      ? extractChangeValue(text, ["模具状态", "状态", "mold status", "status"])
      : null;
    if (moldNumber) fields.mold_number = moldNumber;
    if (moldName) fields.mold_name = moldName;
    if (status) fields.status = status;
    if (pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createMold) {
      assignIfPresent(
        fields,
        "mold_number",
        String(positionalValues[0] || "").trim() || null,
      );
      assignIfPresent(
        fields,
        "mold_name",
        String(positionalValues[1] || "").trim() || null,
      );
    }
    if (isCreateIntent) {
      addCustomerRelationResolution(
        text,
        relationResolutions,
        pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createMold
          ? String(positionalValues[2] || "").trim() || null
          : null,
      );
    }
    targetKeyword = extractTargetKeyword(
      text,
      ["模具", "mold"],
      [
        "模具编号",
        "编号",
        "mold number",
        "number",
        "模具名称",
        "名称",
        "名字",
        "mold name",
        "name",
        "模具状态",
        "状态",
        "mold status",
        "status",
      ],
    );
  } else if (
    /(产品|product)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createProduct
  ) {
    entityType = "product";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createProduct
      : AI_BUSINESS_EDIT_ACTION_IDS.updateProduct;
    const productNumber = isCreateIntent
      ? extractInlineValue(text, [
          "产品编号",
          "编号",
          "product number",
          "number",
        ])
      : extractChangeValue(text, [
          "产品编号",
          "编号",
          "product number",
          "number",
        ]);
    const productName = isCreateIntent
      ? extractInlineValue(text, [
          "产品名称",
          "名称",
          "名字",
          "型号",
          "product name",
          "name",
          "model",
        ])
      : extractChangeValue(text, [
          "产品名称",
          "名称",
          "名字",
          "型号",
          "product name",
          "name",
          "model",
        ]);
    const status = !isCreateIntent
      ? extractChangeValue(text, [
          "产品状态",
          "状态",
          "product status",
          "status",
        ])
      : null;
    if (productNumber) fields.product_number = productNumber;
    if (productName) fields.product_name = productName;
    if (status) fields.status = status;
    if (pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createProduct) {
      assignIfPresent(
        fields,
        "product_number",
        String(positionalValues[0] || "").trim() || null,
      );
      assignIfPresent(
        fields,
        "product_name",
        String(positionalValues[1] || "").trim() || null,
      );
      assignIfPresent(
        fields,
        "product_type",
        String(positionalValues[2] || "").trim() || null,
      );
    }
    if (isCreateIntent) {
      assignIfPresent(
        fields,
        "product_type",
        extractInlineValue(text, ["产品类型", "类型", "product type", "type"]),
      );
      addCustomerRelationResolution(
        text,
        relationResolutions,
        pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createProduct
          ? String(positionalValues[3] || "").trim() || null
          : null,
      );
    }
    targetKeyword = extractTargetKeyword(
      text,
      ["产品", "product"],
      [
        "产品编号",
        "编号",
        "product number",
        "number",
        "产品名称",
        "名称",
        "名字",
        "型号",
        "product name",
        "name",
        "model",
        "产品状态",
        "状态",
        "product status",
        "status",
      ],
    );
  } else if (
    /(客户|customer)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createCustomer
  ) {
    entityType = "customer";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createCustomer
      : AI_BUSINESS_EDIT_ACTION_IDS.updateCustomer;
    const name = isCreateIntent
      ? extractInlineValue(text, [
          "客户名称",
          "客户",
          "名称",
          "名字",
          "customer name",
          "name",
        ]) ||
        (pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createCustomer
          ? String(positionalValues[0] || "").trim()
          : null) ||
        text
          .match(
            /(?:新建|新增|创建)\s*(?:一个|一位|1个)?客户\s*([^，,。；;\\n]+)/,
          )?.[1]
          ?.trim()
      : extractChangeValue(text, [
          "客户名称",
          "客户",
          "名称",
          "名字",
          "customer name",
          "name",
        ]);
    assignIfPresent(fields, "name", name || null);
    assignIfPresent(
      fields,
      "contact_name",
      extractChangeValue(text, ["联系人", "contact", "contact name"]),
    );
    assignIfPresent(
      fields,
      "phone",
      extractChangeValue(text, ["电话", "手机号", "phone", "mobile"]),
    );
    assignIfPresent(
      fields,
      "email",
      extractChangeValue(text, ["邮箱", "邮件", "email", "mail"]),
    );
    assignIfPresent(
      fields,
      "address",
      extractChangeValue(text, ["地址", "address"]),
    );
    targetKeyword = extractTargetKeyword(
      text,
      ["客户", "customer"],
      [
        "客户名称",
        "客户",
        "名称",
        "名字",
        "customer name",
        "name",
        "联系人",
        "contact",
        "contact name",
        "电话",
        "手机号",
        "phone",
        "mobile",
        "邮箱",
        "邮件",
        "email",
        "mail",
        "地址",
        "address",
      ],
    );
  } else if (
    /(供应商|supplier)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createSupplier
  ) {
    entityType = "supplier";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createSupplier
      : AI_BUSINESS_EDIT_ACTION_IDS.updateSupplier;
    const name = isCreateIntent
      ? extractInlineValue(text, [
          "供应商名称",
          "供应商",
          "名称",
          "名字",
          "supplier name",
          "name",
        ]) ||
        (pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createSupplier
          ? String(positionalValues[0] || "").trim()
          : null) ||
        text
          .match(
            /(?:新建|新增|创建)\s*(?:一个|一家|1个)?供应商\s*([^，,。；;\\n]+)/,
          )?.[1]
          ?.trim()
      : extractChangeValue(text, [
          "供应商名称",
          "供应商",
          "名称",
          "名字",
          "supplier name",
          "name",
        ]);
    assignIfPresent(fields, "name", name || null);
    assignIfPresent(
      fields,
      "contact_name",
      extractChangeValue(text, ["联系人", "contact", "contact name"]),
    );
    assignIfPresent(
      fields,
      "phone",
      extractChangeValue(text, ["电话", "手机号", "phone", "mobile"]),
    );
    assignIfPresent(
      fields,
      "email",
      extractChangeValue(text, ["邮箱", "邮件", "email", "mail"]),
    );
    assignIfPresent(
      fields,
      "address",
      extractChangeValue(text, ["地址", "address"]),
    );
    targetKeyword = extractTargetKeyword(
      text,
      ["供应商", "supplier"],
      [
        "供应商名称",
        "供应商",
        "名称",
        "名字",
        "supplier name",
        "name",
        "联系人",
        "contact",
        "contact name",
        "电话",
        "手机号",
        "phone",
        "mobile",
        "邮箱",
        "邮件",
        "email",
        "mail",
        "地址",
        "address",
      ],
    );
  } else if (
    /(项目|project)/i.test(text) ||
    pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createProject
  ) {
    entityType = "project";
    actionId = isCreateIntent
      ? AI_BUSINESS_EDIT_ACTION_IDS.createProject
      : AI_BUSINESS_EDIT_ACTION_IDS.updateProject;
    assignIfPresent(
      fields,
      "project_number",
      isCreateIntent
        ? extractInlineValue(text, [
            "项目编号",
            "编号",
            "project number",
            "number",
          ])
        : extractChangeValue(text, [
            "项目编号",
            "编号",
            "project number",
            "number",
          ]),
    );
    assignIfPresent(
      fields,
      "name",
      isCreateIntent
        ? extractInlineValue(text, [
            "项目名称",
            "名称",
            "名字",
            "project name",
            "name",
          ])
        : extractChangeValue(text, [
            "项目名称",
            "名称",
            "名字",
            "project name",
            "name",
          ]),
    );
    assignIfPresent(
      fields,
      "project_type",
      isCreateIntent
        ? extractInlineValue(text, ["项目类型", "类型", "project type", "type"])
        : extractChangeValue(text, [
            "项目类型",
            "类型",
            "project type",
            "type",
          ]),
    );
    assignIfPresent(
      fields,
      "status",
      extractChangeValue(text, [
        "项目状态",
        "状态",
        "project status",
        "status",
      ]),
    );
    if (pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createProject) {
      assignIfPresent(
        fields,
        "project_number",
        String(positionalValues[0] || "").trim() || null,
      );
      assignIfPresent(
        fields,
        "name",
        String(positionalValues[1] || "").trim() || null,
      );
      assignIfPresent(
        fields,
        "project_type",
        String(positionalValues[2] || "").trim() || null,
      );
    }
    if (isCreateIntent) {
      addCustomerRelationResolution(
        text,
        relationResolutions,
        pendingCreateActionId === AI_BUSINESS_EDIT_ACTION_IDS.createProject
          ? String(positionalValues[3] || "").trim() || null
          : null,
      );
    }
    targetKeyword = extractTargetKeyword(
      text,
      ["项目", "project"],
      [
        "项目编号",
        "编号",
        "project number",
        "number",
        "项目名称",
        "名称",
        "名字",
        "project name",
        "name",
        "项目类型",
        "类型",
        "project type",
        "type",
        "项目状态",
        "状态",
        "project status",
        "status",
      ],
    );
  }

  if (!actionId) return null;
  if (isUpdateIntent && !Object.keys(fields).length) return null;
  const entityId = !isCreateIntent
    ? extractInlineValue(text, ["实体ID", "记录ID", "ID", "id"])
    : null;
  const metadata = asRecord(request.metadata);
  const runKey =
    typeof metadata.runId === "string" && metadata.runId.trim()
      ? metadata.runId.trim()
      : request.streamId;
  return {
    toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
    input: {
      actionId,
      ...(entityId ? { entityId } : {}),
      fields,
      userGoal: text,
      idempotencyKey: `deterministic:${actionId}:${hashText(`${runKey}:${text}`)}`,
      metadata: {
        deterministicDraftFallback: true,
        ...(relationResolutions.length
          ? { resolveBusinessRelations: relationResolutions }
          : {}),
      },
    },
    metadata: {
      reason: "模型服务不可用时，按已批准计划先生成业务编辑草稿。",
      impactSummary:
        "只创建可预览、可修改、需确认的业务编辑草稿，不写正式业务表。",
      ...(!isCreateIntent && !entityId && entityType && targetKeyword
        ? {
            resolveBusinessEntity: {
              entityType,
              keyword: targetKeyword,
              limit: 5,
            },
          }
        : {}),
    },
  };
};

const inferDeterministicBusinessMutationToolCall = (
  request: AiExecutionRequest,
  availableTools: AiToolDefinition[],
): AiToolCallRequest | null => {
  const text = latestUserText(request);
  if (
    !availableTools.some((tool) => tool.id === AI_TOOL_IDS.deleteQuotations)
  ) {
    return null;
  }
  if (!/(删除|移除|delete|remove)/i.test(text)) return null;
  if (!/(报价|报价单|quotation|quote)/i.test(text)) return null;
  if (
    !/(没有客户名|无客户名|客户名为空|没有客户|无客户|客户为空)/i.test(text)
  ) {
    return null;
  }
  const metadata = asRecord(request.metadata);
  const runKey =
    typeof metadata.runId === "string" && metadata.runId.trim()
      ? metadata.runId.trim()
      : request.streamId;
  return {
    toolId: AI_TOOL_IDS.deleteQuotations,
    input: {
      criteria: "missing_customer_name",
      limit: 50,
      reason: text,
    },
    metadata: {
      reason: "删除客户名无法解析的报价单。",
      impactSummary:
        "将删除匹配条件的报价单；已关联模具、项目或产品的报价单仍会被系统跳过。",
      idempotencyKey: `deterministic:${AI_TOOL_IDS.deleteQuotations}:${hashText(`${runKey}:${text}`)}`,
    },
  };
};

const summarizeBusinessDraftResult = (
  output: Record<string, unknown>,
): string => {
  const actionId = String(output.action_id || output.actionId || "业务编辑");
  const validation = asRecord(output.validation_result);
  const issues = Array.isArray(validation.issues)
    ? validation.issues
        .map((item) => asRecord(item).message)
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
        )
    : [];
  const draftId = String(output.id || "");
  if (issues.length) {
    return [
      `已生成 ${actionId} 草稿${draftId ? `（${draftId}）` : ""}，但还不能正式应用。`,
      `需要补充或修正：${issues.join("；")}`,
      "可以在当前对话的草稿卡片里直接修改字段并重新预览。",
    ].join("\n");
  }
  return [
    `已生成 ${actionId} 草稿${draftId ? `（${draftId}）` : ""}。`,
    "请在当前对话的草稿卡片里查看差异；需要调整时直接编辑字段，确认后可在这里正式应用。",
  ].join("\n");
};

const summarizeBusinessMutationResult = (
  toolId: string,
  output: Record<string, unknown>,
): string => {
  if (toolId === AI_TOOL_IDS.deleteQuotations) {
    const matchedCount = Number(output.matchedCount || 0);
    const deletedCount = Number(output.deletedCount || 0);
    const skippedCount = Number(output.skippedCount || 0);
    const deleted = Array.isArray(output.deleted)
      ? output.deleted.map(asRecord)
      : [];
    const deletedNumbers = deleted
      .map((item) => String(item.quotationNumber || item.id || "").trim())
      .filter(Boolean)
      .slice(0, 8);
    if (!matchedCount) {
      return "没有找到客户名为空或无法解析客户名的报价单，未执行删除。";
    }
    return [
      `已删除 ${deletedCount} 个没有客户名的报价单。`,
      deletedNumbers.length
        ? `删除记录：${deletedNumbers.join("、")}${deleted.length > deletedNumbers.length ? "..." : ""}`
        : null,
      skippedCount
        ? `另有 ${skippedCount} 个匹配报价单因存在关联记录被跳过。`
        : null,
      output.truncated
        ? "匹配数量超过单次处理上限，本次只处理了前 50 个。"
        : null,
    ]
      .filter(Boolean)
      .join("\n");
  }
  return "业务操作已执行完成。";
};

const resolveAllowedTools = (
  agentToolIds: string[],
  metadata: Record<string, unknown>,
): AiToolDefinition[] => {
  const requestedToolIds = asStringList(metadata.allowedToolIds);
  const allowedIds = new Set(
    requestedToolIds.length ? requestedToolIds : agentToolIds,
  );
  return AI_TOOL_DEFINITIONS.filter(
    (tool) =>
      allowedIds.has(tool.id) &&
      (tool.executionScope === "cloud" ||
        tool.executionScope === "local-or-cloud") &&
      tool.riskLevel !== "local-file" &&
      tool.riskLevel !== "shell",
  );
};

const buildToolPolicy = (
  tools: AiToolDefinition[],
  permissionMode: unknown,
): string[] =>
  tools.map((tool) =>
    [
      `${tool.id}: ${tool.description}`,
      `risk=${tool.riskLevel || "read-public"}`,
      `requiresConfirmation=${requiresAiToolApprovalForMode(tool, permissionMode)}`,
      `permissions=${tool.permissions.join(",") || "none"}`,
      `inputSchema=${JSON.stringify(tool.inputSchema)}`,
    ].join("; "),
  );

const normalizeBaseUrl = (url: string): string => url.replace(/\/+$/, "");

const registerActiveAgentRun = (
  request: AiExecutionRequest,
  runId: string,
  sendEvent: SendStreamEvent,
) => {
  const localServerBaseUrl = request.runtimeContext?.localServerBaseUrl;
  const localAuthToken = request.runtimeContext?.localAuthToken;
  const metadata = asRecord(request.metadata);
  if (!localServerBaseUrl || !localAuthToken || !runId) return;
  interruptedStreamIds.delete(request.streamId);
  pausedStreamIds.delete(request.streamId);
  activeAgentRuns.set(request.streamId, {
    streamId: request.streamId,
    runId,
    usageRecordId:
      typeof metadata.usageRecordId === "string"
        ? metadata.usageRecordId
        : undefined,
    capability: request.capability,
    localServerBaseUrl,
    localAuthToken,
    startedAt: Date.now(),
    sendEvent,
  });
};

const releaseActiveAgentRun = (
  streamId: string,
  options: { keepInterrupted?: boolean } = {},
) => {
  activeAgentRuns.delete(streamId);
  if (!options.keepInterrupted) {
    interruptedStreamIds.delete(streamId);
  }
  pausedStreamIds.delete(streamId);
};

const patchInterruptedAgentRun = async (
  record: ActiveAgentRunRecord,
  reason: string,
) => {
  const existingResponse = await fetch(
    `${normalizeBaseUrl(record.localServerBaseUrl)}/api/v1/ai/agent-runs/${encodeURIComponent(record.runId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${record.localAuthToken}`,
        "Access-Key": "xxx",
      },
    },
  ).catch(() => null);
  const existingBody =
    existingResponse?.ok === true
      ? await existingResponse.json().catch(() => null)
      : null;
  const existingMetadata = asRecord(existingBody?.metadata);
  const response = await fetch(
    `${normalizeBaseUrl(record.localServerBaseUrl)}/api/v1/ai/agent-runs/${encodeURIComponent(record.runId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${record.localAuthToken}`,
        "Access-Key": "xxx",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: "interrupted",
        error: reason,
        completed_at: null,
        metadata: {
          ...existingMetadata,
          interruptedBy: "electron-main",
          interruptedAt: new Date().toISOString(),
          previousStreamId: record.streamId,
          capability: record.capability,
          runtimeMs: Date.now() - record.startedAt,
          requiresUserResume: true,
        },
      }),
    },
  );
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(text || `interrupt patch failed: ${response.status}`);
  }

  if (record.usageRecordId) {
    await fetch(
      `${normalizeBaseUrl(record.localServerBaseUrl)}/api/v1/ai/usage-records/${encodeURIComponent(record.usageRecordId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${record.localAuthToken}`,
          "Access-Key": "xxx",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "failed",
          error: reason,
        }),
      },
    ).catch(() => undefined);
  }
};

const riskRank = (risk?: string | null) => {
  const index = RISK_ORDER.indexOf((risk || "read-public") as AiToolRiskLevel);
  return index >= 0 ? index : 0;
};

const highestRiskLevel = (tools: AiToolDefinition[]): AiToolRiskLevel => {
  const highest =
    tools.reduce(
      (current, tool) =>
        riskRank(tool.riskLevel) > riskRank(current)
          ? tool.riskLevel || current
          : current,
      "read-public",
    ) || "read-public";
  return highest as AiToolRiskLevel;
};

const resolveRequestObjective = (request: AiExecutionRequest) => {
  const lastUserMessage = [...request.messages]
    .reverse()
    .find((message) => message.role === "user")?.content;
  const objective = String(request.prompt || lastUserMessage || "").trim();
  return objective.length > 240 ? `${objective.slice(0, 240)}...` : objective;
};

const isBusinessMutationIntent = (objective: string) => {
  if (
    /(新建|新增|创建|编辑|修改|更新|改成|改为|调整|设置|删除|移除|作废|停用|启用|create|add|change|update|edit|delete|remove)/i.test(
      objective,
    )
  ) {
    return true;
  }
  return (
    /(生成|草稿|generate|draft)/i.test(objective) &&
    /(报价|报价单|模具|客户|供应商|项目|产品|任务|提醒|钢材|塑料|职务|职位|quotation|quote|mold|customer|supplier|project|product|task)/i.test(
      objective,
    )
  );
};

const buildAgentPlan = ({
  request,
  tools,
  budget,
  metadata,
}: {
  request: AiExecutionRequest;
  tools: AiToolDefinition[];
  budget: Record<string, unknown>;
  metadata: Record<string, unknown>;
}): AiAgentPlan => {
  const objective = resolveRequestObjective(request) || request.capability;
  const readOnlyTools = tools.filter(
    (tool) =>
      tool.riskLevel === "read-public" || tool.riskLevel === "read-sensitive",
  );
  const shouldIncludeMutationTools =
    metadata.requirePlanConfirmation === true ||
    isBusinessMutationIntent(objective);
  const permissionMode = normalizeAiAgentPermissionMode(
    metadata.agentPermissionMode,
  );
  const plannedTools = shouldIncludeMutationTools
    ? tools
    : readOnlyTools.length
      ? readOnlyTools
      : tools.filter((tool) => tool.riskLevel === "read-public");
  const readTools = plannedTools.filter(
    (tool) =>
      tool.riskLevel === "read-public" || tool.riskLevel === "read-sensitive",
  );
  const draftTools = plannedTools.filter(
    (tool) =>
      tool.riskLevel === "write-draft" ||
      tool.riskLevel === "business-mutation",
  );
  const items: AiAgentPlanItem[] = [
    {
      id: "understand",
      title: "梳理目标和约束",
      objective,
      tools: [],
      risk_level: "read-public",
      estimated_cost: "1 model call",
      requires_confirmation: false,
      status: "pending",
    },
  ];

  if (readTools.length) {
    items.push({
      id: "collect-context",
      title: "按权限读取必要业务摘要",
      objective: "只读取回答任务所需的裁剪字段，不跨用户或工作台。",
      tools: readTools.map((tool) => tool.id),
      risk_level: highestRiskLevel(readTools),
      estimated_cost: `${Math.min(readTools.length, Number(budget.maxToolCalls || 3))} tool call(s)`,
      requires_confirmation: readTools.some((tool) =>
        requiresAiToolApprovalForMode(tool, permissionMode),
      ),
      status: "pending",
    });
  }

  if (draftTools.length) {
    items.push({
      id: "prepare-drafts",
      title: "生成业务草稿",
      objective: "仅生成草稿或变更摘要，不直接写入正式业务数据。",
      tools: draftTools.map((tool) => tool.id),
      risk_level: highestRiskLevel(draftTools),
      estimated_cost: `${Math.min(draftTools.length, Number(budget.maxToolCalls || 3))} tool call(s)`,
      requires_confirmation: draftTools.some((tool) =>
        requiresAiToolApprovalForMode(tool, permissionMode),
      ),
      status: "pending",
    });
  }

  items.push({
    id: "deliver-result",
    title: "汇总结果并说明限制",
    objective: "输出最终答复、草稿或无法继续的原因。",
    tools: [],
    risk_level: "read-public",
    estimated_cost: "1 model call",
    requires_confirmation: false,
    status: "pending",
  });

  const riskLevel = highestRiskLevel(
    plannedTools.length
      ? plannedTools
      : [{ riskLevel: "read-public" } as unknown as AiToolDefinition],
  );
  const requiresConfirmation =
    metadata.planApproved !== true &&
    items.some((item) => item.requires_confirmation);

  return {
    version: AGENT_PLAN_VERSION,
    status: metadata.planApproved === true ? "approved" : "proposed",
    objective,
    risk_level: riskLevel,
    requires_confirmation: requiresConfirmation,
    items,
    budget,
    created_at: new Date().toISOString(),
    metadata: {
      backgroundRun: Boolean(metadata.backgroundRun),
      workflowId:
        typeof metadata.workflowId === "string" ? metadata.workflowId : null,
      plannedToolIds: plannedTools.map((tool) => tool.id),
    },
  };
};

const callCloudTool = async (
  request: AiToolCallRequest,
  executionRequest: AiExecutionRequest,
): Promise<AiToolCallResult & { toolCallId?: string }> => {
  const baseUrl = executionRequest.runtimeContext?.localServerBaseUrl;
  const token = executionRequest.runtimeContext?.localAuthToken;
  if (!baseUrl || !token) {
    throw new Error("AI 业务工具需要本地服务地址和登录令牌");
  }

  const response = await fetch(
    `${normalizeBaseUrl(baseUrl)}/api/v1/ai/tools/call`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Access-Key": "xxx",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    },
  );
  const text = await response.text();
  const body = safeJsonParse(text) || { message: text };
  if (!response.ok) {
    throw new Error(
      String(
        body.message || body.error || `AI tool call failed: ${response.status}`,
      ),
    );
  }
  return body as unknown as AiToolCallResult & { toolCallId?: string };
};

const buildRuntimeRequest = (request: AiExecutionRequest) => {
  const agent = resolveAgent(request.agentId);
  const metadata = asRecord(request.metadata);
  const availableTools = resolveAllowedTools(agent.allowedToolIds, metadata);
  const budget = buildAdaptiveAgentBudget(request, metadata);
  const explicitToolPolicy = asStringList(metadata.toolPolicy);
  const prompt = assembleAgentPrompt({
    agent,
    capability: request.capability,
    messages: request.messages,
    workspaceContext: asRecord(metadata.workspaceContext),
    conversationSummary:
      typeof metadata.conversationSummary === "string"
        ? metadata.conversationSummary
        : null,
    planSummary:
      typeof metadata.planSummary === "string" ? metadata.planSummary : null,
    memoryEntries: asStringList(metadata.memoryEntries),
    toolPolicy: explicitToolPolicy.length
      ? explicitToolPolicy
      : buildToolPolicy(availableTools, metadata.agentPermissionMode),
    budget,
    extraInstructions: asStringList(metadata.extraInstructions),
  });
  const plan = buildAgentPlan({
    request,
    tools: availableTools,
    budget,
    metadata,
  });

  return {
    agent,
    availableTools,
    plan,
    prompt,
    request: {
      ...request,
      messages:
        request.capability === "image" ? request.messages : prompt.messages,
      metadata: {
        ...metadata,
        promptVersion: prompt.version,
        promptHash: prompt.hash,
        agentLoop: {
          mode: metadata.backgroundRun ? "background" : "interactive",
          maxSteps: budget.maxSteps,
          maxToolCalls: budget.maxToolCalls,
          maxModelCalls: budget.maxModelCalls,
          maxRuntimeSeconds: budget.maxRuntimeSeconds,
          maxStepSeconds: budget.maxStepSeconds,
          maxInputTokens: budget.maxInputTokens,
          maxOutputTokens: budget.maxOutputTokens,
          maxCostMicros: budget.maxCostMicros,
        },
      },
    },
  };
};

export const localAgentRuntime = {
  execute(request: AiExecutionRequest, sendEvent: SendStreamEvent) {
    const runtime = buildRuntimeRequest(request);
    const requestMetadata = asRecord(runtime.request.metadata);
    const runId =
      typeof requestMetadata.runId === "string"
        ? requestMetadata.runId
        : runtime.request.streamId;
    const stepId = `${runId}:step:0`;
    registerActiveAgentRun(runtime.request, runId, sendEvent);

    if (request.capability !== "image") {
      const controller = streamControllerRegistry.create(request.streamId);
      void (async () => {
        let runtimeAbortReason: string | null = null;
        try {
          const loopConfig = asRecord(requestMetadata.agentLoop);
          const limit = (value: unknown, fallback: number) => {
            const numberValue = Number(value);
            return Number.isFinite(numberValue) && numberValue > 0
              ? numberValue
              : fallback;
          };
          const optionalLimit = (value: unknown) => {
            const numberValue = Number(value);
            return Number.isFinite(numberValue) && numberValue > 0
              ? numberValue
              : null;
          };
          const maxSteps = limit(loopConfig.maxSteps, 5);
          const maxToolCalls = limit(loopConfig.maxToolCalls, 3);
          const maxModelCalls = limit(loopConfig.maxModelCalls, 5);
          const maxRuntimeSeconds = limit(loopConfig.maxRuntimeSeconds, 180);
          const maxStepSeconds = limit(loopConfig.maxStepSeconds, 60);
          const maxInputTokens = optionalLimit(loopConfig.maxInputTokens);
          const maxOutputTokens = optionalLimit(loopConfig.maxOutputTokens);
          const maxCostMicros = optionalLimit(loopConfig.maxCostMicros);
          const startedAt = Date.now();
          let modelCalls = 0;
          let toolCalls = 0;
          let stepIndex = 0;
          let estimatedOutputTokens = 0;
          let estimatedCostMicros = 0;
          let loopMessages = [...runtime.prompt.messages];
          const assertRuntimeBudget = (
            messages: Array<{ content?: string }> = loopMessages,
          ) => {
            if (Date.now() - startedAt > maxRuntimeSeconds * 1000) {
              throw new Error("Agent Run 已超过最大运行时间");
            }
            const estimatedInputTokens = estimateMessagesTokens(messages);
            if (maxInputTokens && estimatedInputTokens > maxInputTokens) {
              throw new Error("Agent Run 已超过最大输入 token 预算");
            }
            if (maxOutputTokens && estimatedOutputTokens > maxOutputTokens) {
              throw new Error("Agent Run 已超过最大输出 token 预算");
            }
            if (maxCostMicros && estimatedCostMicros > maxCostMicros) {
              throw new Error("Agent Run 已超过最大费用预算");
            }
          };
          const addOutputBudgetUsage = (text: string) => {
            const tokens = estimateTextTokens(text);
            estimatedOutputTokens += tokens;
            estimatedCostMicros += tokens;
            assertRuntimeBudget();
          };
          const runWithStepTimeout = async <T>(
            label: string,
            action: () => Promise<T>,
          ): Promise<T> => {
            let timedOut = false;
            let timer: ReturnType<typeof setTimeout> | null = null;
            try {
              return await Promise.race([
                action(),
                new Promise<T>((_resolve, reject) => {
                  timer = setTimeout(() => {
                    timedOut = true;
                    runtimeAbortReason = `${label} 已超过单步超时`;
                    controller.abort();
                    reject(
                      new Error(runtimeAbortReason || "Agent Run 单步超时"),
                    );
                  }, maxStepSeconds * 1000);
                }),
              ]);
            } catch (error) {
              if (timedOut) {
                throw new Error(runtimeAbortReason || "Agent Run 单步超时");
              }
              throw error;
            } finally {
              if (timer) clearTimeout(timer);
            }
          };

          sendEvent(request.streamId, { type: "started" });
          sendEvent(request.streamId, {
            type: "run_started",
            runId,
            status: "running",
            metadata: {
              agentId: runtime.agent.id,
              capability: request.capability,
              promptVersion: runtime.prompt.version,
              promptHash: runtime.prompt.hash,
              availableToolIds: runtime.availableTools.map((tool) => tool.id),
              planVersion: runtime.plan.version,
            },
          });

          const planStepId = `${runId}:step:plan`;
          sendEvent(request.streamId, {
            type: "step_started",
            runId,
            stepId: planStepId,
            stepIndex: 0,
            stepType: "plan",
            status: "running",
            summary: runtime.plan.objective,
            metadata: {
              planVersion: runtime.plan.version,
              riskLevel: runtime.plan.risk_level,
            },
          });
          sendEvent(request.streamId, {
            type: "plan_proposed",
            runId,
            stepId: planStepId,
            stepIndex: 0,
            stepType: "plan",
            status: runtime.plan.requires_confirmation
              ? "waiting_confirmation"
              : "completed",
            summary: runtime.plan.objective,
            riskLevel: runtime.plan.risk_level,
            result: runtime.plan,
            metadata: {
              planVersion: runtime.plan.version,
              requiresConfirmation: runtime.plan.requires_confirmation,
            },
          });
          if (runtime.plan.requires_confirmation) {
            sendEvent(request.streamId, {
              type: "plan_waiting_confirmation",
              runId,
              stepId: planStepId,
              stepIndex: 0,
              stepType: "plan",
              status: "waiting_confirmation",
              summary: runtime.plan.objective,
              riskLevel: runtime.plan.risk_level,
              result: runtime.plan,
              metadata: {
                planVersion: runtime.plan.version,
                approvalKind: "plan",
                plannedToolIds: runtime.plan.items.flatMap(
                  (item) => item.tools,
                ),
                allowedApprovalScopes:
                  typeof requestMetadata.workflowId === "string"
                    ? ["once", "run", "workflow"]
                    : ["once", "run"],
              },
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: planStepId,
              stepIndex: 0,
              stepType: "plan",
              status: "waiting_confirmation",
              summary: runtime.plan.objective,
              result: runtime.plan,
            });
            sendEvent(request.streamId, {
              type: "text_delta",
              delta: "已生成高风险操作计划，请在弹窗中确认后继续执行。",
            });
            sendEvent(request.streamId, { type: "done" });
            return;
          }
          sendEvent(request.streamId, {
            type: "step_completed",
            runId,
            stepId: planStepId,
            stepIndex: 0,
            stepType: "plan",
            status: "completed",
            summary: runtime.plan.objective,
            result: runtime.plan,
          });

          const redisplayDraftId = inferDraftRedisplayId(runtime.request);
          if (
            redisplayDraftId &&
            runtime.availableTools.some(
              (tool) => tool.id === AI_TOOL_IDS.previewBusinessEditDraft,
            )
          ) {
            if (toolCalls >= maxToolCalls) {
              throw new Error("Agent Run 已超过最大工具调用次数");
            }
            const redisplayStepId = `${runId}:step:redisplay-draft`;
            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: redisplayStepId,
              stepIndex: 1,
              stepType: "tool",
              status: "running",
              toolId: AI_TOOL_IDS.previewBusinessEditDraft,
              riskLevel: "write-draft",
              summary: "重新预览并显示上一条业务编辑草稿",
            });
            sendEvent(request.streamId, {
              type: "tool_call_requested",
              runId,
              stepId: redisplayStepId,
              stepIndex: 1,
              toolId: AI_TOOL_IDS.previewBusinessEditDraft,
              riskLevel: "write-draft",
              metadata: {
                input: { draftId: redisplayDraftId },
                deterministicDraftRedisplay: true,
                requiresConfirmation: false,
              },
            });
            toolCalls += 1;
            const toolResult = await runWithStepTimeout(
              "业务草稿重新预览步骤",
              async () =>
                await callCloudTool(
                  {
                    toolId: AI_TOOL_IDS.previewBusinessEditDraft,
                    input: { draftId: redisplayDraftId },
                    executionMode:
                      runtime.request.mode === "auto"
                        ? undefined
                        : runtime.request.mode,
                    metadata: {
                      runId,
                      stepId: redisplayStepId,
                      workflowId:
                        typeof requestMetadata.workflowId === "string"
                          ? requestMetadata.workflowId
                          : undefined,
                      conversationId: request.conversationId || null,
                      agentPermissionMode: requestMetadata.agentPermissionMode,
                      deterministicDraftRedisplay: true,
                    },
                  },
                  runtime.request,
                ),
            );
            if (!toolResult.success) {
              throw new Error(toolResult.error || "业务编辑草稿重新预览失败");
            }
            const output = asRecord(toolResult.output);
            sendEvent(request.streamId, {
              type: "business_edit_preview_ready",
              runId,
              stepId: redisplayStepId,
              stepIndex: 1,
              status: String(output.status || "draft"),
              toolCallId: toolResult.toolCallId,
              toolId: AI_TOOL_IDS.previewBusinessEditDraft,
              result: toolResult.output,
              metadata: {
                draftId: output.id || redisplayDraftId,
                validationResult: output.validation_result,
                deterministicDraftRedisplay: true,
              },
            });
            sendEvent(request.streamId, {
              type: "tool_call_result",
              runId,
              stepId: redisplayStepId,
              stepIndex: 1,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: AI_TOOL_IDS.previewBusinessEditDraft,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: redisplayStepId,
              stepIndex: 1,
              status: "completed",
            });
            sendEvent(request.streamId, {
              type: "text_delta",
              delta:
                "已重新显示上一条业务编辑草稿卡片，请在卡片中编辑、预览或应用。",
            });
            sendEvent(request.streamId, {
              type: "run_completed",
              runId,
              status: "completed",
            });
            sendEvent(request.streamId, { type: "done" });
            return;
          }

          const deterministicMutationToolCall =
            inferDeterministicBusinessMutationToolCall(
              runtime.request,
              runtime.availableTools,
            );
          if (deterministicMutationToolCall) {
            if (toolCalls >= maxToolCalls) {
              throw new Error("Agent Run 已超过最大工具调用次数");
            }
            const deterministicStepId = `${runId}:step:1`;
            const deterministicTool = runtime.availableTools.find(
              (tool) => tool.id === deterministicMutationToolCall.toolId,
            );
            const approvedToolId =
              typeof requestMetadata.approvedToolId === "string"
                ? requestMetadata.approvedToolId
                : null;
            const approvalId =
              typeof requestMetadata.approvalId === "string" &&
              (!approvedToolId ||
                approvedToolId === deterministicMutationToolCall.toolId)
                ? requestMetadata.approvalId
                : null;
            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              stepType: "tool",
              status: "running",
              toolId: deterministicMutationToolCall.toolId,
              riskLevel: deterministicTool?.riskLevel || "business-mutation",
              summary: deterministicTool?.description || "执行已批准的业务操作",
            });
            sendEvent(request.streamId, {
              type: "tool_call_requested",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              toolId: deterministicMutationToolCall.toolId,
              riskLevel: deterministicTool?.riskLevel || "business-mutation",
              metadata: {
                input: deterministicMutationToolCall.input,
                deterministicMutationFallback: true,
                requiresConfirmation: Boolean(
                  deterministicTool &&
                    requiresAiToolApprovalForMode(
                      deterministicTool,
                      requestMetadata.agentPermissionMode,
                    ),
                ),
              },
            });
            toolCalls += 1;
            const toolResult = await runWithStepTimeout(
              "业务操作步骤",
              async () =>
                await callCloudTool(
                  {
                    ...deterministicMutationToolCall,
                    executionMode:
                      runtime.request.mode === "auto"
                        ? undefined
                        : runtime.request.mode,
                    metadata: {
                      ...asRecord(deterministicMutationToolCall.metadata),
                      runId,
                      stepId: deterministicStepId,
                      approvalId,
                      workflowId:
                        typeof requestMetadata.workflowId === "string"
                          ? requestMetadata.workflowId
                          : undefined,
                      conversationId: request.conversationId || null,
                      agentPermissionMode: requestMetadata.agentPermissionMode,
                    },
                  },
                  runtime.request,
                ),
            );
            if (toolResult.status === "waiting_confirmation") {
              const waitingApprovalIdValue = (
                toolResult as unknown as Record<string, unknown>
              ).approvalId;
              const waitingApprovalId =
                typeof waitingApprovalIdValue === "string"
                  ? waitingApprovalIdValue
                  : undefined;
              sendEvent(request.streamId, {
                type: "tool_call_waiting_confirmation",
                runId,
                stepId: deterministicStepId,
                stepIndex: 1,
                status: "waiting_confirmation",
                toolCallId: toolResult.toolCallId,
                toolId: deterministicMutationToolCall.toolId,
                result: toolResult.output,
                metadata: waitingApprovalId
                  ? { approvalId: waitingApprovalId }
                  : undefined,
              });
              sendEvent(request.streamId, {
                type: "text_delta",
                delta: "已生成高风险操作确认请求，请在弹窗中确认后继续执行。",
              });
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: deterministicStepId,
                stepIndex: 1,
                status: "waiting_confirmation",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }
            if (!toolResult.success) {
              throw new Error(toolResult.error || "业务操作执行失败");
            }
            const output = asRecord(toolResult.output);
            sendEvent(request.streamId, {
              type: "tool_call_result",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: deterministicMutationToolCall.toolId,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              status: "completed",
            });
            sendEvent(request.streamId, {
              type: "text_delta",
              delta: summarizeBusinessMutationResult(
                deterministicMutationToolCall.toolId,
                output,
              ),
            });
            sendEvent(request.streamId, {
              type: "run_completed",
              runId,
              status: "completed",
            });
            sendEvent(request.streamId, { type: "done" });
            return;
          }

          const batchQuotationCreateCount =
            inferDeterministicBatchQuotationCreateCount(runtime.request);
          if (
            batchQuotationCreateCount &&
            runtime.availableTools.some(
              (tool) => tool.id === AI_TOOL_IDS.resolveBusinessEntity,
            ) &&
            runtime.availableTools.some(
              (tool) => tool.id === AI_TOOL_IDS.prepareBusinessEditDraft,
            ) &&
            runtime.availableTools.some(
              (tool) => tool.id === AI_TOOL_IDS.applyBusinessEditDraft,
            )
          ) {
            const requiredToolCalls = batchQuotationCreateCount * 2 + 1;
            if (toolCalls + requiredToolCalls > maxToolCalls) {
              throw new Error("Agent Run 已超过最大工具调用次数");
            }
            const text = latestUserText(runtime.request);
            const customerKeyword =
              extractInlineValue(text, ["客户名称", "客户", "customer"]) ||
              "本厂";
            const resolveStepId = `${runId}:step:batch-quotation:resolve-customer`;
            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: resolveStepId,
              stepIndex: 1,
              stepType: "tool",
              status: "running",
              toolId: AI_TOOL_IDS.resolveBusinessEntity,
              riskLevel: "read-sensitive",
              summary: "解析测试报价默认客户",
            });
            sendEvent(request.streamId, {
              type: "tool_call_requested",
              runId,
              stepId: resolveStepId,
              stepIndex: 1,
              toolId: AI_TOOL_IDS.resolveBusinessEntity,
              riskLevel: "read-sensitive",
              metadata: {
                input: {
                  entityType: "customer",
                  keyword: customerKeyword,
                  limit: 5,
                },
                deterministicBatchQuotationCreate: true,
                requiresConfirmation: false,
              },
            });
            toolCalls += 1;
            const resolveResult = await runWithStepTimeout(
              "测试报价客户解析步骤",
              async () =>
                await callCloudTool(
                  {
                    toolId: AI_TOOL_IDS.resolveBusinessEntity,
                    input: {
                      entityType: "customer",
                      keyword: customerKeyword,
                      limit: 5,
                    },
                    executionMode:
                      runtime.request.mode === "auto"
                        ? undefined
                        : runtime.request.mode,
                    metadata: {
                      runId,
                      stepId: resolveStepId,
                      workflowId:
                        typeof requestMetadata.workflowId === "string"
                          ? requestMetadata.workflowId
                          : undefined,
                      conversationId: request.conversationId || null,
                      agentPermissionMode: requestMetadata.agentPermissionMode,
                      deterministicBatchQuotationCreate: true,
                    },
                  },
                  runtime.request,
                ),
            );
            sendEvent(request.streamId, {
              type: "tool_call_result",
              runId,
              stepId: resolveStepId,
              stepIndex: 1,
              status: resolveResult.success ? "completed" : "failed",
              toolCallId: resolveResult.toolCallId,
              toolId: AI_TOOL_IDS.resolveBusinessEntity,
              result: resolveResult.output,
              metadata: resolveResult.error
                ? { error: resolveResult.error }
                : undefined,
            });
            if (!resolveResult.success) {
              throw new Error(resolveResult.error || "测试报价客户解析失败");
            }
            const resolveOutput = asRecord(resolveResult.output);
            const candidates = Array.isArray(resolveOutput.candidates)
              ? resolveOutput.candidates.map(asRecord)
              : [];
            if (candidates.length !== 1 || !candidates[0]?.id) {
              const message =
                candidates.length > 1
                  ? `找到多个可能的客户，请先明确测试报价要使用哪一个客户：${candidates
                      .map((candidate) =>
                        String(candidate.displayName || candidate.id),
                      )
                      .slice(0, 5)
                      .join("、")}`
                  : `没有找到默认客户（${customerKeyword}），请指定一个客户后再生成测试报价。`;
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: resolveStepId,
                stepIndex: 1,
                status: "completed",
              });
              sendEvent(request.streamId, {
                type: "text_delta",
                delta: message,
              });
              sendEvent(request.streamId, {
                type: "run_completed",
                runId,
                status: "completed",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: resolveStepId,
              stepIndex: 1,
              status: "completed",
            });

            const customerId = String(candidates[0].id);
            const customerName = String(
              candidates[0].displayName ||
                candidates[0].name ||
                customerKeyword,
            );
            const applyTool = runtime.availableTools.find(
              (tool) => tool.id === AI_TOOL_IDS.applyBusinessEditDraft,
            );
            const applyRequiresConfirmation = Boolean(
              applyTool &&
                requiresAiToolApprovalForMode(
                  applyTool,
                  requestMetadata.agentPermissionMode,
                ),
            );
            const createdTitles: string[] = [];
            const appliedDraftIds: string[] = [];
            const approvedToolId =
              typeof requestMetadata.approvedToolId === "string"
                ? requestMetadata.approvedToolId
                : null;
            const applyApprovalId =
              typeof requestMetadata.approvalId === "string" &&
              (!approvedToolId ||
                approvedToolId === AI_TOOL_IDS.applyBusinessEditDraft)
                ? requestMetadata.approvalId
                : null;

            for (let index = 0; index < batchQuotationCreateCount; index += 1) {
              const prepareStepIndex = 2 + index * 2;
              const applyStepIndex = prepareStepIndex + 1;
              if (applyStepIndex >= maxSteps) {
                throw new Error("Agent Run 已超过最大步骤数");
              }
              const fields = {
                ...createTestQuotationFields(index, customerName),
                customer_id: customerId,
              };
              const prepareStepId = `${runId}:step:batch-quotation:${index + 1}:prepare`;
              const prepareInput = {
                actionId: AI_BUSINESS_EDIT_ACTION_IDS.createQuotation,
                fields,
                userGoal: text,
                idempotencyKey: `deterministic:${AI_BUSINESS_EDIT_ACTION_IDS.createQuotation}:batch:${hashText(`${runId}:${text}:${index}`)}`,
                metadata: {
                  deterministicBatchQuotationCreate: true,
                  aiGeneratedTestData: true,
                  resolvedRelations: {
                    customer_id: candidates[0],
                  },
                },
              };
              sendEvent(request.streamId, {
                type: "step_started",
                runId,
                stepId: prepareStepId,
                stepIndex: prepareStepIndex,
                stepType: "tool",
                status: "running",
                toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
                riskLevel: "write-draft",
                summary: `生成第 ${index + 1} 个测试报价草稿`,
              });
              sendEvent(request.streamId, {
                type: "tool_call_requested",
                runId,
                stepId: prepareStepId,
                stepIndex: prepareStepIndex,
                toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
                riskLevel: "write-draft",
                metadata: {
                  input: prepareInput,
                  deterministicBatchQuotationCreate: true,
                  requiresConfirmation: false,
                },
              });
              toolCalls += 1;
              const prepareResult = await runWithStepTimeout(
                "测试报价草稿生成步骤",
                async () =>
                  await callCloudTool(
                    {
                      toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
                      input: prepareInput,
                      executionMode:
                        runtime.request.mode === "auto"
                          ? undefined
                          : runtime.request.mode,
                      metadata: {
                        runId,
                        stepId: prepareStepId,
                        workflowId:
                          typeof requestMetadata.workflowId === "string"
                            ? requestMetadata.workflowId
                            : undefined,
                        conversationId: request.conversationId || null,
                        agentPermissionMode:
                          requestMetadata.agentPermissionMode,
                        deterministicBatchQuotationCreate: true,
                      },
                    },
                    runtime.request,
                  ),
              );
              if (!prepareResult.success) {
                throw new Error(prepareResult.error || "测试报价草稿生成失败");
              }
              const prepareOutput = asRecord(prepareResult.output);
              const draftId = String(prepareOutput.id || "");
              if (!draftId) throw new Error("测试报价草稿缺少 draftId");
              createdTitles.push(String(asRecord(fields).title || ""));
              sendEvent(request.streamId, {
                type: "business_edit_draft_created",
                runId,
                stepId: prepareStepId,
                stepIndex: prepareStepIndex,
                status: String(prepareOutput.status || "draft"),
                toolCallId: prepareResult.toolCallId,
                toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
                result: prepareResult.output,
                metadata: {
                  draftId,
                  actionId: prepareOutput.action_id || prepareOutput.actionId,
                  entityType:
                    prepareOutput.entity_type || prepareOutput.entityType,
                  deterministicBatchQuotationCreate: true,
                },
              });
              sendEvent(request.streamId, {
                type: "business_edit_preview_ready",
                runId,
                stepId: prepareStepId,
                stepIndex: prepareStepIndex,
                status: String(prepareOutput.status || "draft"),
                toolCallId: prepareResult.toolCallId,
                toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
                result: prepareResult.output,
                metadata: {
                  draftId,
                  validationResult: prepareOutput.validation_result,
                  deterministicBatchQuotationCreate: true,
                },
              });
              sendEvent(request.streamId, {
                type: "tool_call_result",
                runId,
                stepId: prepareStepId,
                stepIndex: prepareStepIndex,
                status: "completed",
                toolCallId: prepareResult.toolCallId,
                toolId: AI_TOOL_IDS.prepareBusinessEditDraft,
                result: prepareResult.output,
              });
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: prepareStepId,
                stepIndex: prepareStepIndex,
                status: "completed",
              });

              const applyStepId = `${runId}:step:batch-quotation:${index + 1}:apply`;
              const applyInput = {
                draftId,
                idempotencyKey: `deterministic:${AI_TOOL_IDS.applyBusinessEditDraft}:batch:${hashText(`${runId}:${draftId}`)}`,
              };
              sendEvent(request.streamId, {
                type: "step_started",
                runId,
                stepId: applyStepId,
                stepIndex: applyStepIndex,
                stepType: "tool",
                status: "running",
                toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                riskLevel: applyTool?.riskLevel || "business-mutation",
                summary: `应用第 ${index + 1} 个测试报价草稿`,
              });
              sendEvent(request.streamId, {
                type: "tool_call_requested",
                runId,
                stepId: applyStepId,
                stepIndex: applyStepIndex,
                toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                riskLevel: applyTool?.riskLevel || "business-mutation",
                metadata: {
                  input: applyInput,
                  deterministicBatchQuotationCreate: true,
                  requiresConfirmation: applyRequiresConfirmation,
                },
              });
              sendEvent(request.streamId, {
                type: "business_edit_apply_started",
                runId,
                stepId: applyStepId,
                stepIndex: applyStepIndex,
                toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                metadata: { draftId },
              });
              toolCalls += 1;
              const applyResult = await runWithStepTimeout(
                "测试报价正式应用步骤",
                async () =>
                  await callCloudTool(
                    {
                      toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                      input: applyInput,
                      executionMode:
                        runtime.request.mode === "auto"
                          ? undefined
                          : runtime.request.mode,
                      metadata: {
                        runId,
                        stepId: applyStepId,
                        approvalId: applyApprovalId,
                        workflowId:
                          typeof requestMetadata.workflowId === "string"
                            ? requestMetadata.workflowId
                            : undefined,
                        conversationId: request.conversationId || null,
                        agentPermissionMode:
                          requestMetadata.agentPermissionMode,
                        deterministicBatchQuotationCreate: true,
                        inputSummary: `应用第 ${index + 1} 个 AI 测试报价草稿`,
                        impactSummary: "将测试报价草稿写入正式报价单。",
                      },
                    },
                    runtime.request,
                  ),
              );
              if (applyResult.status === "waiting_confirmation") {
                sendEvent(request.streamId, {
                  type: "business_edit_waiting_confirmation",
                  runId,
                  stepId: applyStepId,
                  stepIndex: applyStepIndex,
                  status: "waiting_confirmation",
                  toolCallId: applyResult.toolCallId,
                  toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                  riskLevel: applyTool?.riskLevel || "business-mutation",
                  metadata: {
                    draftId,
                    approvalId:
                      typeof (applyResult as any).approvalId === "string"
                        ? (applyResult as any).approvalId
                        : undefined,
                  },
                });
                sendEvent(request.streamId, {
                  type: "tool_call_waiting_confirmation",
                  runId,
                  stepId: applyStepId,
                  stepIndex: applyStepIndex,
                  status: "waiting_confirmation",
                  toolCallId: applyResult.toolCallId,
                  toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                  riskLevel: applyTool?.riskLevel || "business-mutation",
                  result: applyResult.output,
                });
                sendEvent(request.streamId, {
                  type: "text_delta",
                  delta:
                    "已生成测试报价草稿，正式应用仍需确认；请在弹窗中确认后继续执行。",
                });
                sendEvent(request.streamId, {
                  type: "step_completed",
                  runId,
                  stepId: applyStepId,
                  stepIndex: applyStepIndex,
                  status: "waiting_confirmation",
                });
                sendEvent(request.streamId, { type: "done" });
                return;
              }
              if (!applyResult.success) {
                throw new Error(applyResult.error || "测试报价正式应用失败");
              }
              const applyOutput = asRecord(applyResult.output);
              const applyPayload = asRecord(applyOutput.applyResult);
              const appliedDraft = asRecord(applyOutput.draft);
              appliedDraftIds.push(draftId);
              sendEvent(request.streamId, {
                type: "business_edit_applied",
                runId,
                stepId: applyStepId,
                stepIndex: applyStepIndex,
                status: "completed",
                toolCallId: applyResult.toolCallId,
                toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                result: applyResult.output,
                metadata: {
                  draftId: appliedDraft.id || draftId,
                  affectedEntityType: applyPayload.affectedEntityType,
                  affectedEntityId: applyPayload.affectedEntityId,
                  deterministicBatchQuotationCreate: true,
                },
              });
              sendEvent(request.streamId, {
                type: "tool_call_result",
                runId,
                stepId: applyStepId,
                stepIndex: applyStepIndex,
                status: "completed",
                toolCallId: applyResult.toolCallId,
                toolId: AI_TOOL_IDS.applyBusinessEditDraft,
                result: applyResult.output,
              });
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: applyStepId,
                stepIndex: applyStepIndex,
                status: "completed",
              });
            }

            sendEvent(request.streamId, {
              type: "text_delta",
              delta: [
                `已生成并创建 ${appliedDraftIds.length} 个测试报价。`,
                createdTitles.length
                  ? `报价标题：${createdTitles.join("、")}。`
                  : null,
                "这些记录已走业务草稿、正式应用、权限和审计链路；如需改金额，请在报价工作台继续测算。",
              ]
                .filter(Boolean)
                .join("\n"),
            });
            sendEvent(request.streamId, {
              type: "run_completed",
              runId,
              status: "completed",
            });
            sendEvent(request.streamId, { type: "done" });
            return;
          }

          const deterministicDraftToolCall =
            inferDeterministicBusinessEditToolCall(
              runtime.request,
              runtime.availableTools,
            );
          if (deterministicDraftToolCall) {
            const missingFieldQuestion = getCreateDraftMissingQuestion(
              deterministicDraftToolCall,
            );
            if (missingFieldQuestion) {
              sendEvent(request.streamId, {
                type: "text_delta",
                delta: missingFieldQuestion,
              });
              sendEvent(request.streamId, {
                type: "run_completed",
                runId,
                status: "completed",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }
            if (toolCalls >= maxToolCalls) {
              throw new Error("Agent Run 已超过最大工具调用次数");
            }
            const deterministicStepId = `${runId}:step:1`;
            let draftToolCall = deterministicDraftToolCall;
            const deterministicTool = runtime.availableTools.find(
              (tool) => tool.id === draftToolCall.toolId,
            );
            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              stepType: "tool",
              status: "running",
              toolId: draftToolCall.toolId,
              riskLevel: deterministicTool?.riskLevel || "write-draft",
              summary:
                deterministicTool?.description ||
                "生成可预览、可修改的业务编辑草稿",
            });

            let draftInput = asRecord(draftToolCall.input);
            const resolveInput = asRecord(
              asRecord(draftToolCall.metadata).resolveBusinessEntity,
            );
            if (!draftInput.entityId && resolveInput.entityType) {
              if (toolCalls >= maxToolCalls) {
                throw new Error("Agent Run 已超过最大工具调用次数");
              }
              const resolveStepId = `${runId}:step:1:resolve`;
              sendEvent(request.streamId, {
                type: "tool_call_requested",
                runId,
                stepId: resolveStepId,
                stepIndex: 1,
                toolId: AI_TOOL_IDS.resolveBusinessEntity,
                riskLevel: "read-sensitive",
                metadata: {
                  input: resolveInput,
                  deterministicDraftFallback: true,
                  requiresConfirmation: false,
                },
              });
              toolCalls += 1;
              const resolveResult = await runWithStepTimeout(
                "业务实体解析步骤",
                async () =>
                  await callCloudTool(
                    {
                      toolId: AI_TOOL_IDS.resolveBusinessEntity,
                      input: resolveInput,
                      executionMode:
                        runtime.request.mode === "auto"
                          ? undefined
                          : runtime.request.mode,
                      metadata: {
                        ...asRecord(draftToolCall.metadata),
                        runId,
                        stepId: resolveStepId,
                        workflowId:
                          typeof requestMetadata.workflowId === "string"
                            ? requestMetadata.workflowId
                            : undefined,
                        conversationId: request.conversationId || null,
                        agentPermissionMode:
                          requestMetadata.agentPermissionMode,
                      },
                    },
                    runtime.request,
                  ),
              );
              sendEvent(request.streamId, {
                type: "tool_call_result",
                runId,
                stepId: resolveStepId,
                stepIndex: 1,
                status: resolveResult.success ? "completed" : "failed",
                toolCallId: resolveResult.toolCallId,
                toolId: AI_TOOL_IDS.resolveBusinessEntity,
                result: resolveResult.output,
                metadata: resolveResult.error
                  ? { error: resolveResult.error }
                  : undefined,
              });
              if (!resolveResult.success) {
                throw new Error(resolveResult.error || "业务实体解析失败");
              }
              const resolveOutput = asRecord(resolveResult.output);
              const candidates = Array.isArray(resolveOutput.candidates)
                ? resolveOutput.candidates.map(asRecord)
                : [];
              if (candidates.length !== 1 || !candidates[0]?.id) {
                const keyword = String(resolveInput.keyword || "目标记录");
                const message =
                  candidates.length > 1
                    ? `找到多个可能的${String(resolveInput.entityType)}记录，请先明确要编辑哪一个：${candidates
                        .map((candidate) =>
                          String(candidate.displayName || candidate.id),
                        )
                        .slice(0, 5)
                        .join("、")}`
                    : `没有找到唯一的${String(resolveInput.entityType)}记录（${keyword}），请补充编号、名称或记录 ID 后再试。`;
                sendEvent(request.streamId, {
                  type: "text_delta",
                  delta: message,
                });
                sendEvent(request.streamId, {
                  type: "run_completed",
                  runId,
                  status: "completed",
                });
                sendEvent(request.streamId, { type: "done" });
                return;
              }
              draftToolCall = {
                ...draftToolCall,
                input: {
                  ...draftInput,
                  entityId: String(candidates[0].id),
                  metadata: {
                    ...asRecord(draftInput.metadata),
                    resolvedEntity: candidates[0],
                  },
                },
              };
              draftInput = asRecord(draftToolCall.input);
            }

            const relationResolutions = Array.isArray(
              asRecord(draftInput.metadata).resolveBusinessRelations,
            )
              ? (
                  asRecord(draftInput.metadata)
                    .resolveBusinessRelations as unknown[]
                )
                  .map(asRecord)
                  .filter(
                    (item) =>
                      typeof item.field === "string" &&
                      typeof item.entityType === "string" &&
                      typeof item.keyword === "string" &&
                      String(item.keyword).trim().length > 0,
                  )
              : [];
            for (const relationInput of relationResolutions) {
              if (toolCalls >= maxToolCalls) {
                throw new Error("Agent Run 已超过最大工具调用次数");
              }
              const fieldName = String(relationInput.field);
              const relationLabel = String(relationInput.label || fieldName);
              const resolveStepId = `${runId}:step:1:relation:${fieldName}`;
              const resolveRelationInput = {
                entityType: String(relationInput.entityType),
                keyword: String(relationInput.keyword),
                limit:
                  typeof relationInput.limit === "number"
                    ? relationInput.limit
                    : 5,
              };
              sendEvent(request.streamId, {
                type: "tool_call_requested",
                runId,
                stepId: resolveStepId,
                stepIndex: 1,
                toolId: AI_TOOL_IDS.resolveBusinessEntity,
                riskLevel: "read-sensitive",
                metadata: {
                  input: resolveRelationInput,
                  deterministicDraftFallback: true,
                  requiresConfirmation: false,
                },
              });
              toolCalls += 1;
              const resolveResult = await runWithStepTimeout(
                "业务关联字段解析步骤",
                async () =>
                  await callCloudTool(
                    {
                      toolId: AI_TOOL_IDS.resolveBusinessEntity,
                      input: resolveRelationInput,
                      executionMode:
                        runtime.request.mode === "auto"
                          ? undefined
                          : runtime.request.mode,
                      metadata: {
                        ...asRecord(draftToolCall.metadata),
                        runId,
                        stepId: resolveStepId,
                        workflowId:
                          typeof requestMetadata.workflowId === "string"
                            ? requestMetadata.workflowId
                            : undefined,
                        conversationId: request.conversationId || null,
                        agentPermissionMode:
                          requestMetadata.agentPermissionMode,
                      },
                    },
                    runtime.request,
                  ),
              );
              sendEvent(request.streamId, {
                type: "tool_call_result",
                runId,
                stepId: resolveStepId,
                stepIndex: 1,
                status: resolveResult.success ? "completed" : "failed",
                toolCallId: resolveResult.toolCallId,
                toolId: AI_TOOL_IDS.resolveBusinessEntity,
                result: resolveResult.output,
                metadata: resolveResult.error
                  ? { error: resolveResult.error }
                  : undefined,
              });
              if (!resolveResult.success) {
                throw new Error(resolveResult.error || "业务关联字段解析失败");
              }
              const resolveOutput = asRecord(resolveResult.output);
              const candidates = Array.isArray(resolveOutput.candidates)
                ? resolveOutput.candidates.map(asRecord)
                : [];
              if (candidates.length !== 1 || !candidates[0]?.id) {
                const keyword = String(resolveRelationInput.keyword);
                const message =
                  candidates.length > 1
                    ? `找到多个可能的${relationLabel}，请明确选择哪一个：${candidates
                        .map((candidate) =>
                          String(candidate.displayName || candidate.id),
                        )
                        .slice(0, 5)
                        .join("、")}`
                    : `没有找到唯一的${relationLabel}（${keyword}），请补充更准确的名称或记录 ID 后再试。`;
                sendEvent(request.streamId, {
                  type: "text_delta",
                  delta: message,
                });
                sendEvent(request.streamId, {
                  type: "run_completed",
                  runId,
                  status: "completed",
                });
                sendEvent(request.streamId, { type: "done" });
                return;
              }
              const fields = asRecord(draftInput.fields);
              draftToolCall = {
                ...draftToolCall,
                input: {
                  ...draftInput,
                  fields: {
                    ...fields,
                    [fieldName]: String(candidates[0].id),
                  },
                  metadata: {
                    ...asRecord(draftInput.metadata),
                    resolvedRelations: {
                      ...asRecord(
                        asRecord(draftInput.metadata).resolvedRelations,
                      ),
                      [fieldName]: candidates[0],
                    },
                  },
                },
              };
              draftInput = asRecord(draftToolCall.input);
            }

            sendEvent(request.streamId, {
              type: "tool_call_requested",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              toolId: draftToolCall.toolId,
              riskLevel: deterministicTool?.riskLevel || "write-draft",
              metadata: {
                input: draftToolCall.input,
                deterministicDraftFallback: true,
                requiresConfirmation: false,
              },
            });
            toolCalls += 1;
            const toolResult = await runWithStepTimeout(
              "业务草稿步骤",
              async () =>
                await callCloudTool(
                  {
                    ...draftToolCall,
                    executionMode:
                      runtime.request.mode === "auto"
                        ? undefined
                        : runtime.request.mode,
                    metadata: {
                      ...asRecord(draftToolCall.metadata),
                      runId,
                      stepId: deterministicStepId,
                      workflowId:
                        typeof requestMetadata.workflowId === "string"
                          ? requestMetadata.workflowId
                          : undefined,
                      conversationId: request.conversationId || null,
                      agentPermissionMode: requestMetadata.agentPermissionMode,
                    },
                  },
                  runtime.request,
                ),
            );
            if (!toolResult.success) {
              throw new Error(toolResult.error || "业务编辑草稿生成失败");
            }
            const output = asRecord(toolResult.output);
            sendEvent(request.streamId, {
              type: "business_edit_draft_created",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              status: String(output.status || "draft"),
              toolCallId: toolResult.toolCallId,
              toolId: draftToolCall.toolId,
              result: toolResult.output,
              metadata: {
                draftId: output.id,
                actionId: output.action_id || output.actionId,
                entityType: output.entity_type || output.entityType,
                deterministicDraftFallback: true,
              },
            });
            sendEvent(request.streamId, {
              type: "business_edit_preview_ready",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              status: String(output.status || "draft"),
              toolCallId: toolResult.toolCallId,
              toolId: draftToolCall.toolId,
              result: toolResult.output,
              metadata: {
                draftId: output.id,
                validationResult: output.validation_result,
                deterministicDraftFallback: true,
              },
            });
            sendEvent(request.streamId, {
              type: "tool_call_result",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: draftToolCall.toolId,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: deterministicStepId,
              stepIndex: 1,
              status: "completed",
            });
            sendEvent(request.streamId, {
              type: "text_delta",
              delta: summarizeBusinessDraftResult(output),
            });
            sendEvent(request.streamId, {
              type: "run_completed",
              runId,
              status: "completed",
            });
            sendEvent(request.streamId, { type: "done" });
            return;
          }

          loopMessages = [
            ...loopMessages,
            {
              role: "user",
              content: [
                "以下执行计划已进入本次 Agent Run 的审计记录。",
                "请按计划和预算执行；如需要新增更高风险动作，必须重新请求确认。",
                stringifyForPrompt(runtime.plan),
              ].join("\n"),
            },
          ];
          const rejectedToolId =
            typeof requestMetadata.rejectedToolId === "string"
              ? requestMetadata.rejectedToolId
              : null;
          if (rejectedToolId) {
            const rejectedObservation =
              typeof requestMetadata.rejectedToolObservation === "string"
                ? requestMetadata.rejectedToolObservation
                : "用户拒绝了该工具调用。";
            sendEvent(request.streamId, {
              type: "tool_call_rejected",
              runId,
              status: "completed",
              toolId: rejectedToolId,
              message: rejectedObservation,
              metadata: {
                approvalId:
                  typeof requestMetadata.rejectedApprovalId === "string"
                    ? requestMetadata.rejectedApprovalId
                    : null,
              },
            });
            loopMessages = [
              ...loopMessages,
              {
                role: "user",
                content: [
                  `用户已拒绝工具 ${rejectedToolId}。`,
                  "请把该拒绝视为工具观察结果，不要再次请求同一工具；请在不使用该工具结果的前提下继续答复、调整计划或说明无法完成。",
                  rejectedObservation,
                ].join("\n"),
              },
            ];
          }
          stepIndex = 1;

          while (stepIndex < maxSteps) {
            assertRuntimeBudget();
            if (modelCalls >= maxModelCalls) {
              throw new Error("Agent Run 已超过最大模型调用次数");
            }

            const modelStepId = `${runId}:step:${stepIndex}`;
            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: modelStepId,
              stepIndex,
              stepType: stepIndex === 1 ? "model" : "final",
              status: "running",
              summary:
                stepIndex === 1
                  ? "判断是否需要业务工具并生成下一步动作"
                  : "基于工具观察结果继续执行或生成最终答复",
            });

            const canStreamModelText = runtime.availableTools.length === 0;
            const modelText = await runWithStepTimeout(
              "模型步骤",
              async () =>
                await localAiExecutor.collectText(
                  {
                    ...runtime.request,
                    messages: loopMessages,
                  },
                  controller.signal,
                  canStreamModelText
                    ? (delta) => {
                        sendEvent(request.streamId, {
                          type: "model_delta",
                          delta,
                        });
                        sendEvent(request.streamId, {
                          type: "text_delta",
                          delta,
                        });
                      }
                    : undefined,
                ),
            );
            modelCalls += 1;
            addOutputBudgetUsage(modelText);
            const toolCall = parseToolCallRequest(modelText);
            if (!toolCall) {
              if (!canStreamModelText) {
                sendEvent(request.streamId, {
                  type: "model_delta",
                  delta: modelText,
                });
                sendEvent(request.streamId, {
                  type: "text_delta",
                  delta: modelText,
                });
              }
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: modelStepId,
                stepIndex,
                status: "completed",
              });
              sendEvent(request.streamId, {
                type: "run_completed",
                runId,
                status: "completed",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }

            if (toolCalls >= maxToolCalls) {
              throw new Error("Agent Run 已超过最大工具调用次数");
            }
            const toolStepIndex = stepIndex + 1;
            if (toolStepIndex >= maxSteps) {
              throw new Error("Agent Run 已超过最大步骤数");
            }

            const allowedTool = runtime.availableTools.find(
              (tool) => tool.id === toolCall.toolId,
            );
            if (!allowedTool) {
              throw new Error(
                `工具不在当前 Agent 允许范围内：${toolCall.toolId}`,
              );
            }

            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: modelStepId,
              stepIndex,
              status: "completed",
              summary: `请求调用工具 ${toolCall.toolId}`,
            });

            const toolStepId = `${runId}:step:${toolStepIndex}`;
            const toolMetadata = asRecord(toolCall.metadata);
            const approvedToolId =
              typeof requestMetadata.approvedToolId === "string"
                ? requestMetadata.approvedToolId
                : null;
            const approvalId =
              typeof requestMetadata.approvalId === "string" &&
              (!approvedToolId || approvedToolId === toolCall.toolId)
                ? requestMetadata.approvalId
                : null;
            const toolRequest: AiToolCallRequest = {
              ...toolCall,
              executionMode:
                runtime.request.mode === "auto"
                  ? undefined
                  : runtime.request.mode,
              metadata: {
                ...toolMetadata,
                runId,
                stepId: toolStepId,
                approvalId,
                workflowId:
                  typeof requestMetadata.workflowId === "string"
                    ? requestMetadata.workflowId
                    : undefined,
                conversationId: request.conversationId || null,
                agentPermissionMode: requestMetadata.agentPermissionMode,
                inputSummary:
                  typeof toolMetadata.reason === "string"
                    ? toolMetadata.reason
                    : allowedTool.description,
                impactSummary:
                  typeof toolMetadata.impactSummary === "string"
                    ? toolMetadata.impactSummary
                    : allowedTool.description,
              },
            };

            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              stepType: "tool",
              status: "running",
              toolId: toolCall.toolId,
              riskLevel: allowedTool.riskLevel,
              summary: allowedTool.description,
            });
            sendEvent(request.streamId, {
              type: "tool_call_requested",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              toolId: toolCall.toolId,
              riskLevel: allowedTool.riskLevel,
              metadata: {
                input: toolCall.input,
                requiresConfirmation: requiresAiToolApprovalForMode(
                  allowedTool,
                  requestMetadata.agentPermissionMode,
                ),
              },
            });
            if (approvalId) {
              sendEvent(request.streamId, {
                type: "tool_call_approved",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                toolId: toolCall.toolId,
                riskLevel: allowedTool.riskLevel,
                metadata: {
                  approvalId,
                  approvalScope:
                    typeof requestMetadata.approvalScope === "string"
                      ? requestMetadata.approvalScope
                      : "once",
                },
              });
            }

            toolCalls += 1;
            if (toolCall.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
              sendEvent(request.streamId, {
                type: "business_edit_apply_started",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                toolId: toolCall.toolId,
                metadata: {
                  draftId: asRecord(toolCall.input).draftId,
                },
              });
            }
            const toolResult = await runWithStepTimeout(
              "工具步骤",
              async () => await callCloudTool(toolRequest, runtime.request),
            );
            if (toolResult.status === "waiting_confirmation") {
              if (toolCall.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
                sendEvent(request.streamId, {
                  type: "business_edit_waiting_confirmation",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: "waiting_confirmation",
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  riskLevel: allowedTool.riskLevel,
                  metadata: {
                    draftId: asRecord(toolCall.input).draftId,
                    approvalId:
                      typeof (toolResult as any).approvalId === "string"
                        ? (toolResult as any).approvalId
                        : undefined,
                  },
                });
              }
              sendEvent(request.streamId, {
                type: "tool_call_waiting_confirmation",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                status: "waiting_confirmation",
                toolCallId: toolResult.toolCallId,
                toolId: toolCall.toolId,
                riskLevel: allowedTool.riskLevel,
                result: toolResult.output,
              });
              sendEvent(request.streamId, {
                type: "text_delta",
                delta: "已生成高风险操作确认请求，请在弹窗中确认后继续执行。",
              });
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                status: "waiting_confirmation",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }
            if (!toolResult.success) {
              if (isBusinessEditToolId(toolCall.toolId)) {
                sendEvent(request.streamId, {
                  type: /conflict/i.test(toolResult.error || "")
                    ? "business_edit_conflict"
                    : "business_edit_failed",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: "failed",
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  message: toolResult.error,
                  metadata: {
                    draftId: asRecord(toolCall.input).draftId,
                  },
                });
              }
              throw new Error(toolResult.error || "工具执行失败");
            }

            if (isBusinessEditToolId(toolCall.toolId)) {
              const output = asRecord(toolResult.output);
              if (toolCall.toolId === AI_TOOL_IDS.prepareBusinessEditDraft) {
                sendEvent(request.streamId, {
                  type: "business_edit_draft_created",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: String(output.status || "draft"),
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  result: toolResult.output,
                  metadata: {
                    draftId: output.id,
                    actionId: output.action_id || output.actionId,
                    entityType: output.entity_type || output.entityType,
                  },
                });
              }
              if (
                toolCall.toolId === AI_TOOL_IDS.previewBusinessEditDraft ||
                toolCall.toolId === AI_TOOL_IDS.prepareBusinessEditDraft
              ) {
                sendEvent(request.streamId, {
                  type: "business_edit_preview_ready",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: String(output.status || "draft"),
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  result: toolResult.output,
                  metadata: {
                    draftId: output.id,
                    validationResult: output.validation_result,
                  },
                });
              }
              if (toolCall.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
                const applyResult = asRecord(output.applyResult);
                const draft = asRecord(output.draft);
                sendEvent(request.streamId, {
                  type: "business_edit_applied",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: "completed",
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  result: toolResult.output,
                  metadata: {
                    draftId: draft.id || asRecord(toolCall.input).draftId,
                    affectedEntityType: applyResult.affectedEntityType,
                    affectedEntityId: applyResult.affectedEntityId,
                  },
                });
              }
            }

            sendEvent(request.streamId, {
              type: "tool_call_result",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: toolCall.toolId,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "tool_result",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: toolCall.toolId,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              status: "completed",
            });

            loopMessages = [
              ...loopMessages,
              {
                role: "assistant",
                content: `<tool_call>${JSON.stringify(toolCall)}</tool_call>`,
              },
              {
                role: "user",
                content: [
                  `工具 ${toolCall.toolId} 已返回观察结果。`,
                  "你可以继续请求另一个必要工具，或基于观察结果直接给出最终答复。",
                  stringifyForPrompt(toolResult.output),
                ].join("\n"),
              },
            ];
            stepIndex = toolStepIndex + 1;
          }

          throw new Error("Agent Run 已超过最大步骤数");
        } catch (error: any) {
          const aborted = controller.signal.aborted;
          if (aborted && interruptedStreamIds.has(request.streamId)) {
            sendEvent(request.streamId, {
              type: "run_interrupted",
              runId,
              status: "interrupted",
              message: "Application quit while Agent Run was active.",
            });
            return;
          }
          if (aborted && pausedStreamIds.has(request.streamId)) {
            sendEvent(request.streamId, {
              type: "run_paused",
              runId,
              status: "paused",
              message: "Agent Run paused by user.",
            });
            return;
          }
          const cancelledByUser = aborted && !runtimeAbortReason;
          sendEvent(request.streamId, {
            type: cancelledByUser ? "run_cancelled" : "run_failed",
            runId,
            status: cancelledByUser ? "cancelled" : "failed",
            message: cancelledByUser
              ? "cancelled"
              : runtimeAbortReason || error?.message || "AI request failed",
          });
          sendEvent(request.streamId, {
            type: cancelledByUser ? "cancelled" : "error",
            message: cancelledByUser
              ? "cancelled"
              : runtimeAbortReason || error?.message || "AI request failed",
          });
        } finally {
          streamControllerRegistry.release(request.streamId);
          releaseActiveAgentRun(request.streamId);
        }
      })();
      return { success: true };
    }

    sendEvent(request.streamId, {
      type: "run_started",
      runId,
      status: "running",
      metadata: {
        agentId: runtime.agent.id,
        capability: request.capability,
        promptVersion: runtime.prompt.version,
        promptHash: runtime.prompt.hash,
      },
    });
    sendEvent(request.streamId, {
      type: "step_started",
      runId,
      stepId,
      stepIndex: 0,
      stepType: request.capability === "image" ? "tool" : "model",
      status: "running",
      summary:
        request.capability === "image" ? "生成或编辑图片" : "调用模型生成回复",
    });

    try {
      return localAiExecutor.execute(runtime.request, (streamId, event) => {
        if (
          interruptedStreamIds.has(streamId) &&
          (event.type === "cancelled" || event.type === "error")
        ) {
          sendEvent(streamId, {
            type: "run_interrupted",
            runId,
            status: "interrupted",
            message: "Application quit while Agent Run was active.",
          });
          releaseActiveAgentRun(streamId);
          return;
        }
        if (
          pausedStreamIds.has(streamId) &&
          (event.type === "cancelled" || event.type === "error")
        ) {
          sendEvent(streamId, {
            type: "run_paused",
            runId,
            status: "paused",
            message: "Agent Run paused by user.",
          });
          releaseActiveAgentRun(streamId);
          return;
        }
        if (event.type === "done") {
          sendEvent(streamId, {
            type: "step_completed",
            runId,
            stepId,
            stepIndex: 0,
            status: "completed",
          });
          sendEvent(streamId, {
            type: "run_completed",
            runId,
            status: "completed",
          });
          releaseActiveAgentRun(streamId);
        }
        if (event.type === "cancelled") {
          sendEvent(streamId, {
            type: "run_cancelled",
            runId,
            status: "cancelled",
            message: event.message,
          });
          releaseActiveAgentRun(streamId);
        }
        if (event.type === "error") {
          sendEvent(streamId, {
            type: "run_failed",
            runId,
            status: "failed",
            message: event.message,
          });
          releaseActiveAgentRun(streamId);
        }
        sendEvent(streamId, event);
      });
    } catch (error) {
      releaseActiveAgentRun(request.streamId);
      throw error;
    }
  },

  cancelStream(streamId: string) {
    return localAiExecutor.cancelStream(streamId);
  },

  pauseStream(streamId: string) {
    pausedStreamIds.add(streamId);
    localAiExecutor.cancelStream(streamId);
    return { success: true };
  },

  async interruptActiveRuns(reason = "Application quit") {
    const records = [...activeAgentRuns.values()];
    for (const record of records) {
      interruptedStreamIds.add(record.streamId);
      localAiExecutor.cancelStream(record.streamId);
    }
    await Promise.allSettled(
      records.map(async (record) => {
        await patchInterruptedAgentRun(record, reason);
        record.sendEvent(record.streamId, {
          type: "run_interrupted",
          runId: record.runId,
          status: "interrupted",
          message: reason,
        });
        releaseActiveAgentRun(record.streamId, { keepInterrupted: true });
      }),
    );
    return { success: true, interrupted: records.length };
  },
};

export const __localAgentRuntimeTestHooks = {
  buildAgentPlan,
  buildAdaptiveAgentBudget,
  inferDeterministicBatchQuotationCreateCount,
  inferDeterministicBusinessEditToolCall,
  inferDeterministicBusinessMutationToolCall,
  inferDraftRedisplayId,
  getCreateDraftMissingQuestion,
};
