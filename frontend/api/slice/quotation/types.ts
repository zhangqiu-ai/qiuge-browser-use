import { BaseResponse } from "../types";
import { Customer } from "../customer/types";
import { Mold } from "../mold/types";
import { Project } from "../project/types";
import { Product } from "../product/types";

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

export interface Quotation extends BaseResponse {
  quotation_number: string;
  title: string;
  status: string;
  currency: string;
  quotation_type?: string;
  plastic_type?: string;
  steel_type?: string;
  total: number;
  notes?: string;
  terms_and_conditions?: string;
  items: QuotationItem[];
  attributes?: QuotationAttributes;
  customer_id: string;
  customer?: Customer;
  molds?: Mold[];
  projects?: Project[];
  products?: Product[];
  history?: QuotationHistoryEntry[];
  exports?: QuotationExportRecord[];
  // 模具技术参数
  mold_type?: string;
  requirement_level?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
  created_by_id?: string | null;
  creator?: {
    id: string;
    username?: string | null;
    nickname?: string | null;
    employee_id?: string | null;
  } | null;
}

export interface CreateQuotationRequest {
  customer_id: string;
  title: string;
  quotation_number?: string;
  status?: string;
  currency?: string;
  quotation_type?: string;
  plastic_type?: string;
  steel_type?: string;
  total: number;
  notes?: string;
  terms_and_conditions?: string;
  items?: QuotationItem[];
  attributes?: QuotationAttributes;
  template_id?: string;
  field_values?: Record<string, string | number | null>;
  manual_total_override?: boolean;
  manual_total_reason?: string;
  mold_type?: string;
  requirement_level?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
}

export interface UpdateQuotationRequest
  extends Partial<CreateQuotationRequest> {
  id: string;
}

export interface QuotationQuery {
  page?: number;
  size?: number;
  keyword?: string;
  customer_id?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
}

export interface QuotationAttachment {
  id: string;
  file_url: string;
  file_name: string;
  file_size: number;
  file_type: string;
  object_path: string;
  uploaded_at: string;
  uploaded_by: string;
}

export type QuotationAmountUnit =
  | "yuan"
  | "hundred"
  | "thousand"
  | "ten_thousand";

export interface QuotationAttributes {
  template_id?: string;
  template_name?: string;
  template_version?: number;
  template_schema_snapshot?: QuotationTemplateSchema;
  field_values?: Record<string, string | number | null>;
  field_value_units?: Record<string, QuotationAmountUnit>;
  calculated?: Record<string, number>;
  formula_errors?: string[];
  manual_total_override?: boolean;
  manual_total_reason?: string;
  attachments?: QuotationAttachment[];
  ai_suggestion?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface QuotationHistoryEntry {
  id: string;
  quotation_id: string;
  action: string;
  summary?: string;
  actor_id?: string;
  actor?: {
    id: string;
    username?: string | null;
    nickname?: string | null;
    employee_id?: string | null;
  } | null;
  details?: Record<string, unknown>;
  created_at: string;
}

export interface QuotationExportRecord {
  id: string;
  quotation_id: string;
  export_type: "pdf" | "excel";
  file_name?: string;
  snapshot?: Record<string, unknown>;
  created_by_id?: string;
  created_at: string;
}

export interface QuotationCalculateRequest {
  template_id?: string;
  field_values?: Record<string, string | number | null>;
  items?: QuotationItem[];
  attributes?: QuotationAttributes;
  total?: number;
  manual_total_override?: boolean;
  manual_total_reason?: string;
}

export interface QuotationCalculateResponse {
  total: number;
  items: QuotationItem[];
  attributes: QuotationAttributes;
}

export interface QuotationTemplateField {
  id: string;
  label: string;
  type: "text" | "number" | "select" | "textarea" | "readonly";
  group?: string;
  unit?: string;
  amount_unit?: QuotationAmountUnit;
  required?: boolean;
  default_value?: string | number | null;
  options?: Array<{ label: string; value: string }>;
}

export type QuotationBasicFieldBindingPath =
  | "title"
  | "quotation_number"
  | "customer_id"
  | "currency"
  | "quotation_type"
  | "plastic_type"
  | "steel_type"
  | "runner_type"
  | "machine_tonnage"
  | "mold_cavity_count"
  | "product_name"
  | "product_size"
  | "product_weight"
  | "delivery_date"
  | "terms_and_conditions"
  | "notes";

export interface QuotationTemplateBasicField {
  id: string;
  label: string;
  type: "text" | "number" | "select" | "textarea" | "readonly" | "date";
  group?: string;
  binding_path?: QuotationBasicFieldBindingPath | `custom.${string}`;
  unit?: string;
  required?: boolean;
  default_value?: string | number | null;
  options?: Array<{ label: string; value: string }>;
  sort_order?: number;
}

export interface QuotationFormula {
  id: string;
  target_field_id: string;
  target_label?: string;
  expression: string;
  precision?: number;
}

export interface QuotationTemplateSchema {
  name: string;
  version: number;
  total_field_id: string;
  basic_fields?: QuotationTemplateBasicField[];
  fields: QuotationTemplateField[];
  formulas: QuotationFormula[];
}

export interface QuotationTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  module_type: string;
  template_data: {
    scope: "tenant_shared" | "user_only";
    schema: QuotationTemplateSchema;
  };
  is_system: boolean;
  is_active: boolean;
  created_by_id?: string;
  created_at: string;
  updated_at: string;
}

export interface QuotationTemplateQuery {
  page?: number;
  size?: number;
  keyword?: string;
  scope?: "tenant_shared" | "user_only";
}

export interface QuotationTemplateValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface QuotationTemplatesResponse {
  data: QuotationTemplate[];
  count: number;
}

export interface CreateQuotationTemplateRequest {
  name: string;
  description?: string;
  scope: "tenant_shared" | "user_only";
  schema: QuotationTemplateSchema;
}

export interface UpdateQuotationTemplateRequest
  extends Partial<CreateQuotationTemplateRequest> {
  is_active?: boolean;
}
