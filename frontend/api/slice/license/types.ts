export interface InvitationActivation {
  id: string;
  invitation_code: string;
  package_key: string;
  package_name: string;
  granted_modules: string[];
  is_active: boolean;
  activated_by_user_id?: string | null;
  activated_by_email?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleState {
  module_key: string;
  module_name: string;
  enabled: boolean;
  route_keys: string[];
  permission_codes: string[];
  default_enabled: boolean;
  source_activation_id?: string | null;
  source_invitation_code?: string | null;
  source_package_name?: string | null;
  updated_at: string;
}

export interface InvitationActivationPayload {
  invitation_code: string;
}

export interface LocalLicenseState {
  id: string | null;
  invitation_code: string | null;
  package_key: string;
  package_name: string;
  granted_modules: string[];
  is_active: boolean;
  activated_by_user_id?: string | null;
  activated_by_email?: string | null;
  created_at: string | null;
  updated_at: string | null;
}
