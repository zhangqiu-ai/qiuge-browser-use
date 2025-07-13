import { BaseResponse } from "../types";

export interface Plastic extends BaseResponse {
  name: string;
  code: string;
  manufacturer: string;
  material_type: string;
  color: string;
  melt_flow_rate: number;
  density: number;
  processing_temperature: string;
  drying_temperature: string;
  drying_time: number;
  moisture_content: number;
  unit_price: number;
  supplier_id: string;
  remark: string;
}

export interface CreatePlasticRequest {
  name: string;
  code: string;
  manufacturer: string;
  material_type: string;
  color: string;
  melt_flow_rate: number;
  density: number;
  processing_temperature: string;
  drying_temperature: string;
  drying_time: number;
  moisture_content: number;
  unit_price: number;
  supplier_id: string;
  remark?: string;
}

export interface UpdatePlasticRequest extends Partial<CreatePlasticRequest> {
  id: string;
}

export interface PlasticQuery {
  page?: number;
  size?: number;
  keyword?: string;
  manufacturer?: string;
  material_type?: string;
  supplier_id?: string;
}
