export interface ModuleDefinitionConfig {
  key: string;
  name: string;
  description?: string;
  routeKeys: string[];
  permissionCodes: string[];
  defaultEnabled?: boolean;
  isActive?: boolean;
}

export interface InvitationActivationCreate {
  invitation_code: string;
}

export interface InvitationActivationRead {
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

export interface ModuleStateRead {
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
