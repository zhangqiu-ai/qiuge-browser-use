// Task Template domain models and constants

export interface TaskTemplateBase {
  name: string;
  description?: string;
  category: string;
  module_type: string;
  template_data: Record<string, any>;
  is_system: boolean;
  is_active: boolean;
}

export interface TaskTemplateCreate
  extends Omit<TaskTemplateBase, "is_system" | "is_active"> {
  // create allows client to omit system/active; backend sets defaults
}

export interface TaskTemplateUpdate {
  name?: string;
  description?: string;
  category?: string;
  template_data?: Record<string, any>;
  is_active?: boolean;
}

export interface TaskTemplate extends TaskTemplateBase {
  id: string;
  created_by_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskTemplatesResponse {
  data: TaskTemplate[];
  count: number;
}

export interface TaskTemplateQuery {
  page?: number;
  size?: number;
  category?: string;
  module_type?: string;
  is_system?: boolean;
  is_active?: boolean;
  search?: string;
}

export interface RestoreDefaultTemplatesRequest {
  module_type: string;
  confirm: boolean;
}

export const TemplateCategory = {
  MOLD_DESIGN: "模具设计",
  PRODUCT_DESIGN: "产品设计",
  PROJECT_MANAGEMENT: "项目管理",
  QUALITY_CONTROL: "质量控制",
} as const;

export const ModuleType = {
  JOB_TASK: "job_task",
  PROJECT: "project",
  MOLD: "mold",
  PRODUCT: "product",
} as const;

export const DEFAULT_JOB_TASK_TEMPLATES: Array<
  Omit<TaskTemplate, "id" | "created_at" | "updated_at" | "created_by_id">
> = [
  {
    name: "3D设计",
    description: "模具3D建模设计任务",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "3D设计",
      task_content: "根据产品要求进行模具3D建模设计，包括结构设计和细节优化",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "2D出图",
    description: "根据3D模型生成2D工程图",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "2D出图",
      task_content: "基于3D模型制作详细的2D工程图纸，包括尺寸标注和技术要求",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
];
