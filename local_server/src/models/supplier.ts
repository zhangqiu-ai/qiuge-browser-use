// Supplier domain models and enums

export interface Supplier {
  id: string;
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  tax_id?: string;
  bank_name?: string;
  bank_account?: string;
  payment_terms?: string;
  is_active: boolean;
  notes?: string;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface SupplierCreate {
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  tax_id?: string;
  bank_name?: string;
  bank_account?: string;
  payment_terms?: string;
  is_active?: boolean;
  notes?: string;
  attributes?: Record<string, any>;
}

export interface SupplierUpdate extends Partial<SupplierCreate> {
  id?: string;
}

export interface SupplierQuery {
  skip?: number;
  limit?: number;
  search?: string;
  is_active?: boolean;
}
