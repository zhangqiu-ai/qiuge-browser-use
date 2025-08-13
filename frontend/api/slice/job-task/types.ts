export interface JobTaskImage {
  name: string;
  base64: string;
  type: string;
  size: number;
  upload_time?: string;
}

export interface JobTask {
  id: string;
  created_by_id?: string;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;

  title: string;
  task_content: string;
  priority: string;
  notes?: string | null;

  accepted_at?: string | null;
  required_completion_at?: string | null;
  planned_completion_at?: string | null;
  actual_completion_at?: string | null;

  status: string;
  images: JobTaskImage[];
  product_update_status: string;
  drawing_upload_status: string;

  created_at: string;
  updated_at: string;
}

export interface JobTaskQuery {
  page?: number;
  size?: number;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;
  status?: string;
}

export interface CreateJobTaskRequest {
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;

  title: string;
  task_content: string;
  priority?: string;
  notes?: string;

  accepted_at: string;
  required_completion_at?: string;
  planned_completion_at?: string;
  actual_completion_at?: string;

  status: string;
  images?: JobTaskImage[];
  product_update_status: string;
  drawing_upload_status?: string;
}

export interface UpdateJobTaskRequest extends Partial<CreateJobTaskRequest> {
  id: string;
}
