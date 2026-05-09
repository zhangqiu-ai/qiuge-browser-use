import { useEffect, useState } from "react";

import { useAuthStore } from "../../stores";
import { idbManager } from "../../db";
import { myAxios } from "../../common/utils";
import { useBackendServerStore } from "../../stores";
import {
  getActiveServerProfileIdFromStorage,
  restoreAuthSnapshotForProfile,
} from "../../common/utils/slice/serverSession";
import config from "../../../config";

const REMOTE_STARTUP_HEALTH_TIMEOUT_MS = 2500;
const STARTUP_AUTH_REQUEST_TIMEOUT_MS = 2500;
const LOCAL_SERVER_PROFILE_ID = "local-server";

export const useInitAuth = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const getUserInfo = useAuthStore((state) => state.getUserInfo);

  useEffect(() => {
    const init = async () => {
      try {
        setIsLoading(true);
        const backendServerStore = useBackendServerStore.getState();
        await backendServerStore.syncProfilesFromIpc();

        let activeProfile = backendServerStore.getActiveProfile();
        if (activeProfile.mode === "remote") {
          const reachability = await backendServerStore.testServerProfile(
            activeProfile,
            {
              timeoutMs: REMOTE_STARTUP_HEALTH_TIMEOUT_MS,
            },
          );

          if (!reachability.ok) {
            console.warn(
              `[useInitAuth] Active remote profile ${activeProfile.host}:${activeProfile.port} unreachable during startup, falling back to local server.`,
            );
            await backendServerStore.activateServerProfile(
              LOCAL_SERVER_PROFILE_ID,
            );
            activeProfile = backendServerStore.getActiveProfile();
          }
        }

        const activeProfileId =
          activeProfile.id || getActiveServerProfileIdFromStorage();
        const restoredToken =
          await restoreAuthSnapshotForProfile(activeProfileId);
        const token =
          restoredToken || (await idbManager.getData("settings", "auth_token"));

        if (token) {
          myAxios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
          useAuthStore.setState({
            token,
            isLoggedIn: false,
            userInfo: null,
          });

          const maxAttempts = 6;
          for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
            const ok = await getUserInfo({
              silent: true,
              preserveSessionOnNetworkError: true,
              timeoutMs: STARTUP_AUTH_REQUEST_TIMEOUT_MS,
            });
            if (ok) {
              break;
            }

            if (!useAuthStore.getState().token) {
              break;
            }

            if (attempt < maxAttempts - 1) {
              await new Promise((resolve) => setTimeout(resolve, 800));
            }
          }
        } else {
          useAuthStore.setState({
            isLoggedIn: !config.appConfig.requireAuth,
            userInfo: null,
            token: null,
            verificationToken: null,
          });
          delete myAxios.defaults.headers.common["Authorization"];
        }

        setIsInitialized(true);
      } catch (err) {
        console.error("Error initializing auth:", err);
        setError(
          err instanceof Error ? err : new Error("Failed to initialize auth"),
        );
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [getUserInfo]);

  return { isInitialized, isLoading, error };
};
