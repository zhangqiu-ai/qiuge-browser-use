// Product Style domain models

export interface ProductStyle {
  id: string;
  style_name: string;
  style_code: string;
  description?: string | null;
  year?: number | null;
  category?: string | null;
  cover_image?: string | null;
  images?: string[];
  attributes: Record<string, any>;
  is_active: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  items?: ProductStyleItem[];
}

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

export interface ProductStyleCreate {
  style_name: string;
  style_code: string;
  description?: string | null;
  year?: number | null;
  category?: string | null;
  cover_image?: string | null;
  images?: string[];
  attributes?: Record<string, any>;
  is_active?: boolean;
}

export interface ProductStyleUpdate extends Partial<ProductStyleCreate> {
  id?: string;
}

export interface ProductStyleItemCreate {
  style_id: string;
  product_id: string;
  versions?: string[] | null;
  sort_order?: number;
  is_primary?: boolean;
  quantity?: number | null;
  notes?: string | null;
}

export interface ProductStyleItemUpdate
  extends Partial<ProductStyleItemCreate> {
  id?: string;
}

export interface ProductStyleQuery {
  skip?: number;
  limit?: number;
  style_code?: string;
  year?: number;
  category?: string;
  is_active?: boolean;
}
