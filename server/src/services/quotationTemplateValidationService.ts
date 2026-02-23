import type {
  QuotationFormula,
  QuotationTemplateSchema,
  QuotationTemplateValidationResult,
} from "../models/quotation";

const RESERVED_FUNCTION_NAMES = new Set(["IF", "ROUND", "SUM", "SUM_SECTION"]);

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
    const formulas = schema.formulas || [];
    if (fields.length === 0) {
      errors.push("请至少配置一个字段");
    }

    const fieldIdSet = new Set<string>();
    const fieldLabelSet = new Set<string>();
    for (const field of fields) {
      if (!field.id?.trim()) {
        errors.push("存在字段缺少字段ID");
      }
      if (!field.label?.trim()) {
        errors.push(`字段 ${field.id || "(未命名)"} 缺少中文名称`);
      }
      if (fieldIdSet.has(field.id)) {
        errors.push(`字段ID重复: ${field.id}`);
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
    const knownIds = new Set<string>([...fieldIdSet, ...formulaTargetSet]);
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
