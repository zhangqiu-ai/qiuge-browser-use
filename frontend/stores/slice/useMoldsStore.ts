import { create } from "zustand";
import { moldService } from "../../api";
import { Mold, MoldQuery } from "../../api/slice/mold/types";

interface MoldsState {
  molds: Mold[];
  count: number;
  isLoading: boolean;
  error: string | null;
}

interface MoldsActions {
  fetchMolds: (params: MoldQuery) => Promise<void>;
}

export const useMoldsStore = create<MoldsState & MoldsActions>((set) => ({
  molds: [],
  count: 0,
  isLoading: false,
  error: null,
  fetchMolds: async (params: MoldQuery) => {
    set({ isLoading: true, error: null });
    try {
      const response = await moldService.getMolds(params);
      set({
        molds: response.data,
        count: response.count,
        isLoading: false,
      });
    } catch (err: any) {
      set({
        isLoading: false,
        error: err.message || "Failed to fetch molds.",
      });
    }
  },
}));
