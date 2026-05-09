import { BaseResponse } from "../types";

export interface ProductStyleItem {
  id: string;
  style_id: string;
  product_id: string;
  versions?: string[] | null;
  sort_order: number;
  is_primary: boolean;
  quantity?: number | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductStyle extends BaseResponse {
  style_name: string;
  style_code: string;
  description?: string | null;
  year?: number | null;
  category?: string | null;
  cover_image?: string | null;
  images?: string[];
  attributes?: Record<string, any>;
  is_active: boolean;
  is_deleted: boolean;
  items?: ProductStyleItem[];
}

export interface CreateProductStyleRequest {
  style_name: string;
  style_code: string;
  description?: string;
  year?: number;
  category?: string;
  cover_image?: string;
  images?: string[];
  attributes?: Record<string, any>;
  is_active?: boolean;
}

export interface UpdateProductStyleRequest
  extends Partial<CreateProductStyleRequest> {
  id: string;
}

export interface ProductStyleQuery {
  page?: number;
  size?: number;
  style_code?: string;
  year?: number;
  category?: string;
  is_active?: boolean;
}

export interface AddProductsToStyleRequest {
  products: {
    product_id: string;
    versions?: string[];
    sort_order?: number;
    is_primary?: boolean;
    quantity?: number;
    notes?: string;
  }[];
}

export interface UpdateProductInStyleRequest {
  versions?: string[];
  sort_order?: number;
  is_primary?: boolean;
  quantity?: number;
  notes?: string;
}
