import { PrismaClient } from "@prisma/client";
import {
  UserSettingCreate,
  UserSettingUpdate,
  UserSettingKeys,
  DEFAULT_JOB_TASK_TABLE_COLUMNS,
} from "../models/userSetting";

export class UserSettingService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async getAll(userId: string) {
    try {
      const items = await (this.prisma as any).user_setting.findMany({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
      });
      return { data: items, count: items.length };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getByKey(userId: string, settingKey: string) {
    try {
      const setting = await (this.prisma as any).user_setting.findFirst({
        where: {
          user_id: userId,
          setting_key: settingKey,
        },
      });

      // 如果设置不存在且是工作任务表格列配置，返回默认值
      if (!setting && settingKey === UserSettingKeys.JOB_TASK_TABLE_COLUMNS) {
        return {
          id: "",
          user_id: userId,
          setting_key: settingKey,
          setting_value: DEFAULT_JOB_TASK_TABLE_COLUMNS,
          description: "工作任务表格列配置",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }

      return setting;
    } catch {
      return null;
    }
  }

  async create(userId: string, data: UserSettingCreate) {
    // Check if setting already exists
    const existing = await this.getByKey(userId, data.setting_key);
    if (existing && existing.id) {
      throw new Error(
        `Setting '${data.setting_key}' already exists. Use PUT to update.`,
      );
    }

    try {
      return await (this.prisma as any).user_setting.create({
        data: {
          user_id: userId,
          setting_key: data.setting_key,
          setting_value: data.setting_value || null,
          description: data.description || null,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating user setting: ${e.message}`);
    }
  }

  async update(userId: string, settingKey: string, data: UserSettingUpdate) {
    const existing = await this.getByKey(userId, settingKey);

    if (!existing || !existing.id) {
      // Create new setting if doesn't exist
      try {
        return await (this.prisma as any).user_setting.create({
          data: {
            user_id: userId,
            setting_key: settingKey,
            setting_value: data.setting_value || null,
            description: data.description || null,
            created_at: new Date(),
            updated_at: new Date(),
          },
        });
      } catch (e: any) {
        throw new Error(`Error creating user setting: ${e.message}`);
      }
    }

    // Update existing setting
    const updateData: any = {
      updated_at: new Date(),
    };
    if ("setting_value" in data) updateData.setting_value = data.setting_value;
    if ("description" in data)
      updateData.description = data.description || null;

    try {
      return await (this.prisma as any).user_setting.update({
        where: { id: existing.id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating user setting: ${e.message}`);
    }
  }

  async remove(userId: string, settingKey: string) {
    const existing = await this.getByKey(userId, settingKey);
    if (!existing || !existing.id) {
      throw new Error(`Setting '${settingKey}' not found`);
    }

    try {
      await (this.prisma as any).user_setting.delete({
        where: { id: existing.id },
      });
      return { message: `Setting '${settingKey}' deleted successfully` };
    } catch (e: any) {
      throw new Error(`Error deleting user setting: ${e.message}`);
    }
  }

  async getJobTaskTableColumns(userId: string) {
    const setting = await this.getByKey(
      userId,
      UserSettingKeys.JOB_TASK_TABLE_COLUMNS,
    );
    if (!setting || !setting.setting_value) {
      return DEFAULT_JOB_TASK_TABLE_COLUMNS;
    }
    return setting.setting_value;
  }

  async updateJobTaskTableColumns(
    userId: string,
    columnsConfig: Record<string, any>,
  ) {
    const existing = await this.getByKey(
      userId,
      UserSettingKeys.JOB_TASK_TABLE_COLUMNS,
    );

    if (!existing || !existing.id) {
      // Create new setting
      try {
        await (this.prisma as any).user_setting.create({
          data: {
            user_id: userId,
            setting_key: UserSettingKeys.JOB_TASK_TABLE_COLUMNS,
            setting_value: columnsConfig,
            description: "工作任务表格列配置",
            created_at: new Date(),
            updated_at: new Date(),
          },
        });
      } catch (e: any) {
        throw new Error(
          `Error creating job task table columns setting: ${e.message}`,
        );
      }
    } else {
      // Update existing setting
      try {
        await (this.prisma as any).user_setting.update({
          where: { id: existing.id },
          data: {
            setting_value: columnsConfig,
            updated_at: new Date(),
          },
        });
      } catch (e: any) {
        throw new Error(
          `Error updating job task table columns setting: ${e.message}`,
        );
      }
    }

    return {
      message: "Job task table columns configuration updated successfully",
    };
  }
}
