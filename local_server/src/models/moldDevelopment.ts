// Mold Development domain models and enums

export const DevelopmentStage = {
  DESIGN: "design", // 设计阶段
  DESIGN_REVIEW: "design_review", // 设计评审
  MATERIAL_PREPARATION: "material_preparation", // 材料准备
  ROUGH_MACHINING: "rough_machining", // 粗加工
  FINE_MACHINING: "fine_machining", // 精加工
  HEAT_TREATMENT: "heat_treatment", // 热处理
  ASSEMBLY: "assembly", // 装配
  TRIAL_PREPARATION: "trial_preparation", // 试模准备
  TRIAL: "trial", // 试模
  MODIFICATION: "modification", // 修改
  ACCEPTANCE: "acceptance", // 验收
} as const;

export const DevelopmentStatus = {
  NOT_STARTED: "not_started", // 未开始
  IN_PROGRESS: "in_progress", // 进行中
  DELAYED: "delayed", // 延期
  BLOCKED: "blocked", // 阻塞
  COMPLETED: "completed", // 已完成
} as const;

export interface MoldDevelopment {
  id: string;
  development_number: string;
  stage: string;
  status: string;
  mold_id: string;
  project_id?: string | null;
  assigned_to_id?: string | null;
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  progress: number;
  delay_days: number;
  issues: Record<string, any>[];
  attachments: Record<string, any>[];
  notes?: string | null;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
  history?: MoldDevelopmentHistory[];
}

export interface MoldDevelopmentCreate {
  stage: string;
  mold_id: string;
  project_id?: string | null;
  status?: string;
  assigned_to_id?: string | null;
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  progress?: number;
  delay_days?: number;
  issues?: Record<string, any>[];
  attachments?: Record<string, any>[];
  notes?: string | null;
  attributes?: Record<string, any>;
}

export interface MoldDevelopmentUpdate extends Partial<MoldDevelopmentCreate> {
  id?: string;
}

export interface MoldDevelopmentHistory {
  id: string;
  development_id: string;
  action: string;
  summary: string;
  actor_id?: string | null;
  details: Record<string, any>;
  created_at: string;
}

export interface MoldDevelopmentQuery {
  skip?: number;
  limit?: number;
  keyword?: string;
  mold_id?: string;
  project_id?: string;
  stage?: string;
  status?: string;
  assigned_to_id?: string;
  start_date?: string;
  end_date?: string;
}
