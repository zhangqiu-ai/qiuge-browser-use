// Customer domain models

export interface Customer {
  id: string;
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  tax_id?: string | null;
  is_active: boolean;
  notes?: string | null;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface CustomerCreate {
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  tax_id?: string | null;
  is_active?: boolean;
  notes?: string | null;
  attributes?: Record<string, any>;
}

export interface CustomerUpdate extends Partial<CustomerCreate> {
  id?: string;
}

export interface CustomerQuery {
  skip?: number;
  limit?: number;
  keyword?: string;
}
