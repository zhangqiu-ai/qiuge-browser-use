import { create } from "zustand";

type AiUsageState = {
  records: unknown[];
};

export const useAiUsageStore = create<AiUsageState>(() => ({
  records: [],
}));
