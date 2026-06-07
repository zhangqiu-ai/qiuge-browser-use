// Quotation domain models and enums
import type {
  QuotationAttributes,
  QuotationFieldValue,
  QuotationTemplateSchema,
} from "../../../shared/quotation/types";
export type {
  QuotationAttributes,
  QuotationAttachment,
  QuotationFieldValue,
  QuotationFormula,
  QuotationTemplateBasicField,
  QuotationTemplateField,
  QuotationTemplateFieldOption,
  QuotationTemplateSchema,
} from "../../../shared/quotation/types";

export const QuotationStatus = {
  DRAFT: "draft",
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  EXPIRED: "expired",
  ACCEPTED: "accepted",
  CANCELLED: "cancelled",
} as const;

export interface QuotationItem {
  id?: string;
  category?: string;
  name?: string;
  material_type?: string;
  material_id?: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_price: number;
  description?: string;
  sort_order?: number;
}

export interface QuotationTemplateData {
  scope: "tenant_shared" | "user_only";
  schema: QuotationTemplateSchema;
}

export interface Quotation {
  id: string;
  quotation_number: string;
  title: string;
  status: string;
  currency: string;
  quotation_type?: string | null;
  plastic_type?: string | null;
  steel_type?: string | null;
  total: number;
  notes?: string | null;
  terms_and_conditions?: string | null;
  items: QuotationItem[];
  attributes: QuotationAttributes;
  customer_id: string;
  mold_type?: string | null;
  requirement_level?: string | null;
  mold_life_shots?: number | null;
  runner_type?: string | null;
  gate_type?: string | null;
  gate_count?: number | null;
  hot_runner_type?: string | null;
  created_by_id?: string | null;
  creator?: {
    id: string;
    username?: string | null;
    nickname?: string | null;
    employee_id?: string | null;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface QuotationCreate {
  customer_id: string;
  title: string;
  quotation_number?: string;
  status?: string;
  currency?: string;
  quotation_type?: string | null;
  plastic_type?: string | null;
  steel_type?: string | null;
  total: number;
  notes?: string | null;
  terms_and_conditions?: string | null;
  items?: QuotationItem[];
  attributes?: QuotationAttributes;
  mold_type?: string | null;
  requirement_level?: string | null;
  mold_life_shots?: number | null;
  runner_type?: string | null;
  gate_type?: string | null;
  gate_count?: number | null;
  hot_runner_type?: string | null;
  template_id?: string;
  field_values?: Record<string, QuotationFieldValue>;
  manual_total_override?: boolean;
  manual_total_reason?: string;
}

export interface QuotationUpdate extends Partial<QuotationCreate> {
  id?: string;
}

export interface QuotationQuery {
  page?: number;
  size?: number;
  skip?: number;
  limit?: number;
  keyword?: string;
  customer_id?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
}

export interface QuotationStatsSummary {
  total_count: number;
  total_amount: number;
  avg_amount: number;
  by_status: Array<{ status: string; count: number; amount: number }>;
  by_template: Array<{
    template_id: string;
    template_name: string;
    count: number;
  }>;
}

export interface QuotationTemplateQuery {
  page?: number;
  size?: number;
  keyword?: string;
  scope?: "tenant_shared" | "user_only";
}

export interface QuotationTemplateCreate {
  name: string;
  description?: string;
  scope: "tenant_shared" | "user_only";
  schema: QuotationTemplateSchema;
}

export interface QuotationTemplateUpdate {
  name?: string;
  description?: string;
  scope?: "tenant_shared" | "user_only";
  schema?: QuotationTemplateSchema;
  is_active?: boolean;
}

export interface QuotationTemplateValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface QuotationCalculatePreviewRequest {
  template_id: string;
  field_values: Record<string, QuotationFieldValue>;
  items?: QuotationItem[];
}

export interface QuotationHistoryEntry {
  id: string;
  quotation_id: string;
  action: string;
  summary?: string | null;
  actor_id?: string | null;
  actor?: {
    id: string;
    username?: string | null;
    nickname?: string | null;
    employee_id?: string | null;
  } | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface QuotationExportRecord {
  id: string;
  quotation_id: string;
  export_type: "pdf" | "excel";
  file_name?: string | null;
  snapshot: Record<string, unknown>;
  created_by_id?: string | null;
  created_at: string;
}

export const DEFAULT_PLASTIC_MOLD_TEMPLATE: QuotationTemplateData = {
  scope: "tenant_shared",
  schema: {
    name: "塑胶模具报价标准模板",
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
        id: "quotation_number",
        label: "报价单号",
        type: "text",
        group: "商务信息",
        binding_path: "quotation_number",
        required: true,
        sort_order: 30,
      },
      {
        id: "currency",
        label: "币种",
        type: "select",
        group: "商务信息",
        binding_path: "currency",
        required: true,
        default_value: "CNY",
        sort_order: 40,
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
      {
        id: "product_weight",
        label: "产品重量",
        type: "number",
        group: "产品模具",
        binding_path: "product_weight",
        unit: "g",
        sort_order: 130,
      },
      {
        id: "runner_type",
        label: "进胶类型",
        type: "select",
        group: "产品模具",
        binding_path: "runner_type",
        sort_order: 140,
      },
      {
        id: "machine_tonnage",
        label: "机台吨位",
        type: "select",
        group: "产品模具",
        binding_path: "machine_tonnage",
        sort_order: 150,
      },
      {
        id: "quotation_type",
        label: "模具类型",
        type: "select",
        group: "产品模具",
        binding_path: "quotation_type",
        required: true,
        default_value: "plastic_mold",
        sort_order: 160,
      },
      {
        id: "plastic_type",
        label: "塑料类型",
        type: "select",
        group: "产品模具",
        binding_path: "plastic_type",
        required: true,
        sort_order: 170,
      },
      {
        id: "steel_type",
        label: "钢材类型",
        type: "select",
        group: "产品模具",
        binding_path: "steel_type",
        required: true,
        sort_order: 180,
      },
      {
        id: "mold_cavity_count",
        label: "模具穴数",
        type: "text",
        group: "产品模具",
        binding_path: "mold_cavity_count",
        unit: "穴",
        sort_order: 190,
      },
      {
        id: "delivery_date",
        label: "交期",
        type: "date",
        group: "产品模具",
        binding_path: "delivery_date",
        sort_order: 200,
      },
      {
        id: "terms_and_conditions",
        label: "条款和条件",
        type: "textarea",
        group: "备注条款",
        binding_path: "terms_and_conditions",
        sort_order: 300,
      },
      {
        id: "notes",
        label: "备注",
        type: "textarea",
        group: "备注条款",
        binding_path: "notes",
        sort_order: 310,
      },
    ],
    fields: [
      {
        id: "mold_base_cost",
        label: "模架价格",
        type: "number",
        group: "模具费用",
        required: true,
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "cavity_cost",
        label: "模仁费用",
        type: "number",
        group: "模具费用",
        required: true,
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "runner_cost",
        label: "流道费用",
        type: "number",
        group: "模具费用",
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "slide_cost",
        label: "行位费用",
        type: "number",
        group: "模具费用",
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "lifter_cost",
        label: "斜顶费用",
        type: "number",
        group: "模具费用",
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "design_hour",
        label: "设计工时",
        type: "number",
        group: "制造费用",
        default_value: 0,
      },
      {
        id: "design_rate",
        label: "设计单价",
        type: "number",
        group: "制造费用",
        amount_unit: "yuan",
        default_value: 80,
      },
      {
        id: "cnc_hour",
        label: "电脑铣加工工时",
        type: "number",
        group: "制造费用",
        default_value: 0,
      },
      {
        id: "cnc_rate",
        label: "电脑铣加工单价",
        type: "number",
        group: "制造费用",
        amount_unit: "yuan",
        default_value: 120,
      },
      {
        id: "edm_hour",
        label: "电火花加工工时",
        type: "number",
        group: "制造费用",
        default_value: 0,
      },
      {
        id: "edm_rate",
        label: "电火花加工单价",
        type: "number",
        group: "制造费用",
        amount_unit: "yuan",
        default_value: 60,
      },
      {
        id: "wire_cut_hour",
        label: "线切割加工工时",
        type: "number",
        group: "制造费用",
        default_value: 0,
      },
      {
        id: "wire_cut_rate",
        label: "线切割加工单价",
        type: "number",
        group: "制造费用",
        amount_unit: "yuan",
        default_value: 80,
      },
      {
        id: "surface_treatment_cost",
        label: "表面处理",
        type: "number",
        group: "制造费用",
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "management_fee",
        label: "管理费用",
        type: "number",
        group: "管理费用",
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "shipping_fee",
        label: "运输费用",
        type: "number",
        group: "管理费用",
        amount_unit: "thousand",
        default_value: 0,
      },
      {
        id: "tax_rate",
        label: "税率(%)",
        type: "number",
        group: "税金",
        default_value: 13,
      },
      {
        id: "profit_rate",
        label: "利润率(%)",
        type: "number",
        group: "利润",
        default_value: 15,
      },
    ],
    formulas: [
      {
        id: "f1",
        target_field_id: "material_subtotal",
        target_label: "模具费用小计",
        expression:
          "mold_base_cost + cavity_cost + runner_cost + slide_cost + lifter_cost",
        precision: 2,
      },
      {
        id: "f2",
        target_field_id: "manufacture_subtotal",
        target_label: "制造费用小计",
        expression:
          "(design_hour * design_rate) + (cnc_hour * cnc_rate) + (edm_hour * edm_rate) + (wire_cut_hour * wire_cut_rate) + surface_treatment_cost",
        precision: 2,
      },
      {
        id: "f3",
        target_field_id: "management_subtotal",
        target_label: "管理费用小计",
        expression: "management_fee + shipping_fee",
        precision: 2,
      },
      {
        id: "f4",
        target_field_id: "before_tax_total",
        target_label: "税前小计",
        expression:
          "material_subtotal + manufacture_subtotal + management_subtotal",
        precision: 2,
      },
      {
        id: "f5",
        target_field_id: "tax_amount",
        target_label: "税金",
        expression: "before_tax_total * (tax_rate / 100)",
        precision: 2,
      },
      {
        id: "f6",
        target_field_id: "profit_amount",
        target_label: "利润",
        expression: "before_tax_total * (profit_rate / 100)",
        precision: 2,
      },
      {
        id: "f7",
        target_field_id: "final_quote",
        target_label: "最终报价",
        expression:
          "before_tax_total + tax_amount + profit_amount + items_subtotal",
        precision: 2,
      },
    ],
  },
};
