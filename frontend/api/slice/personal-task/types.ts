export interface PersonalTaskImage {
  name: string;
  base64: string;
  type: string;
  size: number;
  upload_time?: string;
}

export interface PersonalTask {
  id: string;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;

  accepted_at: string;
  required_completion_at?: string | null;
  planned_completion_at?: string | null;
  actual_completion_at?: string | null;

  task_content: string;
  status: string;
  images: PersonalTaskImage[];
  product_update_status: string;
  drawing_upload_status: string;

  created_at: string;
  updated_at: string;
}

export interface PersonalTaskQuery {
  page?: number;
  size?: number;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;
  status?: string;
}

export interface CreatePersonalTaskRequest {
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;

  accepted_at: string;
  required_completion_at?: string;
  planned_completion_at?: string;
  actual_completion_at?: string;

  task_content: string;
  status: string;
  images?: PersonalTaskImage[];
  product_update_status: string;
  drawing_upload_status?: string;
}

export interface UpdatePersonalTaskRequest
  extends Partial<CreatePersonalTaskRequest> {
  id: string;
}
