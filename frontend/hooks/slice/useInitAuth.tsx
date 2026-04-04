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

export const useInitAuth = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const getUserInfo = useAuthStore((state) => state.getUserInfo);

  useEffect(() => {
    const init = async () => {
      try {
        setIsLoading(true);
        await useBackendServerStore.getState().syncProfilesFromIpc();
        const activeProfileId = getActiveServerProfileIdFromStorage();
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
