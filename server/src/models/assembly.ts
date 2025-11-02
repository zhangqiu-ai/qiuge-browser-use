// Assembly domain models

export interface Assembly {
  id: string;
  assembly_name?: string | null;
  parent_product_id: string;
  child_product_id: string;
  quantity: number;
  position?: string | null;
  notes?: string | null;
  is_active: boolean;
  is_deleted: boolean;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface AssemblyCreate {
  assembly_name?: string | null;
  parent_product_id: string;
  child_product_id: string;
  quantity?: number;
  position?: string | null;
  notes?: string | null;
  is_active?: boolean;
  is_deleted?: boolean;
  attributes?: Record<string, any>;
}

export interface AssemblyUpdate extends Partial<AssemblyCreate> {
  id?: string;
}

export interface AssemblyQuery {
  skip?: number;
  limit?: number;
  parent_product_id?: string;
  child_product_id?: string;
  is_active?: boolean;
}
