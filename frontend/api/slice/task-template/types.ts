/**
 * 任务模板类型定义
 */
export interface TaskTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  module_type: string;
  template_data: Record<string, any>;
  is_system: boolean;
  is_active: boolean;
  created_by_id?: string;
  created_at: string;
  updated_at: string;
}

/**
 * 创建任务模板请求
 */
export interface TaskTemplateCreate {
  name: string;
  description?: string;
  category: string;
  module_type: string;
  template_data: Record<string, any>;
}

/**
 * 更新任务模板请求
 */
export interface TaskTemplateUpdate {
  name?: string;
  description?: string;
  category?: string;
  template_data?: Record<string, any>;
  is_active?: boolean;
}

/**
 * 任务模板查询参数
 */
export interface TaskTemplateQuery {
  page?: number;
  size?: number;
  category?: string;
  module_type?: string;
  is_system?: boolean;
  is_active?: boolean;
  search?: string;
}

/**
 * 任务模板列表响应
 */
export interface TaskTemplatesResponse {
  data: TaskTemplate[];
  count: number;
}

/**
 * 恢复默认模板请求
 */
export interface RestoreDefaultTemplatesRequest {
  module_type: string;
  confirm: boolean;
}

/**
 * 模板分类常量
 */
export const TEMPLATE_CATEGORIES = {
  MOLD_DESIGN: "模具设计",
  PRODUCT_DESIGN: "产品设计",
  PROJECT_MANAGEMENT: "项目管理",
  QUALITY_CONTROL: "质量控制",
} as const;

/**
 * 模块类型常量
 */
export const MODULE_TYPES = {
  JOB_TASK: "job_task",
  PROJECT: "project",
  MOLD: "mold",
  PRODUCT: "product",
} as const;

/**
 * 任务模板数据接口（用于前端硬编码的默认模板）
 */
export interface JobTaskTemplateData {
  title?: string;
  task_content?: string;
  priority?: string;
  notes?: string;
  status?: string;
  product_update_status?: string;
  drawing_upload_status?: string;
}

/**
 * 前端简化的fallback模板（仅在后端API完全失败时使用）
 */
export const FALLBACK_TASK_TEMPLATES: Array<
  Omit<TaskTemplate, "id" | "created_by_id" | "created_at" | "updated_at">
> = [
  {
    name: "通用任务模板",
    description: "通用任务模板",
    category: TEMPLATE_CATEGORIES.MOLD_DESIGN,
    module_type: MODULE_TYPES.JOB_TASK,
    template_data: {
      title: "任务标题",
      task_content: "任务内容描述",
      priority: "medium",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
];
