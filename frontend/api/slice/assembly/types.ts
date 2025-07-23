export interface Assembly {
  id: string;
  parent_product_id: string;
  child_product_id: string;
  quantity: number;
  position?: string;
  notes?: string;
  is_active: boolean;
  is_deleted: boolean;
  attributes?: Record<string, any>;
  assembly_name?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateAssemblyRequest {
  parent_product_id: string;
  child_product_id: string;
  quantity?: number;
  position?: string;
  notes?: string;
  is_active?: boolean;
  is_deleted?: boolean;
  attributes?: Record<string, any>;
  assembly_name?: string;
}

export interface UpdateAssemblyRequest extends Partial<CreateAssemblyRequest> {
  id: string;
}

export interface AssemblyQuery {
  page?: number;
  size?: number;
  parent_product_id?: string;
  child_product_id?: string;
  is_active?: boolean;
}
