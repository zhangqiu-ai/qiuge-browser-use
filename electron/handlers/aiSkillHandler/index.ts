import { localSkillRegistry, localSkillRunner } from "../../ai-runtime";

export const aiSkillHandler = {
  listDefinitions: async () => ({
    success: true,
    skills: localSkillRegistry.listDefinitions(),
  }),

  runSkill: async (request?: unknown) => {
    void request;
    try {
      const result = await localSkillRunner.runSkill();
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
