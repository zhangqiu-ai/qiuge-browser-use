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
