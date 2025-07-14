import { BaseResponse } from "../types";

export interface Project extends BaseResponse {
  project_number: string;
  name: string;
  project_type: string;
  status: string;
  description?: string;
  planned_start_date?: string;
  planned_end_date?: string;
  actual_start_date?: string;
  actual_end_date?: string;
  attributes?: Record<string, any>;
  customer_id: string;
  manager_id?: string;
  quotation_id?: string;
}

export interface CreateProjectRequest {
  project_number: string;
  name: string;
  project_type: string;
  customer_id: string;
  status?: string;
  description?: string;
  planned_start_date?: string;
  planned_end_date?: string;
  manager_id?: string;
  quotation_id?: string;
  attributes?: Record<string, any>;
}

export interface UpdateProjectRequest
  extends Partial<
    Omit<CreateProjectRequest, "project_number" | "customer_id">
  > {
  id: string;
}

export interface ProjectQuery {
  page?: number;
  size?: number;
  project_number?: string;
  name?: string;
  project_type?: string;
  status?: string;
  customer_id?: string;
  manager_id?: string;
  start_date?: string;
  end_date?: string;
}
