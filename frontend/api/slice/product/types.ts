import { BaseResponse } from "../types";

export interface Product extends BaseResponse {
  name: string;
  code: string;
  customer_id: string;
  category: string;
  specifications: string;
  material_requirements: string;
  quality_standards: string;
  packaging_requirements: string;
  unit_price: number;
  annual_demand: number;
  status: string;
  technical_drawings: string[];
  remark: string;
}

export interface CreateProductRequest {
  name: string;
  code: string;
  customer_id: string;
  category: string;
  specifications: string;
  material_requirements: string;
  quality_standards: string;
  packaging_requirements: string;
  unit_price: number;
  annual_demand: number;
  status: string;
  technical_drawings?: string[];
  remark?: string;
}

export interface UpdateProductRequest extends Partial<CreateProductRequest> {
  id: string;
}

export interface ProductQuery {
  page?: number;
  size?: number;
  keyword?: string;
  customer_id?: string;
  category?: string;
  status?: string;
}
