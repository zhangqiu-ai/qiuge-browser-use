import { JobTaskTemplate } from "../../../api/slice/job-task-template/types";
import { DEFAULT_TEMPLATES } from "../../../api/slice/job-task-template/types";

/**
 * 初始化默认任务模板数据
 * 如果本地存储中没有模板数据，则使用默认模板进行初始化
 */
export const initializeDefaultTemplates = (): JobTaskTemplate[] => {
  const STORAGE_KEY = "jobTaskTemplates";
  const STORAGE_VERSION_KEY = "jobTaskTemplatesVersion";
  const CURRENT_VERSION = "1.0.0";

  try {
    // 检查版本，如果版本不匹配则重新初始化
    const savedVersion = localStorage.getItem(STORAGE_VERSION_KEY);
    const savedTemplates = localStorage.getItem(STORAGE_KEY);

    if (savedVersion === CURRENT_VERSION && savedTemplates) {
      // 版本匹配且有数据，直接返回保存的模板
      return JSON.parse(savedTemplates);
    }

    // 版本不匹配或没有数据，使用默认模板初始化
    console.log("初始化默认任务模板数据...");

    const defaultTemplates: JobTaskTemplate[] = DEFAULT_TEMPLATES.map(
      (template, index) => ({
        id: `template_${index + 1}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...template,
      }),
    );

    // 保存到本地存储
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultTemplates));
    localStorage.setItem(STORAGE_VERSION_KEY, CURRENT_VERSION);

    console.log(`已初始化 ${defaultTemplates.length} 个默认任务模板`);
    return defaultTemplates;
  } catch (error) {
    console.error("初始化默认模板失败:", error);
    return [];
  }
};

/**
 * 获取所有任务模板
 */
export const getJobTaskTemplates = (): JobTaskTemplate[] => {
  const STORAGE_KEY = "jobTaskTemplates";

  try {
    const savedTemplates = localStorage.getItem(STORAGE_KEY);
    if (savedTemplates) {
      return JSON.parse(savedTemplates);
    }

    // 如果没有模板数据，初始化默认模板
    return initializeDefaultTemplates();
  } catch (error) {
    console.error("获取任务模板失败:", error);
    return [];
  }
};

/**
 * 保存任务模板
 */
export const saveJobTaskTemplates = (templates: JobTaskTemplate[]): void => {
  const STORAGE_KEY = "jobTaskTemplates";

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
  } catch (error) {
    console.error("保存任务模板失败:", error);
  }
};

/**
 * 根据ID获取单个模板
 */
export const getJobTaskTemplateById = (id: string): JobTaskTemplate | null => {
  const templates = getJobTaskTemplates();
  return templates.find((template) => template.id === id) || null;
};

/**
 * 根据分类获取模板
 */
export const getJobTaskTemplatesByCategory = (
  category: string,
): JobTaskTemplate[] => {
  const templates = getJobTaskTemplates();
  return templates.filter((template) => template.category === category);
};

/**
 * 重置为默认模板（用于测试或重置功能）
 */
export const resetToDefaultTemplates = (): JobTaskTemplate[] => {
  const STORAGE_KEY = "jobTaskTemplates";
  const STORAGE_VERSION_KEY = "jobTaskTemplatesVersion";

  // 清除现有数据
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_VERSION_KEY);

  // 重新初始化
  return initializeDefaultTemplates();
};
