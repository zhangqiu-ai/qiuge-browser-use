import { myAxios } from "../../../common/utils";

import type {
  UserSetting,
  UserSettingCreate,
  UserSettingUpdate,
  UserSettingsResponse,
  JobTaskTableColumnsConfig,
} from "./types";

export const userSettingApi = {
  // 获取用户所有设置
  getUserSettings: async (): Promise<UserSettingsResponse> => {
    const response = await myAxios.get("/api/v1/user-settings/");
    return response.data;
  },

  // 获取指定设置
  getUserSetting: async (settingKey: string): Promise<UserSetting> => {
    const response = await myAxios.get(`/api/v1/user-settings/${settingKey}`);
    return response.data;
  },

  // 创建用户设置
  createUserSetting: async (
    setting: UserSettingCreate,
  ): Promise<UserSetting> => {
    const response = await myAxios.post("/api/v1/user-settings/", setting);
    return response.data;
  },

  // 更新用户设置
  updateUserSetting: async (
    settingKey: string,
    setting: UserSettingUpdate,
  ): Promise<UserSetting> => {
    const response = await myAxios.put(
      `/api/v1/user-settings/${settingKey}`,
      setting,
    );
    return response.data;
  },

  // 删除用户设置
  deleteUserSetting: async (settingKey: string): Promise<void> => {
    await myAxios.delete(`/api/v1/user-settings/${settingKey}`);
  },

  // 获取工作任务表格列配置
  getJobTaskTableColumns: async (): Promise<JobTaskTableColumnsConfig> => {
    const response = await myAxios.get(
      "/api/v1/user-settings/job-task-table/columns",
    );
    return response.data;
  },

  // 更新工作任务表格列配置
  updateJobTaskTableColumns: async (
    columnsConfig: JobTaskTableColumnsConfig,
  ): Promise<void> => {
    await myAxios.put(
      "/api/v1/user-settings/job-task-table/columns",
      columnsConfig,
    );
  },
};
