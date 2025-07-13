import { BaseResponse } from "../types";

export interface PositionType extends BaseResponse {
  name: string;
  code: string;
  description: string;
  level: number;
  parent_id: string | null;
  status: string;
  remark: string;
}

export interface CreatePositionTypeRequest {
  name: string;
  code: string;
  description: string;
  level: number;
  parent_id?: string;
  status: string;
  remark?: string;
}

export interface UpdatePositionTypeRequest
  extends Partial<CreatePositionTypeRequest> {
  id: string;
}

export interface PositionTypeQuery {
  page?: number;
  size?: number;
  keyword?: string;
  level?: number;
  parent_id?: string;
  status?: string;
}
