export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  created_at: string;
  updated_at: string;
  user_count: number;
}

export interface RoleCreate {
  name: string;
  description?: string;
  permissions?: string[];
}

export interface RoleUpdate {
  name?: string;
  description?: string;
  permissions?: string[];
}

export interface Permission {
  name: string;
  value: string;
  description: string;
}

export interface RoleQuery {
  page?: number;
  size?: number;
  keyword?: string;
  status?: string;
}
