// stores/globalStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
import rendererConfig from "../../../config";
interface GlobalStore {
  downloadProgress: number;
  appLatestYml: string;
  setDownloadProgress: (value: number) => void;
  setAppLatestYml: (value: string) => void;
}

export const useGlobalStore = create<GlobalStore>()(
  persist(
    (set) => ({
      downloadProgress: -1,
      appLatestYml: "",

      setDownloadProgress: (value: number) => {
        set({ downloadProgress: value });
      },

      setAppLatestYml: (value: string) => {
        set({ appLatestYml: value });
      },
    }),
    {
      name: rendererConfig.localStorageKeys.globalStorage,
    },
  ),
);
