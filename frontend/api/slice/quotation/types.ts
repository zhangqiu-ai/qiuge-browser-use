import { BaseResponse } from "../types";
import { Customer } from "../customer/types";
import { Mold } from "../mold/types";
import { Project } from "../project/types";
import { Product } from "../product/types";

export interface QuotationItem {
  material_type: string;
  material_id: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_price: number;
  description?: string;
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
  attributes?: Record<string, any>;
  customer_id: string;
  customer?: Customer;
  molds?: Mold[];
  projects?: Project[];
  products?: Product[];
  // 模具技术参数
  mold_type?: string;
  requirement_level?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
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
  attributes?: Record<string, any>;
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

export interface QuotationTemplateField {
  id: string;
  label: string;
  type: "text" | "number" | "select" | "textarea" | "readonly";
  group?: string;
  unit?: string;
  required?: boolean;
  default_value?: string | number | null;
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
