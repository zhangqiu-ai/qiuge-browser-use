import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WorkspaceState {
  lastVisitedPathByProfile: Record<string, string>;
  expandedKeysByProfile: Record<string, string[]>;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
  saveLastVisitedPath: (profileId: string, path: string) => void;
  getLastVisitedPath: (profileId: string) => string | null;
  saveExpandedKeys: (profileId: string, keys: string[]) => void;
  getExpandedKeys: (profileId: string) => string[];
  setSidebarWidth: (width: number) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

const DEFAULT_SIDEBAR_WIDTH = 320;
const normalizeKeys = (keys: string[]) => Array.from(new Set(keys));

const isSameStringArray = (left: string[], right: string[]) =>
  left.length === right.length &&
  left.every((item, index) => item === right[index]);

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      lastVisitedPathByProfile: {},
      expandedKeysByProfile: {},
      sidebarWidth: DEFAULT_SIDEBAR_WIDTH,
      sidebarCollapsed: false,

      saveLastVisitedPath: (profileId, path) => {
        if (!profileId || !path) return;
        set((state) => {
          if (state.lastVisitedPathByProfile[profileId] === path) {
            return state;
          }

          return {
            lastVisitedPathByProfile: {
              ...state.lastVisitedPathByProfile,
              [profileId]: path,
            },
          };
        });
      },

      getLastVisitedPath: (profileId) =>
        get().lastVisitedPathByProfile[profileId] || null,

      saveExpandedKeys: (profileId, keys) => {
        if (!profileId) return;
        const normalizedKeys = normalizeKeys(keys);
        set((state) => {
          if (
            isSameStringArray(
              state.expandedKeysByProfile[profileId] || [],
              normalizedKeys,
            )
          ) {
            return state;
          }

          return {
            expandedKeysByProfile: {
              ...state.expandedKeysByProfile,
              [profileId]: normalizedKeys,
            },
          };
        });
      },

      getExpandedKeys: (profileId) =>
        get().expandedKeysByProfile[profileId] || [],

      setSidebarWidth: (width) => {
        if (!Number.isFinite(width)) return;
        set((state) =>
          state.sidebarWidth === width ? state : { sidebarWidth: width },
        );
      },

      setSidebarCollapsed: (collapsed) => {
        set((state) =>
          state.sidebarCollapsed === collapsed
            ? state
            : { sidebarCollapsed: collapsed },
        );
      },
    }),
    {
      name: "workspace-navigation-storage",
    },
  ),
);
