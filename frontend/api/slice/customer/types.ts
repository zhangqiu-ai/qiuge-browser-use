import { BaseResponse } from "../types";

export interface Customer extends BaseResponse {
  name: string;
  code: string;
  contact_person: string;
  contact_phone: string;
  address: string;
  email: string;
  remark: string;
}

export interface CreateCustomerRequest {
  name: string;
  code: string;
  contact_person?: string;
  contact_phone?: string;
  address?: string;
  email?: string;
  remark?: string;
}

export interface UpdateCustomerRequest extends Partial<CreateCustomerRequest> {
  id: string;
}

export interface CustomerQuery {
  page?: number;
  size?: number;
  keyword?: string;
}
