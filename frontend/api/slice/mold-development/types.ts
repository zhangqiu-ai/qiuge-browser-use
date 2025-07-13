import { BaseResponse } from "../types";

export interface MoldDevelopment extends BaseResponse {
  mold_id: string;
  project_id: string;
  development_type: string;
  development_status: string;
  expected_completion_date: string;
  actual_completion_date: string | null;
  responsible_person: string;
  development_cost: number;
  technical_requirements: string;
  design_drawings: string[];
  test_reports: string[];
  quality_standards: string;
  remark: string;
}

export interface CreateMoldDevelopmentRequest {
  mold_id: string;
  project_id: string;
  development_type: string;
  development_status: string;
  expected_completion_date: string;
  responsible_person: string;
  development_cost: number;
  technical_requirements: string;
  design_drawings?: string[];
  test_reports?: string[];
  quality_standards: string;
  remark?: string;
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
  development_type?: string;
  development_status?: string;
  responsible_person?: string;
  start_date?: string;
  end_date?: string;
}
