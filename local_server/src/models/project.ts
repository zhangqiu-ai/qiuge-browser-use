// Project domain models and enums

export const ProjectStatus = {
  PLANNING: "planning", // 规划中
  IN_PROGRESS: "in_progress", // 进行中
  COMPLETED: "completed", // 已完成
  ON_HOLD: "on_hold", // 暂停
  CANCELLED: "cancelled", // 已取消
} as const;

export const ProjectType = {
  NEW_MOLD: "new_mold", // 新模具
  MODIFICATION: "modification", // 修改
  ENGINEERING_CHANGE: "engineering_change", // 工程变更
  TRIAL: "trial", // 试模
} as const;

export interface Project {
  id: string;
  project_number: string;
  name: string;
  project_type: string;
  status: string;
  description?: string | null;
  customer_id: string;
  manager_id?: string | null;
  quotation_id?: string | null;
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  product_ids: string[];
  mold_ids: string[];
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  project_number: string;
  name: string;
  project_type: string;
  customer_id: string;
  status?: string;
  description?: string | null;
  manager_id?: string | null;
  quotation_id?: string | null;
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  product_ids?: string[];
  mold_ids?: string[];
  attributes?: Record<string, any>;
}

export interface ProjectUpdate extends Partial<ProjectCreate> {
  id?: string;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
}

export interface ProjectQuery {
  skip?: number;
  limit?: number;
  project_number?: string;
  name?: string;
  project_type?: string;
  status?: string;
  customer_id?: string;
  manager_id?: string;
  quotation_id?: string;
  start_date?: string;
  end_date?: string;
}
