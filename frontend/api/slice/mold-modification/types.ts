import { BaseResponse } from "../types";
import { User } from "../user/types";

export interface Assignee {
  id: string;
  user_id: string;
  position_id: string;
  is_primary: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
  user?: User;
}

export interface MoldModification extends BaseResponse {
  modification_number: string;
  reason_type: string;
  reason_description: string;
  modification_details: any[];
  planned_start_date?: string;
  planned_end_date?: string;
  actual_start_date?: string;
  actual_end_date?: string;
  estimated_cost?: number;
  actual_cost?: number;
  status: string;
  priority: number;
  verification_method?: string;
  verification_result?: any;
  attachments?: any[];
  notes?: string;
  attributes?: any;
  mold_id: string;
  development_id?: string;
  assigned_to_id?: string;
  assignees: Assignee[];
  technical_requirements?: string;
  quality_standards?: string;
}

export interface CreateMoldModificationRequest {
  mold_id: string;
  development_id?: string;
  modification_number: string;
  reason_type: string;
  reason_description: string;
  modification_details?: any[];
  planned_start_date?: string;
  planned_end_date?: string;
  estimated_cost?: number;
  priority?: number;
  assigned_to_id?: string;
  notes?: string;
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
  reason_type?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
}
