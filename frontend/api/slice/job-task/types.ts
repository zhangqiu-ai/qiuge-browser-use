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

  // 父子任务层级字段
  parent_task_id?: string | null;
  task_level: number;
  task_order: number;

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

  // 可选的子任务列表（用于树形结构）
  sub_tasks?: JobTask[];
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
  parent_task_id?: string | null;

  title: string;
  task_content: string;
  priority?: string;
  notes?: string;
  task_level?: number;
  task_order?: number;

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

// 任务移动请求
export interface JobTaskMoveRequest {
  parent_task_id?: string | null;
  new_order: number;
}

// 树形结构的任务列表响应
export interface JobTaskTreeResponse {
  data: JobTask[];
  count: number;
}

// 任务层级展示相关的工具类型
export interface TaskHierarchyItem extends JobTask {
  isExpanded?: boolean; // 是否展开子任务
  hasChildren?: boolean; // 是否有子任务
}
