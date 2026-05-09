import type { AiSkillDefinition } from "../../contracts";
import { fileEditingSkill } from "./fileEditingSkill";
import { folderSummarySkill } from "./folderSummarySkill";
import { imageGenerationSkill } from "./imageGenerationSkill";
import { translationSkill } from "./translationSkill";

export const AI_SKILL_DEFINITIONS: AiSkillDefinition[] = [
  folderSummarySkill,
  fileEditingSkill,
  imageGenerationSkill,
  translationSkill,
];

export * from "./fileEditingSkill";
export * from "./folderSummarySkill";
export * from "./imageGenerationSkill";
export * from "./translationSkill";
