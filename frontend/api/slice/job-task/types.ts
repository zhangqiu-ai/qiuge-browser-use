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
  task_type: string;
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
  show_archived?: boolean | null;
  search?: string;
}

export interface CreateJobTaskRequest {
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

export interface JobTaskCardBoardBuckets {
  today: string[];
  tomorrow: string[];
  dayAfterTomorrow: string[];
  pool: string[];
}

export interface JobTaskCardBoardState {
  version: 1;
  referenceDate?: string;
  updatedAt?: string;
  buckets: JobTaskCardBoardBuckets;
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

// 任务模板相关类型定义
export interface JobTaskTemplate {
  id: string;
  name: string; // 模板名称
  description?: string; // 模板描述
  category: string; // 模板分类（模具设计、产品设计等）

  // 模板字段（参考CreateJobTaskRequest，但都是可选的）
  title?: string;
  task_content?: string;
  priority?: string;
  notes?: string;

  // 预设的状态和更新状态
  status?: string;
  product_update_status?: string;
  drawing_upload_status?: string;

  // 是否为系统内置模板
  is_system: boolean;

  // 创建和更新时间
  created_at: string;
  updated_at: string;
}

export interface CreateJobTaskTemplateRequest {
  name: string;
  description?: string;
  category: string;
  title?: string;
  task_content?: string;
  priority?: string;
  notes?: string;
  status?: string;
  product_update_status?: string;
  drawing_upload_status?: string;
  is_system?: boolean;
}

export interface UpdateJobTaskTemplateRequest
  extends Partial<CreateJobTaskTemplateRequest> {
  id: string;
}

export interface JobTaskTemplateQuery {
  page?: number;
  size?: number;
  category?: string;
  is_system?: boolean;
}

// 从模板创建任务的请求
export interface CreateJobTaskFromTemplateRequest {
  template_id: string;
  // 可以覆盖模板中的字段
  title?: string;
  task_content?: string;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;
  parent_task_id?: string | null;
  accepted_at?: string;
  required_completion_at?: string;
  planned_completion_at?: string;
}

// 批量更新任务请求
export interface BatchUpdateJobTaskRequest {
  ids: string[];
  updates: {
    status?: string;
    priority?: string;
    assigned_to_id?: string | null;
    task_type?: string;
    product_update_status?: string;
    drawing_upload_status?: string;
  };
}

// 批量更新响应
export interface BatchUpdateJobTaskResponse {
  success: boolean;
  updated_count: number;
  message: string;
}
