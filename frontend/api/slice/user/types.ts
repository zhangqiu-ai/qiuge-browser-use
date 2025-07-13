import { BaseResponse } from "../types";

export interface User extends BaseResponse {
  email: string;
  username: string;
  full_name: string;
  position_id: string;
  role_id: string;
  is_active: boolean;
  is_superuser: boolean;
  avatar: string | null;
  phone: string;
  address: string;
  permissions: string[];
  remark: string;
}

export interface CreateUserRequest {
  email: string;
  username: string;
  password: string;
  full_name: string;
  position_id: string;
  role_id: string;
  is_active?: boolean;
  is_superuser?: boolean;
  avatar?: string;
  phone?: string;
  address?: string;
  remark?: string;
}

export interface UpdateUserRequest
  extends Partial<Omit<CreateUserRequest, "password">> {
  id: string;
  password?: string;
}

export interface UserQuery {
  page?: number;
  size?: number;
  keyword?: string;
  position_id?: string;
  role_id?: string;
  is_active?: boolean;
}
