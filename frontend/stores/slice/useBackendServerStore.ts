import { create } from "zustand";
import { persist } from "zustand/middleware";
import { systemApi } from "../../api";
import { rendererIpc } from "../../ipc";
import type { ServerProfile } from "../../ipc/appIpc";
import { getLegacyBackendServerConfig } from "../../common/utils/slice/serverSession";

const STORE_NAME = "backend-server-storage";
const LOCAL_SERVER_PROFILE_ID = "local-server";
const STARTUP_STATUS_TIMEOUT_MS = 2500;

const getDefaultLocalServerProfile = (): ServerProfile => ({
  id: LOCAL_SERVER_PROFILE_ID,
  name: "默认工作台",
  mode: "local",
  iconKey: "desktop",
  host: "localhost",
  port: "8008",
  enabled: true,
  isBuiltIn: true,
  lastHealthStatus: "unknown",
});

const normalizeProfiles = (profiles: ServerProfile[]): ServerProfile[] => {
  const localProfile = getDefaultLocalServerProfile();
  const remoteProfiles = Array.isArray(profiles)
    ? profiles
        .filter((profile) => profile.id !== LOCAL_SERVER_PROFILE_ID)
        .map(
          (profile): ServerProfile => ({
            ...profile,
            mode: profile.mode === "remote" ? "remote" : "local",
            iconKey:
              typeof profile.iconKey === "string" && profile.iconKey.trim()
                ? profile.iconKey.trim()
                : profile.mode === "remote"
                  ? "global"
                  : "desktop",
            enabled: profile.enabled !== false,
            isBuiltIn: !!profile.isBuiltIn,
            host: profile.host || "localhost",
            port: profile.port || "8008",
            lastHealthStatus:
              profile.lastHealthStatus === "healthy" ||
              profile.lastHealthStatus === "unreachable"
                ? profile.lastHealthStatus
                : "unknown",
            workspaceInstanceId: profile.workspaceInstanceId,
            workspaceFingerprint: profile.workspaceFingerprint,
            trustedAt: profile.trustedAt,
            lastVerifiedAt: profile.lastVerifiedAt,
          }),
        )
    : [];
  return [localProfile, ...remoteProfiles];
};

interface BackendServerStore {
  isStartBackendService: boolean;
  isLoaded: boolean;
  profiles: ServerProfile[];
  activeServerProfileId: string;
  initBackendServiceStatus: () => Promise<void>;
  syncProfilesFromIpc: () => Promise<void>;
  saveServerProfile: (
    profile: Partial<ServerProfile>,
  ) => Promise<ServerProfile[]>;
  deleteServerProfile: (profileId: string) => Promise<ServerProfile[]>;
  activateServerProfile: (profileId: string) => Promise<ServerProfile | null>;
  testServerProfile: (
    profile: Partial<ServerProfile>,
    options?: { timeoutMs?: number },
  ) => Promise<{
    ok: boolean;
    status: number;
    message: string;
  }>;
  getActiveProfile: () => ServerProfile;
  getBackendUrl: () => string;
}

export const useBackendServerStore = create<BackendServerStore>()(
  persist(
    (set, get) => ({
      isStartBackendService: false,
      isLoaded: false,
      profiles: [getDefaultLocalServerProfile()],
      activeServerProfileId: LOCAL_SERVER_PROFILE_ID,

      initBackendServiceStatus: async () => {
        try {
          const status = await systemApi.getPlayActionStatus({
            timeoutMs: STARTUP_STATUS_TIMEOUT_MS,
          });
          set({ isStartBackendService: !!status });
        } catch (error) {
          console.error("Error getting backend service status:", error);
          set({ isStartBackendService: false });
        }
      },

      syncProfilesFromIpc: async () => {
        try {
          const result = await rendererIpc.getServerProfiles();
          let profiles = normalizeProfiles(result?.profiles || []);
          let activeServerProfileId =
            result?.activeServerProfileId || LOCAL_SERVER_PROFILE_ID;

          const legacy = getLegacyBackendServerConfig();
          const hasLegacyRemote =
            legacy &&
            !profiles.some(
              (profile) =>
                profile.mode === "remote" &&
                profile.host === legacy.customBackendIp &&
                profile.port === legacy.customBackendPort,
            );

          if (hasLegacyRemote && legacy) {
            const saved = await rendererIpc.saveServerProfile({
              name: `远程服务器 ${legacy.customBackendIp}`,
              mode: "remote",
              host: legacy.customBackendIp,
              port: legacy.customBackendPort,
              enabled: true,
            });
            profiles = normalizeProfiles(saved.profiles || []);
            activeServerProfileId =
              saved.activeServerProfileId || activeServerProfileId;
            const migrated = profiles.find(
              (profile) =>
                profile.mode === "remote" &&
                profile.host === legacy.customBackendIp &&
                profile.port === legacy.customBackendPort,
            );
            if (migrated) {
              const activated = await rendererIpc.activateServerProfile(
                migrated.id,
              );
              activeServerProfileId = activated.id;
              profiles = profiles.map((profile) =>
                profile.id === activated.id ? activated : profile,
              );
            }
          }

          set({
            profiles,
            activeServerProfileId,
            isLoaded: true,
          });
        } catch (error) {
          console.error("Failed to sync server profiles:", error);
          set({
            profiles: [getDefaultLocalServerProfile()],
            activeServerProfileId: LOCAL_SERVER_PROFILE_ID,
            isLoaded: true,
          });
        }
      },

      saveServerProfile: async (profile) => {
        const result = await rendererIpc.saveServerProfile(profile);
        const profiles = normalizeProfiles(result.profiles || []);
        set({
          profiles,
          activeServerProfileId:
            result.activeServerProfileId || get().activeServerProfileId,
        });
        return profiles;
      },

      deleteServerProfile: async (profileId) => {
        const result = await rendererIpc.deleteServerProfile(profileId);
        const profiles = normalizeProfiles(result.profiles || []);
        set({
          profiles,
          activeServerProfileId:
            result.activeServerProfileId || LOCAL_SERVER_PROFILE_ID,
        });
        return profiles;
      },

      activateServerProfile: async (profileId) => {
        const activated = await rendererIpc.activateServerProfile(profileId);
        set((state) => ({
          activeServerProfileId: activated.id,
          profiles: normalizeProfiles(
            state.profiles.map((profile) =>
              profile.id === activated.id ? activated : profile,
            ),
          ),
        }));
        return activated;
      },

      testServerProfile: async (profile, options) => {
        const result = await rendererIpc.testServerProfile(profile, options);
        if (profile.id) {
          set((state) => ({
            profiles: state.profiles.map((item) =>
              item.id === profile.id
                ? {
                    ...item,
                    lastHealthStatus: result.ok ? "healthy" : "unreachable",
                  }
                : item,
            ),
          }));
        }
        return result;
      },

      getActiveProfile: () => {
        const { profiles, activeServerProfileId } = get();
        return (
          profiles.find((profile) => profile.id === activeServerProfileId) ||
          getDefaultLocalServerProfile()
        );
      },

      getBackendUrl: () => {
        const active = get().getActiveProfile();
        return `http://${active.host}:${active.port}`;
      },
    }),
    {
      name: STORE_NAME,
      partialize: (state) => ({
        profiles: state.profiles,
        activeServerProfileId: state.activeServerProfileId,
      }),
    },
  ),
);
