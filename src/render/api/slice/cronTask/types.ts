// 任务状态类型
export type TaskStatus = "running" | "paused" | "error" | "completed";

// 任务基础接口
export interface APSchedulerTaskBase {
  task_number: string;
  name: string;
  task_tags: string;
  description: string;
  periodicity: string;
  parameters: Record<string, any>;
  status: TaskStatus;
}

// 创建任务请求
export interface APSchedulerTaskCreateRequest extends APSchedulerTaskBase {}

// 更新任务请求
export interface APSchedulerTaskUpdateRequest {
  task_number?: string;
  name?: string;
  task_tags?: string;
  description?: string;
  periodicity?: string;
  parameters?: Record<string, any>;
  status?: TaskStatus;
}

// 任务响应
export interface APSchedulerTask extends APSchedulerTaskBase {
  id: string;
  user_id: string;
}

// 任务列表响应
export interface APSchedulerTasksResponse {
  data: APSchedulerTask[];
  count: number;
}

// 分页参数
export interface PaginationParamsRequest {
  skip?: number;
  limit?: number;
}

// 策略配置响应
export interface APSchedulerStrategyConfigResponse {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

// 获取所有策略配置响应
export interface APSchedulerStrategyConfigsResponse {
  data: APSchedulerStrategyConfigResponse[];
  count: number;
}
