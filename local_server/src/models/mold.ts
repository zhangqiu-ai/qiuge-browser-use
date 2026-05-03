// Mold domain models and enums

export enum MoldStatus {
  PLANNING = "planning",
  IN_PROGRESS = "in_progress",
  COMPLETED = "completed",
  DELIVERED = "delivered",
  SCRAPPED = "scrapped",
}

export enum MoldRequirementLevel {
  HIGH = "high",
  MEDIUM = "medium",
  LOW = "low",
}

export enum RunnerType {
  COLD_RUNNER = "cold_runner",
  HOT_RUNNER = "hot_runner",
}

export enum GateType {
  SPRUE_GATE = "sprue_gate",
  PIN_POINT_GATE = "pin_point_gate",
  SUBMARINE_GATE = "submarine_gate",
  EDGE_GATE = "edge_gate",
  FAN_GATE = "fan_gate",
  OTHER = "other",
}

export enum HotRunnerType {
  VALVE = "valve",
  SEQUENCE = "sequence",
  PIN_POINT = "pin_point",
  OPEN = "open",
  OTHER = "other",
}

export interface Mold {
  id: string;
  mold_number: string;
  mold_name: string;
  mold_year: number;
  mold_type?: string;
  requirement_level?: string;
  customer_id: string;
  quotation_id?: string;
  steel_id?: string;
  plastic_id?: string;
  project_start_date?: string;
  planned_delivery_date?: string;
  actual_delivery_date?: string;
  mold_transfer_date?: string;
  cavity_number?: string;
  mold_size?: string;
  mold_material?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
  status: string;
  location?: string;
  maintenance_cycle?: number;
  last_maintenance_date?: string;
  technical_requirements?: string;
  design_files?: any[];
  estimated_cost?: number;
  actual_cost?: number;
  shared_info?: string;
  notes?: string;
  is_active?: boolean;
  attributes?: Record<string, any>;
  images?: any[]; // Json array
  created_at: string;
  updated_at: string;
}

export interface MoldCreate {
  mold_number: string;
  mold_name: string;
  mold_year?: number;
  mold_type?: string;
  requirement_level?: string;
  customer_id: string;
  quotation_id?: string;
  steel_id?: string;
  plastic_id?: string;
  project_start_date?: string;
  planned_delivery_date?: string;
  actual_delivery_date?: string;
  mold_transfer_date?: string;
  cavity_number?: string;
  mold_size?: string;
  mold_material?: string;
  mold_life_shots?: number;
  runner_type?: string;
  gate_type?: string;
  gate_count?: number;
  hot_runner_type?: string;
  status?: string;
  location?: string;
  maintenance_cycle?: number;
  last_maintenance_date?: string;
  technical_requirements?: string;
  design_files?: any[];
  estimated_cost?: number;
  actual_cost?: number;
  shared_info?: string;
  notes?: string;
  is_active?: boolean;
  attributes?: Record<string, any>;
  images?: any[]; // Json array
}

export interface MoldUpdate extends Partial<MoldCreate> {
  id?: string;
}

export interface MoldQuery {
  page?: number;
  size?: number;
  q?: string;
  search?: string;
  customer_id?: string;
  quotation_id?: string;
  steel_id?: string;
  plastic_id?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  requirement_level?: string;
}

// Version management interfaces
export interface MoldVersion {
  id: string;
  mold_id: string;
  version: string;
  revision: number;
  change_type?: string;
  change_description?: string;
  changed_fields: string[];
  snapshot_data: any;
  created_by?: string;
  created_at: string;
}

export interface CreateVersionParams {
  change_description?: string;
  change_type?: string;
}
