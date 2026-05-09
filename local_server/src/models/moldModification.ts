// Mold Modification domain models and enums

export const ModificationStatus = {
  PENDING: "pending", // 待处理
  APPROVED: "approved", // 已批准
  IN_PROGRESS: "in_progress", // 进行中
  COMPLETED: "completed", // 已完成
  CANCELLED: "cancelled", // 已取消
  ON_HOLD: "on_hold", // 暂停
} as const;

export const ModificationReasonType = {
  DESIGN_CHANGE: "design_change", // 设计变更
  QUALITY_ISSUE: "quality_issue", // 质量问题
  OPTIMIZATION: "optimization", // 优化改善
  WEAR_REPAIR: "wear_repair", // 磨损修复
  CUSTOMER_REQUEST: "customer_request", // 客户要求
  OTHER: "other", // 其他原因
} as const;

export const ModificationRoleType = {
  DESIGNER: "designer", // 设计师
  TOOLMAKER: "toolmaker", // 钳工
  MACHINIST: "machinist", // 机床操作员
  TRIAL_OPERATOR: "trial_operator", // 试模员
  QC: "qc", // 质检员
  SUPERVISOR: "supervisor", // 主管
  OTHER: "other", // 其他
} as const;

export interface MoldModificationAssignee {
  id: string;
  modification_id: string;
  user_id: string;
  position_id: string;
  is_primary: boolean;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MoldModification {
  id: string;
  modification_number: string;
  reason_type: string;
  reason_description: string;
  mold_id: string;
  development_id?: string | null;
  assigned_to_id?: string | null;
  modification_details: Record<string, any>[];
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  estimated_cost?: number | null;
  actual_cost?: number | null;
  status: string;
  priority: number;
  verification_method?: string | null;
  verification_result?: Record<string, any> | null;
  attachments: Record<string, any>[];
  notes?: string | null;
  technical_requirements?: string | null;
  quality_standards?: string | null;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
  // Assignees will be loaded separately
  assignees?: MoldModificationAssignee[];
  history?: MoldModificationHistory[];
}

export interface MoldModificationCreate {
  modification_number?: string;
  reason_type: string;
  reason_description: string;
  mold_id: string;
  development_id?: string | null;
  assigned_to_id?: string | null;
  modification_details?: Record<string, any>[];
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  estimated_cost?: number | null;
  priority?: number;
  notes?: string | null;
  status?: string;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  actual_cost?: number | null;
  verification_method?: string | null;
  verification_result?: Record<string, any> | null;
  attachments?: Record<string, any>[];
  technical_requirements?: string | null;
  quality_standards?: string | null;
  attributes?: Record<string, any>;
  assignees?: AssigneeCreate[];
}

export interface MoldModificationUpdate
  extends Partial<MoldModificationCreate> {
  id?: string;
}

export interface MoldModificationQuery {
  skip?: number;
  limit?: number;
  keyword?: string;
  mold_id?: string;
  development_id?: string;
  reason_type?: string;
  status?: string;
  priority?: number;
  assigned_to_id?: string;
  start_date?: string;
  end_date?: string;
}

export interface AssigneeCreate {
  user_id: string;
  position_id: string;
  is_primary?: boolean;
  notes?: string | null;
}

export interface AssigneeUpdate {
  position_id?: string;
  is_primary?: boolean;
  notes?: string | null;
}

export interface MoldModificationHistory {
  id: string;
  modification_id: string;
  action: string;
  summary: string;
  actor_id?: string | null;
  details: Record<string, any>;
  created_at: string;
}
