import type { QuotationFormula, QuotationTemplateSchema } from "./types";

type TokenType =
  | "number"
  | "identifier"
  | "string"
  | "operator"
  | "lparen"
  | "rparen"
  | "comma"
  | "eof";

interface Token {
  type: TokenType;
  value: string;
}

interface EvalContext {
  values: Record<string, number | string | null>;
  sections: Record<string, number>;
}

const OPERATOR_PRECEDENCE: Record<string, number> = {
  "==": 1,
  "!=": 1,
  ">": 1,
  "<": 1,
  ">=": 1,
  "<=": 1,
  "+": 2,
  "-": 2,
  "*": 3,
  "/": 3,
};

const asNumber = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const roundTo = (value: number, precision = 2): number => {
  const p = Math.max(0, Math.min(8, precision));
  const factor = 10 ** p;
  return Math.round(value * factor) / factor;
};

class Parser {
  private tokens: Token[];
  private cursor = 0;
  private ctx: EvalContext;

  constructor(tokens: Token[], ctx: EvalContext) {
    this.tokens = tokens;
    this.ctx = ctx;
  }

  parse(): number | string {
    const value = this.parseExpression();
    const token = this.peek();
    if (token.type !== "eof") {
      throw new Error(`表达式存在多余内容: ${token.value}`);
    }
    return value;
  }

  parseExpression(): number | string {
    return this.parseComparison();
  }

  private peek(): Token {
    return this.tokens[this.cursor];
  }

  private consume(): Token {
    const token = this.tokens[this.cursor];
    this.cursor += 1;
    return token;
  }

  private match(type: TokenType, value?: string): boolean {
    const token = this.peek();
    if (token.type !== type) return false;
    if (value !== undefined && token.value !== value) return false;
    this.consume();
    return true;
  }

  private parseComparison(): number | string {
    let left = this.parseAdditive();
    let token = this.peek();
    while (
      token.type === "operator" &&
      ["==", "!=", ">", "<", ">=", "<="].includes(token.value)
    ) {
      this.consume();
      const right = this.parseAdditive();
      const leftNum = asNumber(left);
      const rightNum = asNumber(right);
      switch (token.value) {
        case "==":
          left = leftNum === rightNum ? 1 : 0;
          break;
        case "!=":
          left = leftNum !== rightNum ? 1 : 0;
          break;
        case ">":
          left = leftNum > rightNum ? 1 : 0;
          break;
        case "<":
          left = leftNum < rightNum ? 1 : 0;
          break;
        case ">=":
          left = leftNum >= rightNum ? 1 : 0;
          break;
        case "<=":
          left = leftNum <= rightNum ? 1 : 0;
          break;
        default:
          break;
      }
      token = this.peek();
    }
    return left;
  }

  private parseAdditive(): number | string {
    let left = this.parseMultiplicative();
    let token = this.peek();
    while (token.type === "operator" && ["+", "-"].includes(token.value)) {
      this.consume();
      const right = this.parseMultiplicative();
      left = token.value === "+" ? asNumber(left) + asNumber(right) : asNumber(left) - asNumber(right);
      token = this.peek();
    }
    return left;
  }

  private parseMultiplicative(): number | string {
    let left = this.parseUnary();
    let token = this.peek();
    while (token.type === "operator" && ["*", "/"].includes(token.value)) {
      this.consume();
      const right = this.parseUnary();
      if (token.value === "*") left = asNumber(left) * asNumber(right);
      if (token.value === "/")
        left = asNumber(right) === 0 ? 0 : asNumber(left) / asNumber(right);
      token = this.peek();
    }
    return left;
  }

  private parseUnary(): number | string {
    const token = this.peek();
    if (
      token.type === "operator" &&
      (token.value === "+" || token.value === "-")
    ) {
      this.consume();
      const value = asNumber(this.parseUnary());
      return token.value === "-" ? -value : value;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number | string {
    const token = this.peek();
    if (token.type === "number") {
      this.consume();
      return Number(token.value);
    }
    if (token.type === "string") {
      this.consume();
      return token.value;
    }
    if (token.type === "identifier") {
      this.consume();
      if (this.match("lparen")) {
        const args: Array<number | string> = [];
        if (!this.match("rparen")) {
          do {
            args.push(this.parseExpression());
          } while (this.match("comma"));
          if (!this.match("rparen")) throw new Error("函数参数缺少右括号");
        }
        return this.callFunction(token.value, args);
      }
      const sourceValue = this.ctx.values[token.value];
      if (sourceValue === undefined) throw new Error(`未知字段: ${token.value}`);
      return sourceValue ?? 0;
    }
    if (this.match("lparen")) {
      const value = this.parseExpression();
      if (!this.match("rparen")) throw new Error("表达式缺少右括号");
      return value;
    }
    throw new Error(`无法解析 token: ${token.value}`);
  }

  private callFunction(
    functionName: string,
    args: Array<number | string>,
  ): number | string {
    const name = functionName.toUpperCase();
    if (name === "IF") {
      return asNumber(args[0]) !== 0 ? (args[1] ?? 0) : (args[2] ?? 0);
    }
    if (name === "ROUND") {
      return roundTo(asNumber(args[0] ?? 0), asNumber(args[1] ?? 2));
    }
    if (name === "SUM") {
      return args.reduce<number>((acc, item) => acc + asNumber(item), 0);
    }
    if (name === "SUM_SECTION") {
      return this.ctx.sections[String(args[0] ?? "")] ?? 0;
    }
    throw new Error(`不支持的函数: ${functionName}`);
  }
}

const tokenize = (expression: string): Token[] => {
  const tokens: Token[] = [];
  const source = expression.trim();
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = ch;
      i += 1;
      while (i < source.length && /[0-9.]/.test(source[i])) {
        num += source[i];
        i += 1;
      }
      if (!Number.isFinite(Number(num))) {
        throw new Error(`非法数字: ${num}`);
      }
      tokens.push({ type: "number", value: num });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let identifier = ch;
      i += 1;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
        identifier += source[i];
        i += 1;
      }
      tokens.push({ type: "identifier", value: identifier });
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let text = "";
      while (i < source.length && source[i] !== quote) {
        text += source[i];
        i += 1;
      }
      if (source[i] !== quote) throw new Error("字符串引号未闭合");
      i += 1;
      tokens.push({ type: "string", value: text });
      continue;
    }
    const twoChar = source.slice(i, i + 2);
    if (OPERATOR_PRECEDENCE[twoChar] !== undefined) {
      tokens.push({ type: "operator", value: twoChar });
      i += 2;
      continue;
    }
    if (["+", "-", "*", "/", ">", "<"].includes(ch)) {
      tokens.push({ type: "operator", value: ch });
      i += 1;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "lparen", value: ch });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen", value: ch });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma", value: ch });
      i += 1;
      continue;
    }
    throw new Error(`非法字符: ${ch}`);
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
};

const evaluateExpression = (expression: string, ctx: EvalContext): number => {
  const parser = new Parser(tokenize(expression), ctx);
  return asNumber(parser.parse());
};

export const evaluateQuotationFormulas = (params: {
  schema: QuotationTemplateSchema;
  fieldValues: Record<string, string | number | null>;
  itemSubtotal?: number;
}): { calculated: Record<string, number>; errors: string[] } => {
  const { schema, fieldValues, itemSubtotal = 0 } = params;
  const errors: string[] = [];
  const calculated: Record<string, number> = {};
  const contextValues: Record<string, number | string | null> = {
    ...fieldValues,
    items_subtotal: itemSubtotal,
  };
  const sectionTotals: Record<string, number> = {};

  for (const field of schema.fields) {
    if (
      contextValues[field.id] === undefined &&
      field.default_value !== undefined
    ) {
      contextValues[field.id] = field.default_value ?? 0;
    }
    if (field.group && field.type === "number") {
      sectionTotals[field.group] =
        (sectionTotals[field.group] || 0) +
        asNumber(contextValues[field.id] ?? field.default_value ?? 0);
    }
  }

  const pending = [...schema.formulas];
  let guard = Math.max(1, pending.length * 3);
  while (pending.length > 0 && guard > 0) {
    guard -= 1;
    const formula = pending.shift() as QuotationFormula;
    try {
      const rawResult = evaluateExpression(formula.expression, {
        values: contextValues,
        sections: sectionTotals,
      });
      const result = roundTo(rawResult, formula.precision ?? 2);
      calculated[formula.target_field_id] = result;
      contextValues[formula.target_field_id] = result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.startsWith("未知字段")) {
        pending.push(formula);
      } else {
        errors.push(`${formula.target_field_id}: ${message}`);
      }
    }
  }

  for (const unresolved of pending) {
    errors.push(`${unresolved.target_field_id}: 依赖字段未就绪`);
  }

  return { calculated, errors };
};
