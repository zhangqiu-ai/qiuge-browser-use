// Product domain models and enums

export const ProductStatus = {
  PLANNING: "planning", // 规划中
  IN_DEVELOPMENT: "in_development", // 开发中
  TRIAL_PRODUCTION: "trial_production", // 试产中
  MASS_PRODUCTION: "mass_production", // 量产中
  DISCONTINUED: "discontinued", // 已停产
} as const;

export interface Product {
  id: string;
  product_number: string;
  product_name: string;
  product_type: string;
  customer_id: string;
  quotation_id?: string | null;
  mold_id?: string | null;
  plastic_id?: string | null;
  images?: any[]; // Json array
  specifications: Record<string, any>;
  technical_parameters: Record<string, any>;
  packaging_info: Record<string, any>;
  quality_requirements?: string | null;
  production_cycle?: number | null;
  min_order_quantity?: number | null;
  annual_demand?: number | null;
  unit_cost?: number | null;
  target_price?: number | null;
  design_files: Record<string, any>[];
  status: string;
  is_active: boolean;
  notes?: string | null;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ProductCreate {
  product_number: string;
  product_name: string;
  product_type: string;
  customer_id: string;
  quotation_id?: string | null;
  mold_id?: string | null;
  plastic_id?: string | null;
  images?: any[]; // Json array
  specifications?: Record<string, any>;
  technical_parameters?: Record<string, any>;
  packaging_info?: Record<string, any>;
  quality_requirements?: string | null;
  production_cycle?: number | null;
  min_order_quantity?: number | null;
  annual_demand?: number | null;
  unit_cost?: number | null;
  target_price?: number | null;
  design_files?: Record<string, any>[];
  status?: string;
  is_active?: boolean;
  notes?: string | null;
  attributes?: Record<string, any>;
}

export interface ProductUpdate extends Partial<ProductCreate> {
  id?: string;
}

export interface ProductQuery {
  skip?: number;
  limit?: number;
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

// Version management interfaces
export interface ProductVersion {
  id: string;
  product_id: string;
  version: string;
  revision: number;
  change_type?: string;
  change_description?: string;
  changed_fields: string[];
  snapshot_data: any;
  created_by?: string;
  created_at: string;
}

export interface CreateVersionParams {
  change_description?: string;
  change_type?: string;
}
