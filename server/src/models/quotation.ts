// Quotation domain models and enums

export const QuotationStatus = {
  DRAFT: "draft", // 草稿
  PENDING: "pending", // 待审核
  APPROVED: "approved", // 已审核
  REJECTED: "rejected", // 已拒绝
  EXPIRED: "expired", // 已过期
  ACCEPTED: "accepted", // 客户已接受
  CANCELLED: "cancelled", // 已取消
} as const;

export interface QuotationItem {
  material_type: string;
  material_id: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_price: number;
  description?: string;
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
  attributes: Record<string, any>;
  customer_id: string;
  // 模具技术参数
  mold_type?: string | null;
  requirement_level?: string | null;
  mold_life_shots?: number | null;
  runner_type?: string | null;
  gate_type?: string | null;
  gate_count?: number | null;
  hot_runner_type?: string | null;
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
  attributes?: Record<string, any>;
  // 模具技术参数
  mold_type?: string | null;
  requirement_level?: string | null;
  mold_life_shots?: number | null;
  runner_type?: string | null;
  gate_type?: string | null;
  gate_count?: number | null;
  hot_runner_type?: string | null;
}

export interface QuotationUpdate extends Partial<QuotationCreate> {
  id?: string;
}

export interface QuotationQuery {
  skip?: number;
  limit?: number;
  keyword?: string;
  customer_id?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
}
