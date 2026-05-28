import config from "../../../config";
import { AI_SKILL_DEFINITIONS } from "../../../shared/ai";

const { aiSkillKeys } = config.ipcKeys;
const hasIpcRenderer = () => Boolean(window.ipcRenderer?.invoke);

const invoke = async <T>(channel: string, ...args: unknown[]) => {
  if (!window.ipcRenderer?.invoke) {
    throw new Error("AI skill IPC is unavailable in web mode.");
  }
  return (await window.ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiSkillClient = {
  listDefinitions: async () =>
    hasIpcRenderer()
      ? await invoke(aiSkillKeys.listDefinitions)
      : { success: true, skills: AI_SKILL_DEFINITIONS },
  runSkill: async (request: unknown) =>
    hasIpcRenderer()
      ? await invoke(aiSkillKeys.runSkill, request)
      : {
          success: false,
          code: "AI_SKILL_BROWSER_DEBUG_UNSUPPORTED",
          message: "浏览器调试模式暂不支持直接运行本地 Skill",
        },
};
