import type { AiSkillDefinition } from "../../contracts";
import {
  businessEditSkill,
  businessDataQaSkill,
  dailyTaskSummarySkill,
  quotationDraftSkill,
  taskFollowUpSkill,
} from "./businessSkills";
import { fileEditingSkill } from "./fileEditingSkill";
import { folderSummarySkill } from "./folderSummarySkill";
import { imageGenerationSkill } from "./imageGenerationSkill";
import { translationSkill } from "./translationSkill";

export const AI_SKILL_DEFINITIONS: AiSkillDefinition[] = [
  translationSkill,
  imageGenerationSkill,
  folderSummarySkill,
  fileEditingSkill,
  businessDataQaSkill,
  taskFollowUpSkill,
  quotationDraftSkill,
  businessEditSkill,
  dailyTaskSummarySkill,
];

export * from "./businessSkills";
export * from "./fileEditingSkill";
export * from "./folderSummarySkill";
export * from "./imageGenerationSkill";
export * from "./translationSkill";
