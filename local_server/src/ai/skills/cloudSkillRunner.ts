import {
  AI_SKILL_EXECUTION_DISABLED,
  AiRuntimeError,
} from "../../../../shared/ai";

export class CloudSkillRunner {
  async runSkill() {
    throw new AiRuntimeError(
      AI_SKILL_EXECUTION_DISABLED,
      "Cloud AI skill execution is reserved but not enabled.",
    );
  }
}
