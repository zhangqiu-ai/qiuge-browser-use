import { myAxios } from "../../../common/utils";
import config from "../../../../config";
import {
  TaskTemplate,
  TaskTemplateCreate,
  TaskTemplateUpdate,
  TaskTemplateQuery,
  TaskTemplatesResponse,
  RestoreDefaultTemplatesRequest,
} from "./types";

/**
 * 获取任务模板列表
 */
export const getTaskTemplates = async (
  params: TaskTemplateQuery = {},
): Promise<TaskTemplatesResponse> => {
  const response = await myAxios.get<TaskTemplatesResponse>(
    config.apiPaths.taskTemplate.getAll,
    {
      params,
    },
  );
  return response.data;
};

/**
 * 获取单个任务模板
 */
export const getTaskTemplate = async (id: string): Promise<TaskTemplate> => {
  const response = await myAxios.get<TaskTemplate>(
    config.apiPaths.taskTemplate.getOne.replace("{id}", id),
  );
  return response.data;
};

/**
 * 创建任务模板
 */
export const createTaskTemplate = async (
  data: TaskTemplateCreate,
): Promise<TaskTemplate> => {
  const response = await myAxios.post<TaskTemplate>(
    config.apiPaths.taskTemplate.create,
    data,
  );
  return response.data;
};

/**
 * 更新任务模板
 */
export const updateTaskTemplate = async (
  id: string,
  data: TaskTemplateUpdate,
): Promise<TaskTemplate> => {
  const response = await myAxios.put<TaskTemplate>(
    config.apiPaths.taskTemplate.update.replace("{id}", id),
    data,
  );
  return response.data;
};

/**
 * 删除任务模板
 */
export const deleteTaskTemplate = async (id: string): Promise<void> => {
  await myAxios.delete(config.apiPaths.taskTemplate.delete.replace("{id}", id));
};

/**
 * 复制任务模板
 */
export const copyTaskTemplate = async (
  id: string,
  name: string,
): Promise<TaskTemplate> => {
  const response = await myAxios.post<TaskTemplate>(
    config.apiPaths.taskTemplate.copy.replace("{id}", id),
    null,
    {
      params: { name },
    },
  );
  return response.data;
};

/**
 * 恢复默认模板
 */
export const restoreDefaultTemplates = async (
  data: RestoreDefaultTemplatesRequest,
): Promise<{ message: string; created_count: number }> => {
  const response = await myAxios.post<{
    message: string;
    created_count: number;
  }>(config.apiPaths.taskTemplate.restoreDefaults, data);
  return response.data;
};

/**
 * 获取模板分类列表
 */
export const getTemplateCategories = async (): Promise<{
  categories: Array<{ key: string; label: string }>;
}> => {
  const response = await myAxios.get<{
    categories: Array<{ key: string; label: string }>;
  }>(config.apiPaths.taskTemplate.getCategories);
  return response.data;
};

/**
 * 获取模块类型列表
 */
export const getModuleTypes = async (): Promise<{
  module_types: Array<{ key: string; label: string }>;
}> => {
  const response = await myAxios.get<{
    module_types: Array<{ key: string; label: string }>;
  }>(config.apiPaths.taskTemplate.getModuleTypes);
  return response.data;
};
