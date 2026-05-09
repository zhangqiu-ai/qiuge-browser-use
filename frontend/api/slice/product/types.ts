import { BaseResponse } from "../types";

export interface ProductImage {
  name: string;
  base64: string;
  type: string;
  size: number;
  upload_time?: string;
}

export interface Product extends BaseResponse {
  product_number: string;
  product_name: string;
  product_type: string;
  specifications: Record<string, any>;
  technical_parameters: Record<string, any>;
  packaging_info: Record<string, any>;
  quality_requirements?: string;
  production_cycle?: number;
  min_order_quantity?: number;
  annual_demand?: number;
  unit_cost?: number;
  target_price?: number;
  design_files: Record<string, any>[];
  status: string;
  is_active: boolean;
  notes?: string;
  attributes?: Record<string, any>;
  customer_id: string;
  quotation_id?: string;
  mold_id?: string | null;
  plastic_id?: string;
  image_data?: string; // 向后兼容：单张图片（base64字符串）
  images?: ProductImage[]; // 新增：多张图片数组
  current_version?: string; // 当前版本号
  revision?: number; // 修订号
}

export interface CreateProductRequest {
  product_number: string;
  product_name: string;
  product_type: string;
  specifications?: Record<string, any>;
  technical_parameters?: Record<string, any>;
  packaging_info?: Record<string, any>;
  quality_requirements?: string;
  production_cycle?: number;
  min_order_quantity?: number;
  annual_demand?: number;
  unit_cost?: number;
  target_price?: number;
  design_files?: Record<string, any>[];
  status?: string;
  is_active?: boolean;
  notes?: string;
  attributes?: Record<string, any>;
  customer_id: string;
  quotation_id?: string;
  mold_id?: string | null;
  plastic_id?: string;
  image_data?: string; // 向后兼容：单张图片（base64字符串）
  images?: ProductImage[]; // 新增：多张图片数组
}

export interface UpdateProductRequest extends Partial<CreateProductRequest> {
  id: string;
  mold_id?: string | null;
}

export interface ProductQuery {
  page?: number;
  size?: number;
  search?: string;
  product_number?: string;
  product_name?: string;
  product_type?: string;
  customer_id?: string;
  quotation_id?: string;
  mold_id?: string;
  plastic_id?: string;
  status?: string;
  is_active?: boolean;
}
