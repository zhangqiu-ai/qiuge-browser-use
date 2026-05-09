import { create } from "zustand";

type AiMcpState = {
  enabled: false;
};

export const useAiMcpStore = create<AiMcpState>(() => ({
  enabled: false,
}));
