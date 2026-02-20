// 角色和权限相关类型定义

// 角色类型枚举
export enum RoleType {
  SUPERADMIN = "superadmin",
  ADMIN = "admin",
  USER = "user",
  GUEST = "guest",
}

// 权限作用域枚举
export enum PermissionScope {
  SYSTEM = "system", // 系统级权限
  USER = "user", // 用户相关
  DATA = "data", // 数据相关
  NOTIFICATION = "notification", // 通知相关
  MOLD = "mold", // 模具相关
}

// 权限枚举
export enum Permission {
  // Dashboard权限
  VIEW_DASHBOARD = "dashboard:view",

  // 系统权限
  MANAGE_SYSTEM = "system:manage",
  VIEW_SYSTEM = "system:view",

  // 用户管理权限
  MANAGE_USERS = "users:manage",
  VIEW_USERS = "users:view",
  MANAGE_ROLES = "roles:manage",
  VIEW_ROLES = "roles:view",

  // 数据权限
  MANAGE_DATA = "data:manage",
  VIEW_DATA = "data:view",
  EXPORT_DATA = "data:export",

  // 通知权限
  MANAGE_NOTIFICATIONS = "notifications:manage",
  VIEW_NOTIFICATIONS = "notifications:view",
  SEND_NOTIFICATIONS = "notifications:send",

  // Scheduler任务权限
  MANAGE_TASKS = "tasks:manage",
  VIEW_TASKS = "tasks:view",
  EXECUTE_TASKS = "tasks:execute",
  BACKEND_CRON_TASK_ACCESS = "backend_cron_task:access",

  // 工作任务权限
  JOB_TASK_CREATE = "job_task:create",
  JOB_TASK_READ = "job_task:read",
  JOB_TASK_UPDATE = "job_task:update",
  JOB_TASK_DELETE = "job_task:delete",

  // 常规任务权限
  REGULAR_TASK_CREATE = "regular_task:create",
  REGULAR_TASK_READ = "regular_task:read",
  REGULAR_TASK_UPDATE = "regular_task:update",
  REGULAR_TASK_DELETE = "regular_task:delete",

  // 循环任务权限
  RECURRING_TASK_CREATE = "recurring_task:create",
  RECURRING_TASK_READ = "recurring_task:read",
  RECURRING_TASK_UPDATE = "recurring_task:update",
  RECURRING_TASK_DELETE = "recurring_task:delete",

  // 模具开发权限
  MOLD_DEVELOPMENT_CREATE = "mold:development:create",
  MOLD_DEVELOPMENT_READ = "mold:development:read",
  MOLD_DEVELOPMENT_UPDATE = "mold:development:update",
  MOLD_DEVELOPMENT_DELETE = "mold:development:delete",

  // 模具修改权限
  MOLD_MODIFICATION_CREATE = "mold:modification:create",
  MOLD_MODIFICATION_READ = "mold:modification:read",
  MOLD_MODIFICATION_UPDATE = "mold:modification:update",
  MOLD_MODIFICATION_DELETE = "mold:modification:delete",

  // 报价单权限
  MOLD_QUOTATION_CREATE = "mold:quotation:create",
  MOLD_QUOTATION_READ = "mold:quotation:read",
  MOLD_QUOTATION_UPDATE = "mold:quotation:update",
  MOLD_QUOTATION_DELETE = "mold:quotation:delete",

  // 任务模板权限
  READ_TASK_TEMPLATE = "task_template:read",
  WRITE_TASK_TEMPLATE = "task_template:write",
  DELETE_TASK_TEMPLATE = "task_template:delete",
  ADMIN_TASK_TEMPLATE = "task_template:admin",

  // 塑胶材料管理权限
  PLASTICS_MANAGEMENT_READ = "plastics_management:read",

  // 模具材料管理权限
  STEEL_MANAGEMENT_READ = "steel_management:read",

  // 聊天权限
  CHAT_ACCESS = "chat:access",

  // 产品款式权限
  PRODUCT_STYLE_CREATE = "product_style:create",
  PRODUCT_STYLE_READ = "product_style:read",
  PRODUCT_STYLE_UPDATE = "product_style:update",
  PRODUCT_STYLE_DELETE = "product_style:delete",
}

// 默认角色权限配置
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleType, Permission[]> = {
  [RoleType.SUPERADMIN]: [
    // Dashboard权限
    Permission.VIEW_DASHBOARD,
    // 系统权限
    Permission.MANAGE_SYSTEM,
    Permission.VIEW_SYSTEM,
    // 用户管理权限
    Permission.MANAGE_USERS,
    Permission.VIEW_USERS,
    Permission.MANAGE_ROLES,
    Permission.VIEW_ROLES,
    // 数据权限
    Permission.MANAGE_DATA,
    Permission.VIEW_DATA,
    Permission.EXPORT_DATA,
    // 通知权限
    Permission.MANAGE_NOTIFICATIONS,
    Permission.VIEW_NOTIFICATIONS,
    Permission.SEND_NOTIFICATIONS,
    // Scheduler任务权限
    Permission.MANAGE_TASKS,
    Permission.VIEW_TASKS,
    Permission.EXECUTE_TASKS,
    Permission.BACKEND_CRON_TASK_ACCESS,
    // 工作任务权限
    Permission.JOB_TASK_CREATE,
    Permission.JOB_TASK_READ,
    Permission.JOB_TASK_UPDATE,
    Permission.JOB_TASK_DELETE,
    // 常规任务权限
    Permission.REGULAR_TASK_CREATE,
    Permission.REGULAR_TASK_READ,
    Permission.REGULAR_TASK_UPDATE,
    Permission.REGULAR_TASK_DELETE,
    // 循环任务权限
    Permission.RECURRING_TASK_CREATE,
    Permission.RECURRING_TASK_READ,
    Permission.RECURRING_TASK_UPDATE,
    Permission.RECURRING_TASK_DELETE,
    // 后台定时任务页访问权限
    Permission.BACKEND_CRON_TASK_ACCESS,
    // 模具开发权限
    Permission.MOLD_DEVELOPMENT_CREATE,
    Permission.MOLD_DEVELOPMENT_READ,
    Permission.MOLD_DEVELOPMENT_UPDATE,
    Permission.MOLD_DEVELOPMENT_DELETE,
    // 模具修改权限
    Permission.MOLD_MODIFICATION_CREATE,
    Permission.MOLD_MODIFICATION_READ,
    Permission.MOLD_MODIFICATION_UPDATE,
    Permission.MOLD_MODIFICATION_DELETE,
    // 报价单权限
    Permission.MOLD_QUOTATION_CREATE,
    Permission.MOLD_QUOTATION_READ,
    Permission.MOLD_QUOTATION_UPDATE,
    Permission.MOLD_QUOTATION_DELETE,
    // 任务模板权限
    Permission.READ_TASK_TEMPLATE,
    Permission.WRITE_TASK_TEMPLATE,
    Permission.DELETE_TASK_TEMPLATE,
    Permission.ADMIN_TASK_TEMPLATE,
    // 材料模块权限
    Permission.PLASTICS_MANAGEMENT_READ,
    Permission.STEEL_MANAGEMENT_READ,
    // 聊天权限
    Permission.CHAT_ACCESS,
    // 产品款式权限
    Permission.PRODUCT_STYLE_CREATE,
    Permission.PRODUCT_STYLE_READ,
    Permission.PRODUCT_STYLE_UPDATE,
    Permission.PRODUCT_STYLE_DELETE,
  ],
  [RoleType.ADMIN]: [
    // 工作任务权限
    Permission.JOB_TASK_CREATE,
    Permission.JOB_TASK_READ,
    Permission.JOB_TASK_UPDATE,
    Permission.JOB_TASK_DELETE,
    // 常规任务权限
    Permission.REGULAR_TASK_CREATE,
    Permission.REGULAR_TASK_READ,
    Permission.REGULAR_TASK_UPDATE,
    Permission.REGULAR_TASK_DELETE,
    // 循环任务权限
    Permission.RECURRING_TASK_CREATE,
    Permission.RECURRING_TASK_READ,
    Permission.RECURRING_TASK_UPDATE,
    Permission.RECURRING_TASK_DELETE,
    // 任务模板权限
    Permission.READ_TASK_TEMPLATE,
    Permission.WRITE_TASK_TEMPLATE,
    Permission.DELETE_TASK_TEMPLATE,
    Permission.ADMIN_TASK_TEMPLATE,
    // 聊天权限
    Permission.CHAT_ACCESS,
    // 产品款式权限
    Permission.PRODUCT_STYLE_CREATE,
    Permission.PRODUCT_STYLE_READ,
    Permission.PRODUCT_STYLE_UPDATE,
    Permission.PRODUCT_STYLE_DELETE,
  ],
  [RoleType.USER]: [
    // Dashboard权限
    Permission.VIEW_DASHBOARD,
    // 通知权限
    Permission.VIEW_NOTIFICATIONS,
    // Scheduler任务权限
    Permission.VIEW_TASKS,

    // 工作任务权限
    Permission.JOB_TASK_CREATE,
    Permission.JOB_TASK_READ,
    Permission.JOB_TASK_UPDATE,
    Permission.JOB_TASK_DELETE,
    // 常规任务权限
    Permission.REGULAR_TASK_CREATE,
    Permission.REGULAR_TASK_READ,
    Permission.REGULAR_TASK_UPDATE,
    Permission.REGULAR_TASK_DELETE,
    // 循环任务权限
    Permission.RECURRING_TASK_CREATE,
    Permission.RECURRING_TASK_READ,
    Permission.RECURRING_TASK_UPDATE,
    Permission.RECURRING_TASK_DELETE,
    // 任务模板权限
    Permission.READ_TASK_TEMPLATE,
    Permission.WRITE_TASK_TEMPLATE,
    Permission.DELETE_TASK_TEMPLATE,
    Permission.ADMIN_TASK_TEMPLATE,
    // 产品款式权限（只读）
    Permission.PRODUCT_STYLE_READ,
  ],
  [RoleType.GUEST]: [
    // Dashboard权限
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_USERS,
    Permission.VIEW_DATA,
    // 报价单权限
    Permission.MOLD_QUOTATION_READ,
    Permission.MOLD_QUOTATION_UPDATE,
    Permission.MOLD_QUOTATION_DELETE,
    Permission.MOLD_DEVELOPMENT_READ,
    Permission.MOLD_MODIFICATION_READ,
    // 任务模板权限
    Permission.READ_TASK_TEMPLATE,
  ],
};

// 权限描述
export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  // 系统权限
  [Permission.MANAGE_SYSTEM]: "管理系统配置和设置",
  [Permission.VIEW_SYSTEM]: "查看系统信息",
  // 用户管理权限
  [Permission.MANAGE_USERS]: "管理用户（创建、更新、删除）",
  [Permission.VIEW_USERS]: "查看用户信息",
  [Permission.MANAGE_ROLES]: "管理角色和权限",
  [Permission.VIEW_ROLES]: "查看角色和权限信息",
  // 数据权限
  [Permission.MANAGE_DATA]: "管理系统数据",
  [Permission.VIEW_DATA]: "查看数据",
  [Permission.EXPORT_DATA]: "导出数据",
  // 通知权限
  [Permission.MANAGE_NOTIFICATIONS]: "管理通知设置",
  [Permission.VIEW_NOTIFICATIONS]: "查看通知",
  [Permission.SEND_NOTIFICATIONS]: "发送通知",
  // Scheduler任务权限
  [Permission.MANAGE_TASKS]: "管理调度任务",
  [Permission.VIEW_TASKS]: "查看调度任务",
  [Permission.EXECUTE_TASKS]: "执行调度任务",
  [Permission.BACKEND_CRON_TASK_ACCESS]: "访问后台定时任务页面",
  // 工作任务权限
  [Permission.JOB_TASK_CREATE]: "创建工作任务",
  [Permission.JOB_TASK_READ]: "查看工作任务",
  [Permission.JOB_TASK_UPDATE]: "更新工作任务",
  [Permission.JOB_TASK_DELETE]: "删除工作任务",
  // 常规任务权限
  [Permission.REGULAR_TASK_CREATE]: "创建常规任务",
  [Permission.REGULAR_TASK_READ]: "查看常规任务",
  [Permission.REGULAR_TASK_UPDATE]: "更新常规任务",
  [Permission.REGULAR_TASK_DELETE]: "删除常规任务",
  // 循环任务权限
  [Permission.RECURRING_TASK_CREATE]: "创建循环任务",
  [Permission.RECURRING_TASK_READ]: "查看循环任务",
  [Permission.RECURRING_TASK_UPDATE]: "更新循环任务",
  [Permission.RECURRING_TASK_DELETE]: "删除循环任务",
  // 模具开发权限
  [Permission.MOLD_DEVELOPMENT_CREATE]: "创建模具开发记录",
  [Permission.MOLD_DEVELOPMENT_READ]: "查看模具开发记录",
  [Permission.MOLD_DEVELOPMENT_UPDATE]: "更新模具开发记录",
  [Permission.MOLD_DEVELOPMENT_DELETE]: "删除模具开发记录",
  // 模具修改权限
  [Permission.MOLD_MODIFICATION_CREATE]: "创建模具修改记录",
  [Permission.MOLD_MODIFICATION_READ]: "查看模具修改记录",
  [Permission.MOLD_MODIFICATION_UPDATE]: "更新模具修改记录",
  [Permission.MOLD_MODIFICATION_DELETE]: "删除模具修改记录",
  // 任务模板权限
  [Permission.READ_TASK_TEMPLATE]: "查看任务模板",
  [Permission.WRITE_TASK_TEMPLATE]: "创建和编辑任务模板",
  [Permission.DELETE_TASK_TEMPLATE]: "删除任务模板",
  [Permission.ADMIN_TASK_TEMPLATE]: "管理任务模板（包括恢复默认模板）",
  // 材料模块权限
  [Permission.PLASTICS_MANAGEMENT_READ]: "塑胶材料读取权限",
  [Permission.STEEL_MANAGEMENT_READ]: "模具材料读取权限",
  // 聊天权限
  [Permission.CHAT_ACCESS]: "访问聊天功能",
  // Dashboard权限
  [Permission.VIEW_DASHBOARD]: "查看仪表板",
  // 报价单权限
  [Permission.MOLD_QUOTATION_CREATE]: "创建报价单",
  [Permission.MOLD_QUOTATION_READ]: "查看报价单",
  [Permission.MOLD_QUOTATION_UPDATE]: "更新报价单",
  [Permission.MOLD_QUOTATION_DELETE]: "删除报价单",
  // 产品款式权限
  [Permission.PRODUCT_STYLE_CREATE]: "创建产品款式",
  [Permission.PRODUCT_STYLE_READ]: "查看产品款式",
  [Permission.PRODUCT_STYLE_UPDATE]: "更新产品款式",
  [Permission.PRODUCT_STYLE_DELETE]: "删除产品款式",
};

// 角色基础接口
export interface RoleBase {
  name: string;
  description?: string;
  permissions: string[];
}

// 角色创建接口
export interface RoleCreate extends RoleBase {
  // 验证权限列表是否有效
  validatePermissions(): boolean;
}

// 角色更新接口
export interface RoleUpdate {
  name?: string;
  description?: string;
  permissions?: string[];
}

// 角色数据库模型
export interface Role extends RoleBase {
  id: string;
  created_at: string;
  updated_at: string;
  user_count?: number; // 用户数量字段
}

// 角色读取接口
export interface RoleRead extends RoleBase {
  id: string;
  created_at: string;
  updated_at: string;
  user_count?: number;
}

// 角色列表响应
export interface RolesResponse {
  data: RoleRead[];
  count: number;
}

// 角色权限相关方法
export interface RolePermissions {
  has_permission(permission: string | Permission): boolean;
  has_any_permission(permissions: (string | Permission)[]): boolean;
  has_all_permissions(permissions: (string | Permission)[]): boolean;
  add_permission(permission: string | Permission): void;
  remove_permission(permission: string | Permission): void;
  set_permissions(permissions: (string | Permission)[]): void;
}

// 角色服务接口
export interface RoleServiceInterface {
  createRole(roleData: RoleCreate): Promise<RoleRead>;
  getRoleById(id: string): Promise<Role | null>;
  getRoleByName(name: string): Promise<Role | null>;
  getAllRoles(limit?: number, offset?: number): Promise<RolesResponse>;
  updateRole(id: string, roleData: RoleUpdate): Promise<RoleRead | null>;
  deleteRole(id: string): Promise<boolean>;
  createDefaultRoles(): Promise<void>;
  syncDefaultRoles(strict?: boolean): Promise<void>;
  propagatePermissionsToUsers(roleId: string): Promise<void>;
}
