import { create } from "zustand";

type AiSkillState = {
  enabled: false;
};

export const useAiSkillStore = create<AiSkillState>(() => ({
  enabled: false,
}));
