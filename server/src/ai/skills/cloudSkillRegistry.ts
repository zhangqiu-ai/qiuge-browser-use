import { AI_SKILL_DEFINITIONS } from "../../../../shared/ai";

export class CloudSkillRegistry {
  listDefinitions() {
    return AI_SKILL_DEFINITIONS.filter(
      (skill) =>
        skill.executionScope === "cloud" ||
        skill.executionScope === "local-or-cloud",
    );
  }
}
