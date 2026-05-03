import {
  AI_SKILL_EXECUTION_DISABLED,
  AiRuntimeError,
} from "../../../shared/ai";

export const localSkillRunner = {
  async runSkill() {
    throw new AiRuntimeError(
      AI_SKILL_EXECUTION_DISABLED,
      "AI skill execution is defined but hidden in this release.",
    );
  },
};
