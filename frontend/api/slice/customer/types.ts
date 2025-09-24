import { BaseResponse } from "../types";

export interface Customer extends BaseResponse {
  name: string;
  contact_name: string;
  phone: string;
  address: string;
  email: string;
  notes: string;
}

export interface CreateCustomerRequest {
  name: string;
  contact_name?: string;
  phone?: string;
  address?: string;
  email?: string;
  notes?: string;
}

export interface UpdateCustomerRequest extends Partial<CreateCustomerRequest> {
  id: string;
}

export interface CustomerQuery {
  page?: number;
  size?: number;
  keyword?: string;
}
