import { BaseResponse } from "../types";

export interface MoldImage {
  name: string;
  base64?: string;
  url?: string;
  path?: string;
  type: string;
  size: number;
  upload_time?: string;
}

export interface Mold extends BaseResponse {
  mold_name: string;
  mold_number: string;
  mold_year: number;
  mold_type?: string;
  requirement_level?: string;
  customer_id: string;
  quotation_id?: string;
  steel_id?: string;
  plastic_id?: string;
  project_start_date?: string;
  planned_delivery_date?: string;
  actual_delivery_date?: string;
  mold_transfer_date?: string;
  cavity_number?: string;
  mold_size?: string;
  mold_material?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
  status: string;
  location?: string;
  maintenance_cycle?: number;
  last_maintenance_date?: string;
  technical_requirements?: string;
  design_files?: any[];
  estimated_cost?: number;
  actual_cost?: number;
  shared_info?: string;
  notes?: string;
  is_active?: boolean;
  attributes?: Record<string, any>;
  image_data?: string; // 向后兼容：单张图片（base64字符串）
  images?: MoldImage[]; // 新增：多张图片数组
  current_version?: string; // 当前版本号
  revision?: number; // 修订号
}

export interface CreateMoldRequest {
  mold_name: string;
  mold_number: string;
  mold_year?: number;
  mold_type?: string;
  requirement_level?: string;
  customer_id: string;
  quotation_id?: string;
  steel_id?: string;
  plastic_id?: string;
  project_start_date?: string;
  planned_delivery_date?: string;
  actual_delivery_date?: string;
  mold_transfer_date?: string;
  cavity_number?: string;
  mold_size?: string;
  mold_material?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
  status?: string;
  location?: string;
  maintenance_cycle?: number;
  last_maintenance_date?: string;
  technical_requirements?: string;
  design_files?: any[];
  estimated_cost?: number;
  actual_cost?: number;
  shared_info?: string;
  notes?: string;
  is_active?: boolean;
  attributes?: Record<string, any>;
  image_data?: string; // 向后兼容：单张图片（base64字符串）
  images?: MoldImage[]; // 新增：多张图片数组
}

export interface UpdateMoldRequest extends Partial<CreateMoldRequest> {
  id: string;
}

export interface MoldQuery {
  page?: number;
  size?: number;
  q?: string;
  search?: string;
  customer_id?: string;
  quotation_id?: string;
  steel_id?: string;
  plastic_id?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  requirement_level?: string;
}
