import config from "../../../config";

const { aiSkillKeys } = config.ipcKeys;

const invoke = async <T>(channel: string, ...args: unknown[]) => {
  if (!window.ipcRenderer?.invoke) {
    throw new Error("AI skill IPC is unavailable in web mode.");
  }
  return (await window.ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiSkillClient = {
  listDefinitions: async () => await invoke(aiSkillKeys.listDefinitions),
  runSkill: async (request: unknown) =>
    await invoke(aiSkillKeys.runSkill, request),
};
