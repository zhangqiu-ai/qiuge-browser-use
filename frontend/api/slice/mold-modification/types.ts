import { BaseResponse } from "../types";

export interface MoldModification extends BaseResponse {
  mold_id: string;
  modification_type: string;
  modification_reason: string;
  modification_status: string;
  expected_completion_date: string;
  actual_completion_date: string | null;
  responsible_person: string;
  modification_cost: number;
  technical_requirements: string;
  design_changes: string[];
  test_reports: string[];
  quality_standards: string;
  remark: string;
}

export interface CreateMoldModificationRequest {
  mold_id: string;
  modification_type: string;
  modification_reason: string;
  modification_status: string;
  expected_completion_date: string;
  responsible_person: string;
  modification_cost: number;
  technical_requirements: string;
  design_changes?: string[];
  test_reports?: string[];
  quality_standards: string;
  remark?: string;
}

export interface UpdateMoldModificationRequest
  extends Partial<CreateMoldModificationRequest> {
  id: string;
}

export interface MoldModificationQuery {
  page?: number;
  size?: number;
  keyword?: string;
  mold_id?: string;
  modification_type?: string;
  modification_status?: string;
  responsible_person?: string;
  start_date?: string;
  end_date?: string;
}
