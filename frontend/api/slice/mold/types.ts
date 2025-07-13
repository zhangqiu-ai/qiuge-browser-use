import { BaseResponse } from "../types";

export interface Mold extends BaseResponse {
  name: string;
  code: string;
  customer_id: string;
  product_id: string;
  cavity_number: number;
  weight: number;
  size: string;
  material: string;
  hot_runner: boolean;
  gate_type: string;
  cooling_circuit_number: number;
  ejector_type: string;
  ejector_number: number;
  status: string;
  remark: string;
}

export interface CreateMoldRequest {
  name: string;
  code: string;
  customer_id: string;
  product_id: string;
  cavity_number: number;
  weight: number;
  size: string;
  material: string;
  hot_runner: boolean;
  gate_type: string;
  cooling_circuit_number: number;
  ejector_type: string;
  ejector_number: number;
  status: string;
  remark?: string;
}

export interface UpdateMoldRequest extends Partial<CreateMoldRequest> {
  id: string;
}

export interface MoldQuery {
  page?: number;
  size?: number;
  keyword?: string;
  customer_id?: string;
  product_id?: string;
  status?: string;
}
