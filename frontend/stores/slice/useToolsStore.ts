import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  FileAssistantBookmark,
  FileAssistantColumnKey,
  FileAssistantColumnWidthState,
  FileAssistantGroup,
  FileAssistantSite,
  LocalFavoriteItem,
  LocalPathShortcutItem,
  ToolKey,
} from "../../types";

const createId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const now = () => new Date().toISOString();

const createDefaultGroup = (): FileAssistantGroup => {
  const timestamp = now();
  return {
    id: createId(),
    name: "默认站点组",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
};

const createDefaultSite = (groupId: string): FileAssistantSite => {
  const timestamp = now();
  return {
    id: createId(),
    groupId,
    name: "新建站点",
    connectionType: "ftp",
    host: "",
    port: 21,
    loginType: "normal",
    username: "",
    password: "",
    remotePath: "/",
    localPath: "",
    proxyMode: "global",
    timezone: "auto",
    comment: "",
    options: {
      encoding: "utf-8",
      showHiddenFiles: false,
      preserveTimestamps: true,
      useExplicitFtps: true,
    },
    connection: {
      retryCount: 1,
      readyTimeoutMs: 20000,
      secure: false,
    },
    transfer: {
      passiveMode: true,
      concurrentTransfers: 1,
      keepAliveSeconds: 15,
      connectTimeoutMs: 20000,
      useCompression: false,
    },
    ftp: {
      initialDirectory: "/",
      transferMode: "auto",
    },
    smb: {
      shareName: "",
      domain: "",
      mountPath: "",
      authMode: "system",
    },
    bookmarks: [],
    stats: {
      createdAt: timestamp,
      updatedAt: timestamp,
      connectCount: 0,
    },
  };
};

const DEFAULT_FILE_ASSISTANT_COLUMN_WIDTHS: FileAssistantColumnWidthState = {
  local: {
    name: 224,
    type: 64,
    modifiedAt: 152,
    size: 84,
  },
  remote: {
    name: 224,
    type: 64,
    modifiedAt: 152,
    size: 84,
  },
};

const normalizeColumnWidths = (
  widths?: Partial<
    Record<"local" | "remote", Partial<Record<FileAssistantColumnKey, number>>>
  >,
): FileAssistantColumnWidthState => ({
  local: {
    ...DEFAULT_FILE_ASSISTANT_COLUMN_WIDTHS.local,
    ...(widths?.local || {}),
  },
  remote: {
    ...DEFAULT_FILE_ASSISTANT_COLUMN_WIDTHS.remote,
    ...(widths?.remote || {}),
  },
});

const normalizeSites = (sites?: FileAssistantSite[]) =>
  (sites || []).map((site) => ({
    ...site,
    smb: {
      shareName: site.smb?.shareName || "",
      domain: site.smb?.domain || "",
      mountPath: site.smb?.mountPath || "",
      authMode:
        site.smb?.authMode ||
        (site.username || site.password || site.smb?.domain
          ? "account"
          : "system"),
    },
  }));

const hideHiddenFilesByDefault = (sites?: FileAssistantSite[]) =>
  normalizeSites(sites).map((site) => ({
    ...site,
    options: {
      ...site.options,
      showHiddenFiles: false,
    },
  }));

type ToolsState = {
  activeTool: ToolKey;
  groups: FileAssistantGroup[];
  sites: FileAssistantSite[];
  fileAssistantFavorites: LocalFavoriteItem[];
  localPathShortcuts: LocalPathShortcutItem[];
  remotePathShortcuts: LocalPathShortcutItem[];
  fileAssistantPaneRatio: number;
  lanAssistantPaneRatio: number;
  lanAssistantQueueCollapsed: boolean;
  lanAssistantSyncBrowseEnabled: boolean;
  lanAssistantSyncBrowseShortcut: string;
  fileAssistantColumnWidths: FileAssistantColumnWidthState;
  activeSiteId: string | null;
  searchKeyword: string;
  sortMode: "name" | "recent";
  configTab: string;
  setActiveTool: (tool: ToolKey) => void;
  setActiveSiteId: (siteId: string | null) => void;
  setSearchKeyword: (keyword: string) => void;
  setSortMode: (mode: "name" | "recent") => void;
  setConfigTab: (key: string) => void;
  setFileAssistantPaneRatio: (ratio: number) => void;
  setLanAssistantPaneRatio: (ratio: number) => void;
  setLanAssistantQueueCollapsed: (collapsed: boolean) => void;
  setLanAssistantSyncBrowseEnabled: (enabled: boolean) => void;
  setLanAssistantSyncBrowseShortcut: (shortcut: string) => void;
  setFileAssistantColumnWidth: (
    target: "local" | "remote",
    column: FileAssistantColumnKey,
    width: number,
  ) => void;
  addFileAssistantFavorite: (
    favorite: Omit<LocalFavoriteItem, "id" | "createdAt">,
  ) => void;
  updateFileAssistantFavorite: (
    favoriteId: string,
    patch: Partial<Omit<LocalFavoriteItem, "id" | "sourcePath" | "createdAt">>,
  ) => void;
  reorderFileAssistantFavorite: (
    sourceFavoriteId: string,
    targetFavoriteId: string,
  ) => void;
  deleteFileAssistantFavorite: (favoriteId: string) => void;
  addLocalPathShortcut: (
    shortcut: Omit<LocalPathShortcutItem, "id" | "createdAt">,
  ) => boolean;
  deleteLocalPathShortcut: (shortcutId: string) => void;
  addRemotePathShortcut: (
    shortcut: Omit<LocalPathShortcutItem, "id" | "createdAt">,
  ) => boolean;
  deleteRemotePathShortcut: (shortcutId: string) => void;
  ensureSeedData: () => void;
  addGroup: (name?: string) => string;
  updateGroup: (groupId: string, patch: Partial<FileAssistantGroup>) => void;
  deleteGroup: (groupId: string) => void;
  addSite: (groupId?: string) => string;
  updateSite: (siteId: string, patch: Partial<FileAssistantSite>) => void;
  updateSiteField: <K extends keyof FileAssistantSite>(
    siteId: string,
    field: K,
    value: FileAssistantSite[K],
  ) => void;
  deleteSite: (siteId: string) => void;
  addBookmark: (
    siteId: string,
    bookmark: Omit<FileAssistantBookmark, "id" | "createdAt">,
  ) => void;
  updateBookmark: (
    siteId: string,
    bookmarkId: string,
    patch: Partial<FileAssistantBookmark>,
  ) => void;
  deleteBookmark: (siteId: string, bookmarkId: string) => void;
  markSiteConnected: (siteId: string) => void;
  markSiteError: (siteId: string, error: string) => void;
};

export const useToolsStore = create<ToolsState>()(
  persist(
    (set, get) => ({
      activeTool: "file-assistant",
      groups: [],
      sites: [],
      fileAssistantFavorites: [],
      localPathShortcuts: [],
      remotePathShortcuts: [],
      fileAssistantPaneRatio: 0.36,
      lanAssistantPaneRatio: 0.5,
      lanAssistantQueueCollapsed: true,
      lanAssistantSyncBrowseEnabled: false,
      lanAssistantSyncBrowseShortcut: "",
      fileAssistantColumnWidths: DEFAULT_FILE_ASSISTANT_COLUMN_WIDTHS,
      activeSiteId: null,
      searchKeyword: "",
      sortMode: "name",
      configTab: "general",
      setActiveTool: (activeTool) => set({ activeTool }),
      setActiveSiteId: (activeSiteId) => set({ activeSiteId }),
      setSearchKeyword: (searchKeyword) => set({ searchKeyword }),
      setSortMode: (sortMode) => set({ sortMode }),
      setConfigTab: (configTab) => set({ configTab }),
      setFileAssistantPaneRatio: (fileAssistantPaneRatio) =>
        set({ fileAssistantPaneRatio }),
      setLanAssistantPaneRatio: (lanAssistantPaneRatio) =>
        set({ lanAssistantPaneRatio }),
      setLanAssistantQueueCollapsed: (lanAssistantQueueCollapsed) =>
        set({ lanAssistantQueueCollapsed }),
      setLanAssistantSyncBrowseEnabled: (lanAssistantSyncBrowseEnabled) =>
        set({ lanAssistantSyncBrowseEnabled }),
      setLanAssistantSyncBrowseShortcut: (lanAssistantSyncBrowseShortcut) =>
        set({ lanAssistantSyncBrowseShortcut }),
      setFileAssistantColumnWidth: (target, column, width) => {
        if (!Number.isFinite(width)) return;
        set((state) => ({
          fileAssistantColumnWidths: {
            ...state.fileAssistantColumnWidths,
            [target]: {
              ...state.fileAssistantColumnWidths[target],
              [column]: width,
            },
          },
        }));
      },
      addFileAssistantFavorite: (favorite) => {
        set((state) => {
          const exists = state.fileAssistantFavorites.some(
            (item) => item.sourcePath === favorite.sourcePath,
          );
          if (exists) {
            return {};
          }
          return {
            fileAssistantFavorites: [
              {
                ...favorite,
                id: createId(),
                createdAt: now(),
              },
              ...state.fileAssistantFavorites,
            ],
          };
        });
      },
      updateFileAssistantFavorite: (favoriteId, patch) => {
        set((state) => ({
          fileAssistantFavorites: state.fileAssistantFavorites.map((item) =>
            item.id === favoriteId
              ? {
                  ...item,
                  ...patch,
                }
              : item,
          ),
        }));
      },
      reorderFileAssistantFavorite: (sourceFavoriteId, targetFavoriteId) => {
        if (
          !sourceFavoriteId ||
          !targetFavoriteId ||
          sourceFavoriteId === targetFavoriteId
        ) {
          return;
        }

        set((state) => {
          const sourceIndex = state.fileAssistantFavorites.findIndex(
            (item) => item.id === sourceFavoriteId,
          );
          const targetIndex = state.fileAssistantFavorites.findIndex(
            (item) => item.id === targetFavoriteId,
          );

          if (sourceIndex < 0 || targetIndex < 0) {
            return {};
          }

          const nextFavorites = [...state.fileAssistantFavorites];
          const [sourceItem] = nextFavorites.splice(sourceIndex, 1);
          nextFavorites.splice(targetIndex, 0, sourceItem);

          return {
            fileAssistantFavorites: nextFavorites,
          };
        });
      },
      deleteFileAssistantFavorite: (favoriteId) => {
        set((state) => ({
          fileAssistantFavorites: state.fileAssistantFavorites.filter(
            (item) => item.id !== favoriteId,
          ),
        }));
      },
      addLocalPathShortcut: (shortcut) => {
        let added = false;
        set((state) => {
          const normalizedTarget = shortcut.path.trim().toLowerCase();
          const exists = state.localPathShortcuts.some(
            (item) => item.path.trim().toLowerCase() === normalizedTarget,
          );
          if (exists) {
            return {};
          }
          added = true;
          return {
            localPathShortcuts: [
              ...state.localPathShortcuts,
              {
                ...shortcut,
                id: createId(),
                createdAt: now(),
              },
            ],
          };
        });
        return added;
      },
      deleteLocalPathShortcut: (shortcutId) => {
        set((state) => ({
          localPathShortcuts: state.localPathShortcuts.filter(
            (item) => item.id !== shortcutId,
          ),
        }));
      },
      addRemotePathShortcut: (shortcut) => {
        let added = false;
        set((state) => {
          const normalizedTarget = shortcut.path.trim().toLowerCase();
          const exists = state.remotePathShortcuts.some(
            (item) =>
              item.path.trim().toLowerCase() === normalizedTarget &&
              (item.siteId || "") === (shortcut.siteId || ""),
          );
          if (exists) {
            return {};
          }
          added = true;
          return {
            remotePathShortcuts: [
              ...state.remotePathShortcuts,
              {
                ...shortcut,
                id: createId(),
                createdAt: now(),
              },
            ],
          };
        });
        return added;
      },
      deleteRemotePathShortcut: (shortcutId) => {
        set((state) => ({
          remotePathShortcuts: state.remotePathShortcuts.filter(
            (item) => item.id !== shortcutId,
          ),
        }));
      },
      ensureSeedData: () => {
        const state = get();
        if (state.groups.length > 0) {
          return;
        }
        const group = createDefaultGroup();
        set({
          groups: [group],
          sites: [],
          activeSiteId: null,
        });
      },
      addGroup: (name) => {
        const timestamp = now();
        const group: FileAssistantGroup = {
          id: createId(),
          name: name?.trim() || "新建分组",
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        set((state) => ({
          groups: [...state.groups, group],
        }));
        return group.id;
      },
      updateGroup: (groupId, patch) => {
        set((state) => ({
          groups: state.groups.map((group) =>
            group.id === groupId
              ? {
                  ...group,
                  ...patch,
                  updatedAt: now(),
                }
              : group,
          ),
        }));
      },
      deleteGroup: (groupId) => {
        set((state) => {
          const remainingSites = state.sites.filter(
            (site) => site.groupId !== groupId,
          );
          const nextActiveSiteId = remainingSites.some(
            (site) => site.id === state.activeSiteId,
          )
            ? state.activeSiteId
            : remainingSites[0]?.id || null;
          return {
            groups: state.groups.filter((group) => group.id !== groupId),
            sites: remainingSites,
            activeSiteId: nextActiveSiteId,
          };
        });
      },
      addSite: (groupId) => {
        const targetGroupId =
          groupId || get().groups[0]?.id || get().addGroup("默认站点组");
        const site = createDefaultSite(targetGroupId);
        set((state) => ({
          sites: [...state.sites, site],
          activeSiteId: site.id,
        }));
        return site.id;
      },
      updateSite: (siteId, patch) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  ...patch,
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                  },
                }
              : site,
          ),
        }));
      },
      updateSiteField: (siteId, field, value) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  [field]: value,
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                  },
                }
              : site,
          ),
        }));
      },
      deleteSite: (siteId) => {
        set((state) => {
          const nextSites = state.sites.filter((site) => site.id !== siteId);
          return {
            sites: nextSites,
            activeSiteId:
              state.activeSiteId === siteId
                ? nextSites[0]?.id || null
                : state.activeSiteId,
          };
        });
      },
      addBookmark: (siteId, bookmark) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  bookmarks: [
                    ...site.bookmarks,
                    {
                      ...bookmark,
                      id: createId(),
                      createdAt: now(),
                    },
                  ],
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                  },
                }
              : site,
          ),
        }));
      },
      updateBookmark: (siteId, bookmarkId, patch) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  bookmarks: site.bookmarks.map((bookmark) =>
                    bookmark.id === bookmarkId
                      ? { ...bookmark, ...patch }
                      : bookmark,
                  ),
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                  },
                }
              : site,
          ),
        }));
      },
      deleteBookmark: (siteId, bookmarkId) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  bookmarks: site.bookmarks.filter(
                    (bookmark) => bookmark.id !== bookmarkId,
                  ),
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                  },
                }
              : site,
          ),
        }));
      },
      markSiteConnected: (siteId) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                    lastConnectedAt: now(),
                    connectCount: site.stats.connectCount + 1,
                    lastError: undefined,
                  },
                }
              : site,
          ),
        }));
      },
      markSiteError: (siteId, error) => {
        set((state) => ({
          sites: state.sites.map((site) =>
            site.id === siteId
              ? {
                  ...site,
                  stats: {
                    ...site.stats,
                    updatedAt: now(),
                    lastError: error,
                  },
                }
              : site,
          ),
        }));
      },
    }),
    {
      name: "tools-storage",
      version: 1,
      migrate: (persistedState: unknown, version) => {
        const state = persistedState as Partial<ToolsState> | undefined;
        if (!state) {
          return persistedState;
        }

        return {
          ...state,
          sites:
            version < 1
              ? hideHiddenFilesByDefault(state.sites)
              : normalizeSites(state.sites),
          fileAssistantColumnWidths: normalizeColumnWidths(
            state.fileAssistantColumnWidths,
          ),
        };
      },
      merge: (persistedState, currentState) => {
        const state = persistedState as Partial<ToolsState> | undefined;
        return {
          ...currentState,
          ...(state || {}),
          sites: state?.sites
            ? normalizeSites(state.sites)
            : currentState.sites,
          fileAssistantColumnWidths: normalizeColumnWidths(
            state?.fileAssistantColumnWidths,
          ),
        };
      },
      partialize: (state) => ({
        activeTool: state.activeTool,
        groups: state.groups,
        sites: state.sites,
        fileAssistantFavorites: state.fileAssistantFavorites,
        localPathShortcuts: state.localPathShortcuts,
        remotePathShortcuts: state.remotePathShortcuts,
        fileAssistantPaneRatio: state.fileAssistantPaneRatio,
        lanAssistantPaneRatio: state.lanAssistantPaneRatio,
        lanAssistantQueueCollapsed: state.lanAssistantQueueCollapsed,
        lanAssistantSyncBrowseEnabled: state.lanAssistantSyncBrowseEnabled,
        lanAssistantSyncBrowseShortcut: state.lanAssistantSyncBrowseShortcut,
        fileAssistantColumnWidths: state.fileAssistantColumnWidths,
        activeSiteId: state.activeSiteId,
        searchKeyword: state.searchKeyword,
        sortMode: state.sortMode,
        configTab: state.configTab,
      }),
    },
  ),
);
