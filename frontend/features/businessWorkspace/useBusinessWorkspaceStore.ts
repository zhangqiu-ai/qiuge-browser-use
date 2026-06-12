import { create } from "zustand";
import type {
  BusinessWorkspaceCompletion,
  BusinessWorkspaceTaskRequest,
  BusinessWorkspaceTab,
} from "./types";

const MAX_BUSINESS_WORKSPACE_TABS = 6;

const createTabId = () =>
  `business-workspace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const findReusableTab = (
  tabs: BusinessWorkspaceTab[],
  request: BusinessWorkspaceTaskRequest,
) => {
  if (!request.entityId) return null;
  return (
    tabs.find(
      (tab) => tab.entity === request.entity && tab.entityId === request.entityId,
    ) || null
  );
};

interface BusinessWorkspaceState {
  tabs: BusinessWorkspaceTab[];
  activeTabId: string | null;
  lastCompletion: BusinessWorkspaceCompletion | null;
  openTask: (request: BusinessWorkspaceTaskRequest) => string | null;
  closeTab: (tabId: string, options?: { force?: boolean }) => boolean;
  closeAllTabs: (options?: { force?: boolean }) => boolean;
  setActiveTab: (tabId: string) => void;
  setDirty: (tabId: string, dirty: boolean) => void;
  updateTab: (tabId: string, updates: Partial<BusinessWorkspaceTab>) => void;
  completeTask: (
    tabId: string,
    completion: Omit<BusinessWorkspaceCompletion, "seq" | "tabId">,
  ) => void;
  hasDirtyTabs: () => boolean;
}

export const useBusinessWorkspaceStore = create<BusinessWorkspaceState>(
  (set, get) => ({
    tabs: [],
    activeTabId: null,
    lastCompletion: null,

    openTask: (request) => {
      const reusableTab = findReusableTab(get().tabs, request);
      if (reusableTab) {
        set({
          activeTabId: reusableTab.id,
          tabs: get().tabs.map((tab) =>
            tab.id === reusableTab.id
              ? { ...tab, mode: request.mode, updatedAt: Date.now() }
              : tab,
          ),
        });
        return reusableTab.id;
      }

      const currentTabs = get().tabs;
      if (currentTabs.length >= MAX_BUSINESS_WORKSPACE_TABS) {
        return null;
      }

      const tab: BusinessWorkspaceTab = {
        ...request,
        id: createTabId(),
        dirty: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      set({ tabs: [...currentTabs, tab], activeTabId: tab.id });
      return tab.id;
    },

    closeTab: (tabId, options) => {
      const tab = get().tabs.find((item) => item.id === tabId);
      if (!tab) return true;
      if (tab.dirty && !options?.force) return false;

      const nextTabs = get().tabs.filter((item) => item.id !== tabId);
      const activeTabId =
        get().activeTabId === tabId
          ? nextTabs[nextTabs.length - 1]?.id || null
          : get().activeTabId;
      set({ tabs: nextTabs, activeTabId });
      return true;
    },

    closeAllTabs: (options) => {
      if (!options?.force && get().hasDirtyTabs()) return false;
      set({ tabs: [], activeTabId: null });
      return true;
    },

    setActiveTab: (tabId) => {
      if (!get().tabs.some((tab) => tab.id === tabId)) return;
      set({ activeTabId: tabId });
    },

    setDirty: (tabId, dirty) => {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === tabId && tab.dirty !== dirty
            ? { ...tab, dirty, updatedAt: Date.now() }
            : tab,
        ),
      }));
    },

    updateTab: (tabId, updates) => {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === tabId
            ? { ...tab, ...updates, id: tab.id, updatedAt: Date.now() }
            : tab,
        ),
      }));
    },

    completeTask: (tabId, completion) => {
      const seq = (get().lastCompletion?.seq || 0) + 1;
      const lastCompletion: BusinessWorkspaceCompletion = {
        ...completion,
        seq,
        tabId,
      };
      set((state) => ({
        lastCompletion,
        tabs: state.tabs.map((tab) =>
          tab.id === tabId
            ? {
                ...tab,
                dirty: false,
                mode: "view",
                entityId: completion.entityId,
                title: undefined,
                subtitle: undefined,
                updatedAt: Date.now(),
              }
            : tab,
        ),
      }));
    },

    hasDirtyTabs: () => get().tabs.some((tab) => tab.dirty),
  }),
);

export const confirmDiscardBusinessWorkspaceChanges = () =>
  window.confirm("还有未保存的工作区内容，确定要放弃这些更改吗？");
