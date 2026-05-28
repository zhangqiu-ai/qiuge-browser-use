import { BrowserWindow } from "electron";
import config from "../../../config";
import { localSkillRegistry, localSkillRunner } from "../../ai-runtime";

const { aiKeys } = config.ipcKeys;

const sendSkillStreamEvent = (
  mainWindow: BrowserWindow,
  streamId: string,
  event: Record<string, any>,
) => {
  mainWindow.webContents.send(aiKeys.streamEvent, { streamId, event });
};

export const aiSkillHandler = {
  listDefinitions: async () => ({
    success: true,
    skills: localSkillRegistry.listDefinitions(),
  }),

  runSkill: async (mainWindow: BrowserWindow, request?: unknown) => {
    try {
      const result = await localSkillRunner.runSkill(
        (request || {}) as any,
        (streamId, event) => sendSkillStreamEvent(mainWindow, streamId, event),
      );
      return { success: true, result };
    } catch (error: any) {
      return {
        success: false,
        code: error?.code || "AI_SKILL_EXECUTION_DISABLED",
        message: error?.message || "AI skill execution is disabled",
      };
    }
  },
};
