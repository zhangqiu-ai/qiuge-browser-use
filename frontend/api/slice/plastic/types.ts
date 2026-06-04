import { BaseResponse } from "../types";

export interface Plastic extends BaseResponse {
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
  attributes?: Record<string, any>;
  supplier_id?: string;
}

export interface CreatePlasticRequest {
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
  attributes?: Record<string, any>;
  supplier_id?: string;
}

export interface UpdatePlasticRequest extends Partial<CreatePlasticRequest> {
  id: string;
}

export interface PlasticQuery {
  page?: number;
  size?: number;
  search?: string;
  material_code?: string;
  material_name?: string;
  plastic_type?: string;
  supplier_id?: string;
  status?: string;
  is_active?: boolean;
}
