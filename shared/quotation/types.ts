export type QuotationFieldValue = string | number | null;
export type QuotationAmountUnit =
  | "yuan"
  | "hundred"
  | "thousand"
  | "ten_thousand";

export interface QuotationTemplateFieldOption {
  label: string;
  value: string;
}

export interface QuotationTemplateField {
  id: string;
  label: string;
  type: "text" | "number" | "select" | "textarea" | "readonly";
  group?: string;
  unit?: string;
  amount_unit?: QuotationAmountUnit;
  required?: boolean;
  default_value?: QuotationFieldValue;
  options?: QuotationTemplateFieldOption[];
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
  default_value?: QuotationFieldValue;
  options?: QuotationTemplateFieldOption[];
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

export interface QuotationAttributes {
  template_id?: string;
  template_name?: string;
  template_version?: number;
  template_schema_snapshot?: QuotationTemplateSchema;
  field_values?: Record<string, QuotationFieldValue>;
  field_value_units?: Record<string, QuotationAmountUnit>;
  calculated?: Record<string, number>;
  formula_errors?: string[];
  manual_total_override?: boolean;
  manual_total_reason?: string;
  attachments?: QuotationAttachment[];
  ai_suggestion?: Record<string, unknown>;
  [key: string]: unknown;
}
