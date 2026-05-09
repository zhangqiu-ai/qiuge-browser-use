import { BaseResponse } from "../types";

export interface MoldDevelopment extends BaseResponse {
  development_number: string;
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
  project_id?: string | null;
  assigned_to_id?: string;
  history?: MoldDevelopmentHistory[];
}

export interface CreateMoldDevelopmentRequest {
  stage: string;
  mold_id: string;
  project_id?: string | null;
  status?: string;
  planned_start_date?: string;
  planned_end_date?: string;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  assigned_to_id?: string;
  progress?: number;
  delay_days?: number;
  issues?: Record<string, any>[];
  attachments?: Record<string, any>[];
  notes?: string;
  attributes?: Record<string, any>;
}

export interface UpdateMoldDevelopmentRequest
  extends Partial<CreateMoldDevelopmentRequest> {
  id: string;
}

export interface MoldDevelopmentQuery {
  page?: number;
  size?: number;
  keyword?: string;
  mold_id?: string;
  project_id?: string;
  stage?: string;
  status?: string;
  assigned_to_id?: string;
  start_date?: string;
  end_date?: string;
}

export interface MoldDevelopmentHistory extends BaseResponse {
  development_id: string;
  action: string;
  summary: string;
  actor_id?: string | null;
  details: Record<string, any>;
}
