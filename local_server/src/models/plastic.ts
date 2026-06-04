// Plastic domain models and enums

export interface Plastic {
  id: string;
  material_code: string;
  material_name: string;
  plastic_type?: string;
  density?: number;
  material_standard?: string;
  color?: string;
  unit_price?: number;
  status?: string;
  notes?: string;
  is_active: boolean;
  supplier_id?: string;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface PlasticCreate {
  material_code: string;
  material_name: string;
  plastic_type?: string;
  density?: number;
  material_standard?: string;
  color?: string;
  unit_price?: number;
  status?: string;
  notes?: string;
  is_active?: boolean;
  supplier_id?: string;
  attributes?: Record<string, any>;
}

export interface PlasticUpdate extends Partial<PlasticCreate> {
  id?: string;
}

export interface PlasticQuery {
  skip?: number;
  limit?: number;
  search?: string;
  material_code?: string;
  material_name?: string;
  plastic_type?: string;
  supplier_id?: string;
  status?: string;
  is_active?: boolean;
}
