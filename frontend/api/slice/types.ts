// 分页参数
export interface Pagination {
  page: number;
  size: number;
  total: number;
}

// 基础响应
export interface ApiResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  config: any;
  request: any;
}

export interface CountResponse<T> {
  data: T[];
  count: number;
}

// 基础响应
export interface BaseResponse {
  id: string;
  created_at: string;
  updated_at: string;
}
