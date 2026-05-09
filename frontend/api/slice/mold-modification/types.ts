import { BaseResponse } from "../types";
import { User } from "../user/types";

export interface Assignee {
  id: string;
  modification_id?: string;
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
  history?: MoldModificationHistory[];
}

export interface CreateMoldModificationRequest {
  mold_id: string;
  development_id?: string | null;
  modification_number?: string;
  reason_type: string;
  reason_description: string;
  modification_details?: any[];
  planned_start_date?: string;
  planned_end_date?: string;
  estimated_cost?: number;
  actual_cost?: number;
  priority?: number;
  assigned_to_id?: string;
  status?: string;
  notes?: string;
  actual_start_date?: string;
  actual_end_date?: string;
  verification_method?: string;
  verification_result?: any;
  attachments?: any[];
  technical_requirements?: string;
  quality_standards?: string;
  attributes?: Record<string, any>;
  assignees?: AssigneeInput[];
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
  development_id?: string;
  reason_type?: string;
  status?: string;
  priority?: number;
  assigned_to_id?: string;
  start_date?: string;
  end_date?: string;
}

export interface AssigneeInput {
  user_id: string;
  position_id: string;
  is_primary?: boolean;
  notes?: string;
}

export interface MoldModificationHistory extends BaseResponse {
  modification_id: string;
  action: string;
  summary: string;
  actor_id?: string | null;
  details: Record<string, any>;
}
