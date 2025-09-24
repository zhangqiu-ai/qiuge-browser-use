import { BaseResponse } from "../types";

export interface PositionType extends BaseResponse {
  code: string;
  name: string;
  category: string;
  description?: string;
  is_system: boolean;
  is_active: boolean;
  sort_order: number;
  parent_id?: string;
  attributes?: Record<string, any>;
}

export interface PositionTypeCreate {
  code: string;
  name: string;
  category: string;
  description?: string;
  is_system?: boolean;
  is_active?: boolean;
  sort_order?: number;
  parent_id?: string;
  attributes?: Record<string, any>;
}

export interface PositionTypeUpdate extends Partial<PositionTypeCreate> {}

export interface PositionTypeQuery {
  skip?: number;
  limit?: number;
  code?: string;
  name?: string;
  category?: string;
  is_system?: boolean;
  is_active?: boolean;
  parent_id?: string;
}
