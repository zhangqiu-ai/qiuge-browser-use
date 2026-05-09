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
  code: string;
  name: string;
  description?: string;
  resource?: string;
  action?: string;
  scope?: string | null;
  route_key?: string | null;
}

export interface RoleQuery {
  page?: number;
  size?: number;
  keyword?: string;
  status?: string;
}
