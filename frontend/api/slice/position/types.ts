import { BaseResponse } from "../types";

export interface Position extends BaseResponse {
  name: string;
  type_id: string;
  department?: string;
  description?: string;
  responsibilities: string[];
  requirements: string[];
  is_active: boolean;
  notes?: string;
  attributes?: Record<string, any>;
}

export interface PositionCreate {
  name: string;
  type_id: string;
  department?: string;
  description?: string;
  responsibilities?: string[];
  requirements?: string[];
  is_active?: boolean;
  notes?: string;
  attributes?: Record<string, any>;
}

export interface PositionUpdate extends Partial<PositionCreate> {}

export interface PositionQuery {
  skip?: number;
  limit?: number;
  name?: string;
  department?: string;
  type_id?: string;
  is_active?: boolean;
}
