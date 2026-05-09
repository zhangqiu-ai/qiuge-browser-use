// Job Task domain models and enums

export enum JobTaskStatus {
  IN_PROGRESS = "in_progress",
  PENDING = "pending",
  PAUSED = "paused",
  COMPLETED = "completed",
  ARCHIVED = "archived",
  DISCARDED = "discarded",
  OTHER = "other",
}

export enum ProductUpdateStatus {
  UPDATED = "updated",
  NOT_REQUIRED = "not_required",
  PENDING = "pending",
}

export enum DrawingUploadStatus {
  PENDING = "pending",
  UPLOADED = "uploaded",
}

export enum JobTaskPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  URGENT = "urgent",
}

export enum JobTaskType {
  MOLD_MODIFICATION = "mold_modification", // 改模
  NEW_MOLD = "new_mold", // 新模
  PRODUCT = "product", // 产品
  OTHER = "other", // 其它
}

export interface JobTaskImage {
  name: string;
  base64: string;
  type: string;
  size: number;
  upload_time?: string;
}

export interface JobTaskCreate {
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;
  parent_task_id?: string | null;

  title: string;
  task_content?: string | null;
  task_type?: string;
  priority?: string;
  notes?: string;
  task_level?: number;
  task_order?: number;

  accepted_at?: string;
  required_completion_at?: string;
  planned_completion_at?: string;
  actual_completion_at?: string;

  status?: string;
  images?: JobTaskImage[];
  product_update_status: string;
  drawing_upload_status?: string;
}

export interface JobTaskUpdate extends Partial<JobTaskCreate> {
  id?: string;
}

export interface JobTaskMoveRequest {
  parent_task_id?: string | null;
  new_order: number;
}
