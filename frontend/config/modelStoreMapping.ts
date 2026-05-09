import {
  useCustomersStore,
  useMoldsStore,
  useProjectsStore,
  useQuotationsStore,
  useJobTasksStore,
  useProductsStore,
  useSuppliersStore,
  useSteelsStore,
  useMoldDevelopmentsStore,
  useMoldModificationsStore,
  usePositionsStore,
  useUsersStore,
} from "../stores";

/**
 * Store 映射配置接口
 */
export interface StoreMapping {
  storeKey: string; // store 标识
  storeName: string; // store 显示名称
  useStore: () => any; // store hook
  dataKey: string; // 数据列表的 key (如 customers, molds)
  searchKey: string; // 搜索字段
  titleField: string; // 卡片标题字段
  cardFields: string[]; // 卡片显示字段
  detailFields: string[]; // 详情显示字段
  icon: string; // 图标
  color: string; // 主题色
  description: string; // 描述
}

/**
 * 字段显示配置
 */
export interface FieldConfig {
  key: string;
  label: string;
  type: "string" | "number" | "date" | "enum" | "boolean" | "array";
  format?: (value: any) => string;
  priority: number; // 显示优先级，数字越小优先级越高
}

/**
 * 模型到 Store 的映射配置
 */
export const MODEL_STORE_MAPPING: Record<string, StoreMapping> = {
  customer: {
    storeKey: "customer",
    storeName: "客户",
    useStore: () => useCustomersStore(),
    dataKey: "customers",
    searchKey: "name",
    titleField: "name",
    cardFields: ["name", "contact_name", "phone"],
    detailFields: [
      "name",
      "contact_name",
      "phone",
      "email",
      "address",
      "notes",
      "created_at",
    ],
    icon: "UserOutlined",
    color: "#1890ff",
    description: "客户信息",
  },

  mold: {
    storeKey: "mold",
    storeName: "模具",
    useStore: () => useMoldsStore(),
    dataKey: "molds",
    searchKey: "mold_number",
    titleField: "mold_name",
    cardFields: ["mold_name", "mold_number", "status"],
    detailFields: [
      "mold_name",
      "mold_number",
      "mold_year",
      "status",
      "cavity_number",
      "mold_size",
      "mold_material",
      "estimated_cost",
      "actual_cost",
      "created_at",
    ],
    icon: "ToolOutlined",
    color: "#52c41a",
    description: "模具信息",
  },

  project: {
    storeKey: "project",
    storeName: "项目",
    useStore: () => useProjectsStore(),
    dataKey: "projects",
    searchKey: "name",
    titleField: "name",
    cardFields: ["name", "project_number", "status"],
    detailFields: [
      "name",
      "project_number",
      "project_type",
      "status",
      "description",
      "planned_start_date",
      "planned_end_date",
      "customer_id",
      "created_at",
    ],
    icon: "ProjectOutlined",
    color: "#722ed1",
    description: "项目信息",
  },

  quotation: {
    storeKey: "quotation",
    storeName: "报价",
    useStore: () => useQuotationsStore(),
    dataKey: "quotations",
    searchKey: "quotation_number",
    titleField: "quotation_number",
    cardFields: ["quotation_number", "total_price", "status"],
    detailFields: [
      "quotation_number",
      "total_price",
      "status",
      "valid_until",
      "customer_id",
      "notes",
      "created_at",
    ],
    icon: "DollarCircleOutlined",
    color: "#fa8c16",
    description: "报价信息",
  },

  jobTask: {
    storeKey: "jobTask",
    storeName: "任务",
    useStore: () => useJobTasksStore(),
    dataKey: "jobTasks",
    searchKey: "title",
    titleField: "title",
    cardFields: ["title", "priority", "status"],
    detailFields: [
      "title",
      "description",
      "priority",
      "status",
      "due_date",
      "assignee_id",
      "created_at",
      "updated_at",
    ],
    icon: "CheckSquareOutlined",
    color: "#13c2c2",
    description: "任务信息",
  },

  product: {
    storeKey: "product",
    storeName: "产品",
    useStore: () => useProductsStore(),
    dataKey: "products",
    searchKey: "name",
    titleField: "name",
    cardFields: ["name", "product_number", "status"],
    detailFields: [
      "name",
      "product_number",
      "description",
      "status",
      "customer_id",
      "material",
      "dimensions",
      "weight",
      "created_at",
    ],
    icon: "AppstoreOutlined",
    color: "#eb2f96",
    description: "产品信息",
  },

  supplier: {
    storeKey: "supplier",
    storeName: "供应商",
    useStore: () => useSuppliersStore(),
    dataKey: "suppliers",
    searchKey: "name",
    titleField: "name",
    cardFields: ["name", "contact_name", "phone"],
    detailFields: [
      "name",
      "contact_name",
      "phone",
      "email",
      "address",
      "category",
      "notes",
      "created_at",
    ],
    icon: "ShopOutlined",
    color: "#f5222d",
    description: "供应商信息",
  },

  steel: {
    storeKey: "steel",
    storeName: "钢材",
    useStore: () => useSteelsStore(),
    dataKey: "steels",
    searchKey: "name",
    titleField: "name",
    cardFields: ["name", "grade", "specification"],
    detailFields: [
      "name",
      "grade",
      "specification",
      "supplier_id",
      "unit_price",
      "stock_quantity",
      "description",
      "created_at",
    ],
    icon: "BuildOutlined",
    color: "#595959",
    description: "钢材信息",
  },

  moldDevelopment: {
    storeKey: "moldDevelopment",
    storeName: "模具开发",
    useStore: () => useMoldDevelopmentsStore(),
    dataKey: "moldDevelopments",
    searchKey: "development_name",
    titleField: "development_name",
    cardFields: ["development_name", "stage", "status"],
    detailFields: [
      "development_name",
      "stage",
      "status",
      "progress_percentage",
      "mold_id",
      "start_date",
      "target_completion_date",
      "created_at",
    ],
    icon: "ExperimentOutlined",
    color: "#096dd9",
    description: "模具开发信息",
  },

  moldModification: {
    storeKey: "moldModification",
    storeName: "模具改制",
    useStore: () => useMoldModificationsStore(),
    dataKey: "moldModifications",
    searchKey: "modification_name",
    titleField: "modification_name",
    cardFields: ["modification_name", "modification_type", "status"],
    detailFields: [
      "modification_name",
      "modification_type",
      "status",
      "priority",
      "mold_id",
      "reason",
      "estimated_cost",
      "completion_date",
      "created_at",
    ],
    icon: "EditOutlined",
    color: "#389e0d",
    description: "模具改制信息",
  },

  position: {
    storeKey: "position",
    storeName: "岗位",
    useStore: () => usePositionsStore(),
    dataKey: "positions",
    searchKey: "name",
    titleField: "name",
    cardFields: ["name", "department", "level"],
    detailFields: [
      "name",
      "description",
      "department",
      "level",
      "responsibilities",
      "requirements",
      "salary_range",
      "created_at",
    ],
    icon: "TeamOutlined",
    color: "#d48806",
    description: "岗位信息",
  },

  user: {
    storeKey: "user",
    storeName: "用户",
    useStore: () => useUsersStore(),
    dataKey: "users",
    searchKey: "username",
    titleField: "username",
    cardFields: ["username", "nickname", "email"],
    detailFields: [
      "username",
      "nickname",
      "email",
      "phone",
      "department",
      "position",
      "is_active",
      "created_at",
    ],
    icon: "UserOutlined",
    color: "#531dab",
    description: "用户信息",
  },
};

/**
 * 字段标签映射（用于统一显示）
 */
export const FIELD_LABELS: Record<string, string> = {
  // 通用字段
  id: "ID",
  name: "名称",
  created_at: "创建时间",
  updated_at: "更新时间",
  description: "描述",
  notes: "备注",
  status: "状态",

  // 客户字段
  contact_name: "联系人",
  phone: "电话",
  email: "邮箱",
  address: "地址",

  // 模具字段
  mold_name: "模具名称",
  mold_number: "模具编号",
  mold_year: "模具年份",
  mold_type: "模具类型",
  cavity_number: "穴数",
  mold_size: "模具尺寸",
  mold_material: "模具材料",
  estimated_cost: "预估成本",
  actual_cost: "实际成本",

  // 项目字段
  project_number: "项目编号",
  project_type: "项目类型",
  planned_start_date: "计划开始时间",
  planned_end_date: "计划结束时间",
  customer_id: "客户ID",
  manager_id: "项目经理",

  // 报价字段
  quotation_number: "报价单号",
  total_price: "总价",
  valid_until: "有效期至",

  // 任务字段
  title: "标题",
  priority: "优先级",
  due_date: "截止时间",
  assignee_id: "指派人",

  // 产品字段
  product_number: "产品编号",
  material: "材料",
  dimensions: "尺寸",
  weight: "重量",

  // 供应商字段
  category: "类别",

  // 钢材字段
  grade: "等级",
  specification: "规格",
  supplier_id: "供应商",
  unit_price: "单价",
  stock_quantity: "库存数量",

  // 模具开发字段
  development_name: "开发名称",
  stage: "阶段",
  progress_percentage: "进度百分比",
  mold_id: "模具ID",
  start_date: "开始时间",
  target_completion_date: "目标完成时间",

  // 模具改制字段
  modification_name: "改制名称",
  modification_type: "改制类型",
  reason: "改制原因",
  completion_date: "完成时间",

  // 岗位字段
  department: "部门",
  level: "级别",
  responsibilities: "职责",
  requirements: "要求",
  salary_range: "薪资范围",

  // 用户字段
  username: "用户名",
  nickname: "昵称",
  position: "职位",
  is_active: "是否激活",
};

/**
 * 获取字段显示标签
 */
export const getFieldLabel = (fieldKey: string): string => {
  return FIELD_LABELS[fieldKey] || fieldKey;
};

/**
 * 获取所有可引用的模型配置
 */
export const getAllModelConfigs = (): StoreMapping[] => {
  return Object.values(MODEL_STORE_MAPPING);
};

/**
 * 根据 key 获取模型配置
 */
export const getModelConfig = (key: string): StoreMapping | undefined => {
  if (MODEL_STORE_MAPPING[key]) {
    return MODEL_STORE_MAPPING[key];
  }

  // 兼容历史消息：referenceType 可能保存为中文 storeName（如“模具”“产品”）
  return Object.values(MODEL_STORE_MAPPING).find(
    (config) => config.storeName === key,
  );
};

/**
 * 格式化字段值
 */
export const formatFieldValue = (value: any, type?: string): string => {
  if (value === null || value === undefined) return "-";

  switch (type) {
    case "date":
      return new Date(value).toLocaleDateString("zh-CN");
    case "number":
      return typeof value === "number"
        ? value.toLocaleString()
        : value.toString();
    case "boolean":
      return value ? "是" : "否";
    case "array":
      return Array.isArray(value) ? value.join(", ") : value.toString();
    default:
      return value.toString();
  }
};
