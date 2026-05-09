import { create } from "zustand";

type AiToolState = {
  enabled: false;
};

export const useAiToolStore = create<AiToolState>(() => ({
  enabled: false,
}));
