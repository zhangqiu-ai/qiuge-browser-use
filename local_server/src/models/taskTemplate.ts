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
  // 模具设计类模板
  {
    name: "新模设计",
    description: "新模设计任务",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "新模设计",
      task_content: "根据产品要求进行新模设计，包括结构设计和细节优化",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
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
    name: "钢料订购",
    description: "钢料采购",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "钢料订购",
      task_content: "根据设计要求采购钢料相关零件和配件",
      priority: "medium",
      status: "pending",
      product_update_status: "not_required",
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
  {
    name: "BOM表",
    description: "制作物料清单",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "BOM表制作",
      task_content: "根据设计要求制作详细的物料清单（BOM），包括材料规格和数量",
      priority: "medium",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "热流道设计",
    description: "热流道系统设计",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "热流道设计",
      task_content: "设计热流道系统，包括加热元件布局和温度控制方案",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "热流道订购",
    description: "热流道零件采购",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "热流道订购",
      task_content: "根据设计要求采购热流道相关零件和配件",
      priority: "medium",
      status: "pending",
      product_update_status: "not_required",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "模胚订购",
    description: "模具胚料采购",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "模胚订购",
      task_content: "根据模具设计要求采购合适的模胚",
      priority: "medium",
      status: "pending",
      product_update_status: "not_required",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "配件订购",
    description: "模具配件采购",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "配件订购",
      task_content: "采购模具所需的标准件和定制配件",
      priority: "medium",
      status: "pending",
      product_update_status: "not_required",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "油缸订购",
    description: "油缸采购",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "油缸订购",
      task_content: "根据设计要求采购油缸相关零件和配件",
      priority: "low",
      status: "pending",
      product_update_status: "not_required",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "改模",
    description: "模具修改模任务",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "改模",
      task_content: "根据设计要求改模，包括改模原因、改模内容、改模时间等",
      priority: "medium",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "夹具订购",
    description: "夹具采购",
    category: TemplateCategory.MOLD_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "手工或机械手夹具订购",
      task_content: "根据设计要求采购夹具相关零件和配件",
      priority: "medium",
      status: "pending",
      product_update_status: "not_required",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  // 产品设计类模板
  {
    name: "新产品设计",
    description: "新产品设计任务",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "新产品设计",
      task_content: "根据产品要求进行新产品设计，包括结构设计和细节优化",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "外观定义",
    description: "产品外观设计定义",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "外观定义",
      task_content: "定义产品的外观设计方案，包括造型、色彩和材质",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "浇口定义",
    description: "浇口方案定义",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "浇口定义",
      task_content: "定义产品的浇口方案，包括浇口位置和数量",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "拔模处理",
    description: "拔模处理",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "拔模处理",
      task_content: "对模具进行拔模处理，确保产品脱模顺畅",
      priority: "medium",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "装配处理",
    description: "产品装配工艺处理",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "装配处理",
      task_content: "设计产品装配工艺和流程，确保装配效率和质量",
      priority: "medium",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "胶厚处理",
    description: "产品胶厚优化处理",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "胶厚处理",
      task_content:
        "优化产品胶厚分布，确保结构强度和材料使用效率，减少缩水银、厚薄印等现象",
      priority: "medium",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
  {
    name: "产品2D图",
    description: "产品2D图设计任务",
    category: TemplateCategory.PRODUCT_DESIGN,
    module_type: ModuleType.JOB_TASK,
    template_data: {
      title: "产品2D图",
      task_content: "根据产品要求进行产品2D图设计，包括结构设计和细节优化",
      priority: "high",
      status: "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",
    },
    is_system: true,
    is_active: true,
  },
];
