import type {
  QuotationFormula,
  QuotationTemplateBasicField,
  QuotationTemplateField,
  QuotationTemplateSchema,
  QuotationTemplateValidationResult,
} from "../models/quotation";

const RESERVED_FUNCTION_NAMES = new Set(["IF", "ROUND", "SUM", "SUM_SECTION"]);
const BUILTIN_FORMULA_IDENTIFIERS = new Set(["items_subtotal"]);
const BASIC_FIELD_TYPES = new Set([
  "text",
  "number",
  "select",
  "textarea",
  "readonly",
  "date",
]);
const TEMPLATE_FIELD_TYPES = new Set([
  "text",
  "number",
  "select",
  "textarea",
  "readonly",
]);
const BASIC_FIELD_BINDING_PATHS = new Set([
  "title",
  "quotation_number",
  "customer_id",
  "currency",
  "quotation_type",
  "plastic_type",
  "steel_type",
  "runner_type",
  "machine_tonnage",
  "mold_cavity_count",
  "product_name",
  "product_size",
  "product_weight",
  "delivery_date",
  "terms_and_conditions",
  "notes",
]);
const REQUIRED_BASIC_BINDINGS = new Set([
  "title",
  "customer_id",
  "currency",
]);
const DYNAMIC_SELECT_BINDINGS = new Set([
  "customer_id",
  "currency",
  "quotation_type",
  "plastic_type",
  "steel_type",
  "runner_type",
  "machine_tonnage",
]);
const FIELD_ID_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const extractIdentifiers = (expression: string): string[] => {
  const matches = expression.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
  return matches.filter(
    (token) => !RESERVED_FUNCTION_NAMES.has(token.toUpperCase()),
  );
};

const detectCycles = (graph: Map<string, Set<string>>): string[] => {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const cycles: string[] = [];

  const dfs = (node: string, path: string[]) => {
    if (visiting.has(node)) {
      const cycleStart = path.indexOf(node);
      const cyclePath = [...path.slice(cycleStart), node];
      cycles.push(cyclePath.join(" -> "));
      return;
    }
    if (visited.has(node)) return;

    visiting.add(node);
    const deps = graph.get(node) || new Set<string>();
    for (const next of deps) {
      dfs(next, [...path, node]);
    }
    visiting.delete(node);
    visited.add(node);
  };

  for (const key of graph.keys()) {
    dfs(key, []);
  }
  return cycles;
};

export class QuotationTemplateValidationService {
  validateSchema(
    schema: QuotationTemplateSchema,
  ): QuotationTemplateValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!schema) {
      return {
        valid: false,
        errors: ["模板 schema 不能为空"],
        warnings: [],
      };
    }

    const fields = schema.fields || [];
    const basicFields = schema.basic_fields || [];
    const formulas = schema.formulas || [];
    if (fields.length === 0) {
      errors.push("请至少配置一个字段");
    }

    const basicFieldIdSet = this.validateBasicFields(basicFields, errors, warnings);
    const fieldIdSet = new Set<string>();
    const fieldLabelSet = new Set<string>();
    for (const field of fields) {
      this.validateTemplateField(field, errors, warnings);
      if (fieldIdSet.has(field.id)) {
        errors.push(`字段ID重复: ${field.id}`);
      }
      if (basicFieldIdSet.has(field.id)) {
        errors.push(`基本信息字段和测算字段ID重复: ${field.id}`);
      }
      if (field.label && fieldLabelSet.has(field.label.trim())) {
        warnings.push(`字段名称重复: ${field.label.trim()}`);
      }
      fieldIdSet.add(field.id);
      if (field.label) fieldLabelSet.add(field.label.trim());
    }

    const formulaTargetSet = new Set<string>();
    for (const formula of formulas) {
      if (formula?.target_field_id?.trim()) {
        formulaTargetSet.add(formula.target_field_id.trim());
      }
    }

    if (!schema.total_field_id?.trim()) {
      errors.push("请配置总价字段ID");
    } else if (
      !fieldIdSet.has(schema.total_field_id) &&
      !formulaTargetSet.has(schema.total_field_id)
    ) {
      errors.push(
        `总价字段ID不存在于字段或公式结果中: ${schema.total_field_id}`,
      );
    }

    const formulaGraph = new Map<string, Set<string>>();
    const knownIds = new Set<string>([
      ...fieldIdSet,
      ...formulaTargetSet,
      ...BUILTIN_FORMULA_IDENTIFIERS,
    ]);
    const seenTargets = new Set<string>();
    for (const formula of formulas) {
      this.validateFormula(formula, knownIds, errors, warnings);
      if (!formula.target_field_id) continue;
      if (seenTargets.has(formula.target_field_id)) {
        warnings.push(`同一目标字段存在多条规则: ${formula.target_field_id}`);
      }
      seenTargets.add(formula.target_field_id);

      const refs = extractIdentifiers(formula.expression || "");
      const formulaRefs = refs.filter(
        (token) =>
          token !== formula.target_field_id && formulaTargetSet.has(token),
      );
      formulaGraph.set(formula.target_field_id, new Set(formulaRefs));
    }

    if (formulas.length === 0) {
      warnings.push("当前模板没有公式，系统将仅保存人工输入");
    }

    const cycles = detectCycles(formulaGraph);
    if (cycles.length > 0) {
      for (const cycle of cycles) {
        errors.push(`检测到公式循环依赖: ${cycle}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  private validateTemplateField(
    field: QuotationTemplateField,
    errors: string[],
    warnings: string[],
  ) {
    if (!field.id?.trim()) {
      errors.push("存在字段缺少字段ID");
    } else if (!FIELD_ID_PATTERN.test(field.id.trim())) {
      errors.push(`字段ID格式不合法: ${field.id}`);
    }
    if (!field.label?.trim()) {
      errors.push(`字段 ${field.id || "(未命名)"} 缺少中文名称`);
    }
    if (!TEMPLATE_FIELD_TYPES.has(field.type)) {
      errors.push(`字段 ${field.id || "(未命名)"} 类型不合法`);
    }
    if (field.type === "select") {
      this.validateOptions(field.id, field.options, errors, warnings);
    }
  }

  private validateBasicFields(
    fields: QuotationTemplateBasicField[],
    errors: string[],
    warnings: string[],
  ): Set<string> {
    const fieldIdSet = new Set<string>();
    const bindingSet = new Set<string>();
    const requiredBindings = new Set<string>();

    if (fields.length === 0) return fieldIdSet;

    for (const field of fields) {
      const fieldId = field.id?.trim();
      if (!fieldId) {
        errors.push("存在基本信息字段缺少字段ID");
      } else if (!FIELD_ID_PATTERN.test(fieldId)) {
        errors.push(`基本信息字段ID格式不合法: ${field.id}`);
      } else if (fieldIdSet.has(fieldId)) {
        errors.push(`基本信息字段ID重复: ${fieldId}`);
      }
      if (fieldId) fieldIdSet.add(fieldId);

      if (!field.label?.trim()) {
        errors.push(`基本信息字段 ${field.id || "(未命名)"} 缺少中文名称`);
      }
      if (!BASIC_FIELD_TYPES.has(field.type)) {
        errors.push(`基本信息字段 ${field.id || "(未命名)"} 类型不合法`);
      }

      const bindingPath = field.binding_path?.trim();
      if (!bindingPath) {
        errors.push(`基本信息字段 ${field.id || "(未命名)"} 缺少绑定路径`);
      } else if (
        !BASIC_FIELD_BINDING_PATHS.has(bindingPath) &&
        !/^custom\.[A-Za-z_][A-Za-z0-9_]*$/.test(bindingPath)
      ) {
        errors.push(`基本信息字段 ${field.id || "(未命名)"} 绑定路径不合法`);
      } else if (bindingSet.has(bindingPath)) {
        warnings.push(`基本信息绑定路径重复: ${bindingPath}`);
      }
      if (bindingPath) bindingSet.add(bindingPath);
      if (field.required && bindingPath) requiredBindings.add(bindingPath);

      if (
        field.type === "select" &&
        bindingPath &&
        !DYNAMIC_SELECT_BINDINGS.has(bindingPath)
      ) {
        this.validateOptions(field.id, field.options, errors, warnings);
      }
    }

    for (const bindingPath of REQUIRED_BASIC_BINDINGS) {
      if (!bindingSet.has(bindingPath)) {
        errors.push(`基本信息缺少核心字段: ${bindingPath}`);
      } else if (!requiredBindings.has(bindingPath)) {
        warnings.push(`核心基本信息字段未标记必填: ${bindingPath}`);
      }
    }

    return fieldIdSet;
  }

  private validateOptions(
    fieldId: string,
    options: Array<{ label?: string; value?: string }> | undefined,
    errors: string[],
    warnings: string[],
  ) {
    if (!options?.length) {
      warnings.push(`选择字段 ${fieldId || "(未命名)"} 未配置选项`);
      return;
    }
    const values = new Set<string>();
    for (const option of options) {
      if (!option?.label?.trim() || !option?.value?.trim()) {
        errors.push(`选择字段 ${fieldId || "(未命名)"} 存在空选项`);
        continue;
      }
      if (values.has(option.value.trim())) {
        errors.push(`选择字段 ${fieldId || "(未命名)"} 选项值重复`);
      }
      values.add(option.value.trim());
    }
  }

  private validateFormula(
    formula: QuotationFormula,
    knownIds: Set<string>,
    errors: string[],
    warnings: string[],
  ) {
    if (!formula.target_field_id?.trim()) {
      errors.push("存在公式缺少目标字段");
      return;
    }
    if (!formula.expression?.trim()) {
      errors.push(`公式 ${formula.id || "(未命名)"} 缺少表达式`);
      return;
    }

    const refs = extractIdentifiers(formula.expression);
    const missingRefs = refs.filter((ref) => !knownIds.has(ref));
    if (missingRefs.length > 0) {
      errors.push(
        `公式 ${formula.id || formula.target_field_id} 引用了不存在字段: ${missingRefs.join(", ")}`,
      );
    }
    if (refs.length === 0) {
      warnings.push(
        `公式 ${formula.id || formula.target_field_id} 未引用任何字段`,
      );
    }
  }
}
