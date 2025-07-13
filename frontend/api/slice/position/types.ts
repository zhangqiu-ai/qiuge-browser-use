import { BaseResponse } from "../types";

export interface Position extends BaseResponse {
  name: string;
  code: string;
  type_id: string;
  department: string;
  responsibilities: string;
  requirements: string;
  salary_range: string;
  status: string;
  remark: string;
}

export interface CreatePositionRequest {
  name: string;
  code: string;
  type_id: string;
  department: string;
  responsibilities: string;
  requirements: string;
  salary_range: string;
  status: string;
  remark?: string;
}

export interface UpdatePositionRequest extends Partial<CreatePositionRequest> {
  id: string;
}

export interface PositionQuery {
  page?: number;
  size?: number;
  keyword?: string;
  type_id?: string;
  department?: string;
  status?: string;
}
