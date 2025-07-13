import { BaseResponse } from "../types";

export interface Role extends BaseResponse {
  name: string;
  code: string;
  description: string;
  permissions: string[];
  status: string;
  remark: string;
}

export interface CreateRoleRequest {
  name: string;
  code: string;
  description: string;
  permissions: string[];
  status: string;
  remark?: string;
}

export interface UpdateRoleRequest extends Partial<CreateRoleRequest> {
  id: string;
}

export interface RoleQuery {
  page?: number;
  size?: number;
  keyword?: string;
  status?: string;
}
