import {
  TaskTemplate,
  FALLBACK_TASK_TEMPLATES,
  MODULE_TYPES,
} from "../../../../api/slice/task-template/types";
import {
  getTaskTemplates,
  restoreDefaultTemplates,
} from "../../../../api/slice/task-template/api";
import config from "../../../../../config";

const rendererConfig = config.appConfig;

/**
 * 初始化默认任务模板数据
 * 根据配置选择使用后端API或本地存储
 */
export const initializeDefaultTemplates = async (): Promise<TaskTemplate[]> => {
  const STORAGE_KEY = "jobTaskTemplates";
  const STORAGE_VERSION_KEY = "jobTaskTemplatesVersion";
  const CURRENT_VERSION = "2.0.0"; // 升级版本号以支持后端API

  try {
    // 如果启用后端认证，优先使用后端API
    if (rendererConfig.requireAuth) {
      try {
        const response = await getTaskTemplates({
          module_type: MODULE_TYPES.JOB_TASK,
          is_active: true,
        });

        if (response.data.length > 0) {
          console.log(`从后端加载了 ${response.data.length} 个任务模板`);
          return response.data;
        }
      } catch (error) {
        console.warn("从后端加载模板失败，使用本地默认模板:", error);
      }
    }

    // Fallback到本地存储或默认模板
    const savedVersion = localStorage.getItem(STORAGE_VERSION_KEY);
    const savedTemplates = localStorage.getItem(STORAGE_KEY);

    if (savedVersion === CURRENT_VERSION && savedTemplates) {
      return JSON.parse(savedTemplates);
    }

    // 使用前端简化的fallback模板
    console.log("使用fallback模板数据...");

    const defaultTemplates: TaskTemplate[] = FALLBACK_TASK_TEMPLATES.map(
      (template, index) => ({
        id: `fallback_template_${index + 1}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        created_by_id: undefined,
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
 * 优先从后端API获取，失败时使用本地存储
 */
export const getJobTaskTemplates = async (): Promise<TaskTemplate[]> => {
  try {
    // 如果启用后端认证，优先使用后端API
    if (rendererConfig.requireAuth) {
      try {
        const response = await getTaskTemplates({
          module_type: MODULE_TYPES.JOB_TASK,
          is_active: true,
        });
        return response.data;
      } catch (error) {
        console.warn("从后端加载模板失败，使用本地缓存:", error);
      }
    }

    // Fallback到本地存储
    const STORAGE_KEY = "jobTaskTemplates";
    const savedTemplates = localStorage.getItem(STORAGE_KEY);

    if (savedTemplates) {
      return JSON.parse(savedTemplates);
    }

    // 如果没有模板数据，初始化默认模板
    return await initializeDefaultTemplates();
  } catch (error) {
    console.error("获取任务模板失败:", error);
    return [];
  }
};

/**
 * 同步版本：获取所有任务模板（用于兼容现有代码）
 */
export const getJobTaskTemplatesSync = (): TaskTemplate[] => {
  try {
    const STORAGE_KEY = "jobTaskTemplates";
    const savedTemplates = localStorage.getItem(STORAGE_KEY);

    if (savedTemplates) {
      return JSON.parse(savedTemplates);
    }

    // 如果没有本地模板，返回简化的fallback模板
    return FALLBACK_TASK_TEMPLATES.map((template, index) => ({
      id: `fallback_template_${index + 1}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      created_by_id: undefined,
      ...template,
    }));
  } catch (error) {
    console.error("获取任务模板失败:", error);
    return [];
  }
};

/**
 * 保存任务模板到本地存储（仅在非认证模式下使用）
 */
export const saveJobTaskTemplates = (templates: TaskTemplate[]): void => {
  // 如果启用了后端认证，不允许直接保存到本地存储
  if (rendererConfig.requireAuth) {
    console.warn("启用后端认证时，不能直接保存模板到本地存储");
    return;
  }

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
export const getJobTaskTemplateById = async (
  id: string,
): Promise<TaskTemplate | null> => {
  const templates = await getJobTaskTemplates();
  return templates.find((template) => template.id === id) || null;
};

/**
 * 根据分类获取模板
 */
export const getJobTaskTemplatesByCategory = async (
  category: string,
): Promise<TaskTemplate[]> => {
  const templates = await getJobTaskTemplates();
  return templates.filter((template) => template.category === category);
};

/**
 * 重置为默认模板
 */
export const resetToDefaultTemplates = async (): Promise<TaskTemplate[]> => {
  try {
    // 如果启用后端认证，使用后端API恢复默认模板
    if (rendererConfig.requireAuth) {
      try {
        await restoreDefaultTemplates({
          module_type: MODULE_TYPES.JOB_TASK,
          confirm: true,
        });

        // 重新获取模板
        const response = await getTaskTemplates({
          module_type: MODULE_TYPES.JOB_TASK,
          is_active: true,
        });

        console.log(`已从后端恢复 ${response.data.length} 个默认模板`);
        return response.data;
      } catch (error) {
        console.error("从后端恢复默认模板失败:", error);
      }
    }

    // Fallback到本地重置
    const STORAGE_KEY = "jobTaskTemplates";
    const STORAGE_VERSION_KEY = "jobTaskTemplatesVersion";

    // 清除现有数据
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_VERSION_KEY);

    // 重新初始化
    return await initializeDefaultTemplates();
  } catch (error) {
    console.error("重置默认模板失败:", error);
    return [];
  }
};

// 为了向后兼容，提供同步版本的函数
export const initializeDefaultTemplatesSync = (): TaskTemplate[] => {
  return FALLBACK_TASK_TEMPLATES.map((template, index) => ({
    id: `fallback_template_${index + 1}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    created_by_id: undefined,
    ...template,
  }));
};
