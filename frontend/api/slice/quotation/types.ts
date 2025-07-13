import { BaseResponse } from "../types";

export interface Quotation extends BaseResponse {
  code: string;
  customer_id: string;
  product_id: string;
  quotation_date: string;
  valid_until: string;
  status: string;
  total_amount: number;
  currency: string;
  payment_terms: string;
  delivery_terms: string;
  mold_cost: number;
  unit_price: number;
  annual_quantity: number;
  material_cost: number;
  processing_cost: number;
  packaging_cost: number;
  other_costs: number;
  profit_margin: number;
  technical_requirements: string;
  quality_standards: string;
  packaging_requirements: string;
  remark: string;
}

export interface CreateQuotationRequest {
  code: string;
  customer_id: string;
  product_id: string;
  quotation_date: string;
  valid_until: string;
  status: string;
  total_amount: number;
  currency: string;
  payment_terms: string;
  delivery_terms: string;
  mold_cost: number;
  unit_price: number;
  annual_quantity: number;
  material_cost: number;
  processing_cost: number;
  packaging_cost: number;
  other_costs: number;
  profit_margin: number;
  technical_requirements: string;
  quality_standards: string;
  packaging_requirements: string;
  remark?: string;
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
  product_id?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
}
