import { BaseResponse } from "../types";

export interface Steel extends BaseResponse {
  material_code: string;
  material_name: string;
  steel_type?: string;
  density?: number;
  material_standard?: string;
  surface_treatment?: string;
  unit_price?: number;
  status?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  supplier_id?: string;
  attributes: Record<string, any>;
}

export interface SteelCreate {
  material_code: string;
  material_name: string;
  steel_type?: string;
  density?: number;
  material_standard?: string;
  surface_treatment?: string;
  unit_price?: number;
  status?: string;
  notes?: string;
  is_active?: boolean;
  supplier_id?: string;
  attributes?: Record<string, any>;
}

export interface SteelUpdate extends Partial<SteelCreate> {}

export interface SteelQuery {
  skip?: number;
  limit?: number;
  search?: string;
  steel_type?: string;
  status?: string;
  supplier_id?: string;
  is_active?: boolean;
}

export interface SteelType {
  value: string;
  label: string;
}

export interface SteelStatus {
  value: string;
  label: string;
}
