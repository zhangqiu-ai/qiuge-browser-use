import type { Message, SendMessageRequest } from "../stores/slice/useChatStore";
import {
  MODEL_STORE_MAPPING,
  getFieldLabel,
} from "../config/modelStoreMapping";

/**
 * 创建数据引用消息
 */
export const createReferenceMessage = (
  modelKey: string,
  data: any,
  selectedFields: string[],
  userInfo: any,
): Partial<Message> => {
  const modelConfig = MODEL_STORE_MAPPING[modelKey];

  if (!modelConfig) {
    throw new Error(`未找到模型配置: ${modelKey}`);
  }

  const title = data[modelConfig.titleField] || "未知";
  const displayData: Record<string, any> = {};

  // 只保留选中的字段
  selectedFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      displayData[field] = data[field];
    }
  });

  return {
    type: "reference",
    content: `引用了${modelConfig.storeName}: ${title}`,
    referenceType: modelKey,
    referenceId: data.id,
    referenceSnapshot: {
      modelName: modelConfig.storeName,
      title,
      data: displayData,
      displayFields: selectedFields,
      timestamp: new Date().toISOString(),
    },
    sender: {
      id: userInfo?.id || "",
      name: userInfo?.nickname || userInfo?.username || "我",
      avatar: "",
    },
    isRead: true,
    timestamp: new Date().toISOString(),
  };
};

/**
 * 创建发送引用消息的请求
 */
export const createReferenceMessageRequest = (
  modelKey: string,
  data: any,
  selectedFields: string[],
): SendMessageRequest => {
  const modelConfig = MODEL_STORE_MAPPING[modelKey];

  if (!modelConfig) {
    throw new Error(`未找到模型配置: ${modelKey}`);
  }

  const title = data[modelConfig.titleField] || "未知";
  const displayData: Record<string, any> = {};

  // 只保留选中的字段
  selectedFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      displayData[field] = data[field];
    }
  });

  return {
    type: "reference",
    content: `引用了${modelConfig.storeName}: ${title}`,
    referenceType: modelKey,
    referenceId: data.id,
    referenceSnapshot: {
      modelName: modelConfig.storeName,
      title,
      data: displayData,
      displayFields: selectedFields,
      timestamp: new Date().toISOString(),
    },
  };
};

/**
 * 格式化引用卡片的显示文本
 */
export const formatReferenceCardText = (
  referenceSnapshot: Message["referenceSnapshot"],
): { title: string; description: string[] } => {
  if (!referenceSnapshot) {
    return { title: "引用数据", description: [] };
  }

  const { modelName, title, data, displayFields } = referenceSnapshot;

  const description = displayFields
    .filter((field) => field !== "id") // 过滤掉 ID 字段
    .slice(0, 3) // 最多显示3个字段
    .map((field) => {
      const label = getFieldLabel(field);
      const value = data[field];
      return `${label}: ${value || "-"}`;
    });

  return {
    title: `${modelName}: ${title}`,
    description,
  };
};

/**
 * 验证引用数据的有效性
 */
export const validateReferenceData = (
  modelKey: string,
  data: any,
  selectedFields: string[],
): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // 检查模型配置是否存在
  const modelConfig = MODEL_STORE_MAPPING[modelKey];
  if (!modelConfig) {
    errors.push(`未找到模型配置: ${modelKey}`);
    return { isValid: false, errors };
  }

  // 检查数据是否有效
  if (!data || typeof data !== "object") {
    errors.push("数据无效");
    return { isValid: false, errors };
  }

  // 检查是否有ID字段
  if (!data.id) {
    errors.push("数据缺少ID字段");
  }

  // 检查标题字段是否存在
  if (!data[modelConfig.titleField]) {
    errors.push(`数据缺少标题字段: ${modelConfig.titleField}`);
  }

  // 检查选中的字段是否至少有一个
  if (!selectedFields || selectedFields.length === 0) {
    errors.push("请至少选择一个显示字段");
  }

  // 检查选中的字段是否在数据中存在
  const missingFields = selectedFields.filter(
    (field) => !Object.prototype.hasOwnProperty.call(data, field),
  );
  if (missingFields.length > 0) {
    errors.push(`数据中缺少字段: ${missingFields.join(", ")}`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};
