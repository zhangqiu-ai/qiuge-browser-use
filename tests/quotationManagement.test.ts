import test from "node:test";
import assert from "node:assert/strict";
import { evaluateQuotationFormulas } from "../shared/quotation/formulaEngine";
import type { QuotationTemplateSchema } from "../shared/quotation/types";
import { QuotationService } from "../local_server/src/services/quotationService";
import { QuotationTemplateValidationService } from "../local_server/src/services/quotationTemplateValidationService";
import {
  DEFAULT_PLASTIC_MOLD_TEMPLATE,
  QuotationStatus,
} from "../local_server/src/models/quotation";

const schema: QuotationTemplateSchema = {
  name: "test",
  version: 1,
  total_field_id: "final_quote",
  fields: [
    { id: "base", label: "Base", type: "number", default_value: 100 },
    { id: "rate", label: "Rate", type: "number", default_value: 10 },
  ],
  formulas: [
    {
      id: "subtotal",
      target_field_id: "subtotal",
      expression: "base + items_subtotal",
      precision: 2,
    },
    {
      id: "tax",
      target_field_id: "tax",
      expression: "subtotal * (rate / 100)",
      precision: 2,
    },
    {
      id: "final",
      target_field_id: "final_quote",
      expression: "subtotal + tax",
      precision: 2,
    },
  ],
};

test("quotation formula engine uses defaults and item subtotal", () => {
  const result = evaluateQuotationFormulas({
    schema,
    fieldValues: {},
    itemSubtotal: 50,
  });

  assert.deepEqual(result.errors, []);
  assert.equal(result.calculated.subtotal, 150);
  assert.equal(result.calculated.tax, 15);
  assert.equal(result.calculated.final_quote, 165);
});

test("quotation formula engine reports unresolved dependencies", () => {
  const result = evaluateQuotationFormulas({
    schema: {
      ...schema,
      formulas: [
        {
          id: "bad",
          target_field_id: "final_quote",
          expression: "missing_field + 1",
        },
      ],
    },
    fieldValues: {},
  });

  assert.equal(result.calculated.final_quote, undefined);
  assert.match(result.errors.join("\n"), /依赖字段未就绪/);
});

test("quotation formula engine rejects trailing tokens and malformed numbers", () => {
  const trailing = evaluateQuotationFormulas({
    schema: {
      ...schema,
      formulas: [
        {
          id: "bad",
          target_field_id: "final_quote",
          expression: "base 1",
        },
      ],
    },
    fieldValues: {},
  });
  assert.match(trailing.errors.join("\n"), /多余内容/);

  const malformedNumber = evaluateQuotationFormulas({
    schema: {
      ...schema,
      formulas: [
        {
          id: "bad_number",
          target_field_id: "final_quote",
          expression: "1.2.3 + base",
        },
      ],
    },
    fieldValues: {},
  });
  assert.match(malformedNumber.errors.join("\n"), /非法数字/);
});

test("quotation template validation keeps legacy schemas without basic fields compatible", () => {
  const validation = new QuotationTemplateValidationService().validateSchema({
    ...schema,
    formulas: [
      {
        id: "final",
        target_field_id: "final_quote",
        expression: "base + rate",
      },
    ],
  });

  assert.equal(validation.valid, true);
});

test("quotation template validation checks basic fields and custom binding paths", () => {
  const service = new QuotationTemplateValidationService();
  const valid = service.validateSchema({
    ...schema,
    basic_fields: [
      {
        id: "title",
        label: "标题",
        type: "text",
        binding_path: "title",
        required: true,
      },
      {
        id: "customer",
        label: "客户",
        type: "select",
        binding_path: "customer_id",
        required: true,
      },
      {
        id: "currency",
        label: "币种",
        type: "select",
        binding_path: "currency",
        required: true,
      },
      {
        id: "color",
        label: "颜色",
        type: "text",
        binding_path: "custom.color",
      },
    ],
    formulas: [
      {
        id: "final",
        target_field_id: "final_quote",
        expression: "base + rate",
      },
    ],
  });
  assert.equal(valid.valid, true);

  const invalid = service.validateSchema({
    ...schema,
    basic_fields: [
      {
        id: "title",
        label: "标题",
        type: "text",
        binding_path: "title",
        required: true,
      },
      {
        id: "customer",
        label: "客户",
        type: "select",
        binding_path: "customer_id",
        required: true,
      },
      {
        id: "currency",
        label: "币种",
        type: "select",
        binding_path: "currency",
        required: true,
      },
      {
        id: "bad",
        label: "非法字段",
        type: "text",
        binding_path: "attributes.bad",
      },
    ],
    formulas: [
      {
        id: "final",
        target_field_id: "final_quote",
        expression: "base + rate",
      },
    ],
  });

  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.join("\n"), /绑定路径不合法/);
});

test("default plastic mold template includes added processing and mold costs", () => {
  const defaultSchema = DEFAULT_PLASTIC_MOLD_TEMPLATE.schema;
  const validation = new QuotationTemplateValidationService().validateSchema(
    defaultSchema,
  );
  const fieldIds = new Set(defaultSchema.fields.map((field) => field.id));

  assert.equal(validation.valid, true);

  for (const id of [
    "wire_cut_hour",
    "wire_cut_rate",
    "slide_cost",
    "lifter_cost",
    "surface_treatment_cost",
  ]) {
    assert.equal(fieldIds.has(id), true);
  }

  const wireCutRate = defaultSchema.fields.find(
    (field) => field.id === "wire_cut_rate",
  );
  assert.equal(wireCutRate?.label, "线切割加工单价");
  assert.equal(wireCutRate?.amount_unit, "yuan");
  assert.equal(wireCutRate?.default_value, 80);
  const surfaceTreatment = defaultSchema.fields.find(
    (field) => field.id === "surface_treatment_cost",
  );
  assert.equal(surfaceTreatment?.label, "表面处理");
  assert.equal(surfaceTreatment?.group, "制造费用");
  assert.equal(surfaceTreatment?.amount_unit, "thousand");
  const moldBaseCost = defaultSchema.fields.find(
    (field) => field.id === "mold_base_cost",
  );
  assert.equal(moldBaseCost?.amount_unit, "thousand");

  const materialFormula = defaultSchema.formulas.find(
    (formula) => formula.target_field_id === "material_subtotal",
  );
  assert.match(materialFormula?.expression || "", /slide_cost/);
  assert.match(materialFormula?.expression || "", /lifter_cost/);

  const manufactureFormula = defaultSchema.formulas.find(
    (formula) => formula.target_field_id === "manufacture_subtotal",
  );
  assert.match(manufactureFormula?.expression || "", /wire_cut_hour/);
  assert.match(manufactureFormula?.expression || "", /wire_cut_rate/);
  assert.match(manufactureFormula?.expression || "", /surface_treatment_cost/);
});

const createQuotationService = (overrides: Record<string, unknown> = {}) => {
  const state: {
    quotations: Record<string, any>;
    histories: any[];
    createdData?: any;
  } = {
    quotations: {},
    histories: [],
  };

  const prisma = {
    task_template: {
      findUnique: async () => ({
        id: "template-1",
        name: "测试模板",
        template_data: { schema },
      }),
    },
    quotation: {
      create: async ({ data }: { data: any }) => {
        state.createdData = data;
        const created = {
          id: "quotation-1",
          ...data,
        };
        state.quotations[created.id] = created;
        return created;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        state.quotations[where.id] || null,
      update: async ({ where, data }: { where: { id: string }; data: any }) => {
        const updated = {
          ...state.quotations[where.id],
          ...data,
        };
        state.quotations[where.id] = updated;
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        delete state.quotations[where.id];
      },
    },
    quotation_history: {
      create: async ({ data }: { data: any }) => {
        state.histories.push(data);
        return data;
      },
      findMany: async () => state.histories,
    },
    user: {
      findMany: async () => [],
    },
    quotation_export: {
      findMany: async () => [],
      create: async ({ data }: { data: any }) => data,
    },
    mold: { count: async () => 0, findMany: async () => [] },
    project: { count: async () => 0, findMany: async () => [] },
    product: { count: async () => 0, findMany: async () => [] },
    customer: { findMany: async () => [] },
    ...overrides,
  };

  return {
    service: new QuotationService(prisma),
    state,
  };
};

test("quotation service recalculates line item totals and keeps new quotations in draft", async () => {
  const { service, state } = createQuotationService();

  const created = await service.create({
    customer_id: "customer-1",
    title: "测试报价",
    status: QuotationStatus.APPROVED,
    total: 999,
    items: [
      {
        name: "被前端篡改的小计",
        quantity: 2,
        unit: "套",
        unit_price: 80,
        total_price: 1,
      },
    ],
    template_id: "template-1",
    field_values: { base: 100, rate: 10 },
  });

  assert.equal(created.status, QuotationStatus.DRAFT);
  assert.equal(created.items[0].total_price, 160);
  assert.equal(created.total, 286);
  assert.equal(state.createdData.status, QuotationStatus.DRAFT);
});

test("quotation service records editor and bounded changed field keys", async () => {
  const { service, state } = createQuotationService({
    user: {
      findMany: async () => [
        {
          id: "user-1",
          username: "editor",
          nickname: "编辑人",
          employee_id: "E001",
        },
      ],
    },
  });

  const created = await service.create(
    {
      customer_id: "customer-1",
      title: "初始报价",
      total: 0,
      template_id: "template-1",
      field_values: { base: 100, rate: 10 },
    },
    "user-1",
  );

  await service.update(
    created.id,
    {
      title: "更新报价",
      total: 0,
      template_id: "template-1",
      field_values: { base: 200, rate: 10 },
      attributes: {
        basic_info: {
          machine_tonnage: "160T",
        },
      },
    },
    "user-1",
  );

  const updatedHistory = state.histories.find(
    (history) => history.action === "updated",
  );
  assert.ok(updatedHistory?.details.changed_fields.includes("title"));
  assert.ok(
    updatedHistory?.details.changed_fields.includes(
      "attributes.basic_info.machine_tonnage",
    ),
  );
  assert.ok(
    updatedHistory?.details.changed_fields.includes(
      "attributes.field_values.base",
    ),
  );

  const history = await service.getHistory(created.id);
  const updateEntry = history.find((entry) => entry.action === "updated");
  assert.equal(updateEntry?.actor?.nickname, "编辑人");
});

test("quotation service adds custom fees when total formula omits item subtotal", async () => {
  const schemaWithoutItemSubtotal: QuotationTemplateSchema = {
    ...schema,
    formulas: [
      {
        id: "final",
        target_field_id: "final_quote",
        expression: "base",
        precision: 2,
      },
    ],
  };
  const { service } = createQuotationService({
    task_template: {
      findUnique: async () => ({
        id: "template-1",
        name: "旧模板",
        template_data: { schema: schemaWithoutItemSubtotal },
      }),
    },
  });

  const result = await service.calculate({
    template_id: "template-1",
    field_values: { base: 100 },
    items: [
      {
        name: "自定义费用",
        quantity: 1,
        unit: "项",
        unit_price: 5000,
        total_price: 1,
      },
    ],
  });

  assert.equal(result.total, 5100);
  assert.equal(result.attributes.calculated?.items_subtotal, 5000);
  assert.equal(result.attributes.calculated?.final_quote, 5100);
});

test("quotation service requires manual override reasons and preserves zero manual total", async () => {
  const { service } = createQuotationService();

  await assert.rejects(
    service.calculate({
      template_id: "template-1",
      field_values: { base: 100, rate: 10 },
      manual_total_override: true,
      total: 0,
    }),
    /必须填写原因/,
  );

  const result = await service.calculate({
    template_id: "template-1",
    field_values: { base: 100, rate: 10 },
    manual_total_override: true,
    manual_total_reason: "客户战略价",
    total: 0,
  });
  assert.equal(result.total, 0);
});

test("quotation service rejects formula errors before persisting formal quotation", async () => {
  const invalidSchema: QuotationTemplateSchema = {
    ...schema,
    formulas: [
      {
        id: "bad",
        target_field_id: "final_quote",
        expression: "base +",
      },
    ],
  };
  const { service, state } = createQuotationService({
    task_template: {
      findUnique: async () => ({
        id: "template-1",
        name: "坏模板",
        template_data: { schema: invalidSchema },
      }),
    },
  });

  await assert.rejects(
    service.create({
      customer_id: "customer-1",
      title: "坏公式报价",
      total: 0,
      template_id: "template-1",
      field_values: { base: 100 },
    }),
    /报价公式计算失败/,
  );
  assert.equal(state.createdData, undefined);
});

test("quotation service enforces explicit status transitions and terminal guards", async () => {
  const { service, state } = createQuotationService();
  await service.create({
    customer_id: "customer-1",
    title: "流程报价",
    total: 100,
  });

  await assert.rejects(service.approve("quotation-1"), /当前状态不能执行/);
  await service.submit("quotation-1");
  assert.equal(state.quotations["quotation-1"].status, QuotationStatus.PENDING);
  await service.approve("quotation-1");
  assert.equal(
    state.quotations["quotation-1"].status,
    QuotationStatus.APPROVED,
  );
  await service.accept("quotation-1");
  assert.equal(
    state.quotations["quotation-1"].status,
    QuotationStatus.ACCEPTED,
  );

  await assert.rejects(
    service.update("quotation-1", { title: "不能改" }),
    /终态报价单不允许编辑/,
  );
  await assert.rejects(service.cancel("quotation-1"), /终态报价单不能取消/);
});
