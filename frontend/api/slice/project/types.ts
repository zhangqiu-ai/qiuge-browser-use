import { BaseResponse } from "../types";

export interface Project extends BaseResponse {
  name: string;
  code: string;
  customer_id: string;
  product_id: string;
  project_type: string;
  project_status: string;
  start_date: string;
  expected_end_date: string;
  actual_end_date: string | null;
  project_manager: string;
  team_members: string[];
  budget: number;
  actual_cost: number;
  technical_requirements: string;
  quality_standards: string;
  milestones: string[];
  risks: string[];
  remark: string;
}

export interface CreateProjectRequest {
  name: string;
  code: string;
  customer_id: string;
  product_id: string;
  project_type: string;
  project_status: string;
  start_date: string;
  expected_end_date: string;
  project_manager: string;
  team_members: string[];
  budget: number;
  technical_requirements: string;
  quality_standards: string;
  milestones?: string[];
  risks?: string[];
  remark?: string;
}

export interface UpdateProjectRequest extends Partial<CreateProjectRequest> {
  id: string;
}

export interface ProjectQuery {
  page?: number;
  size?: number;
  keyword?: string;
  customer_id?: string;
  product_id?: string;
  project_type?: string;
  project_status?: string;
  project_manager?: string;
  start_date?: string;
  end_date?: string;
}
