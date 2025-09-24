import { BaseResponse } from "../types";

export interface MoldDevelopment extends BaseResponse {
  stage: string;
  status: string;
  planned_start_date?: string;
  planned_end_date?: string;
  actual_start_date?: string;
  actual_end_date?: string;
  progress: number;
  delay_days: number;
  issues: Record<string, any>[];
  attachments: Record<string, any>[];
  notes?: string;
  attributes?: Record<string, any>;
  mold_id: string;
  project_id: string;
  assigned_to_id?: string;
}

export interface CreateMoldDevelopmentRequest {
  stage: string;
  mold_id: string;
  project_id: string;
  status?: string;
  planned_start_date?: string;
  planned_end_date?: string;
  assigned_to_id?: string;
  notes?: string;
}

export interface UpdateMoldDevelopmentRequest
  extends Partial<CreateMoldDevelopmentRequest> {
  id: string;
}

export interface MoldDevelopmentQuery {
  page?: number;
  size?: number;
  mold_id?: string;
  project_id?: string;
  stage?: string;
  status?: string;
  assigned_to_id?: string;
  start_date?: string;
  end_date?: string;
}
