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
        if (restoredToken) {
          myAxios.defaults.headers.common["Authorization"] =
            `Bearer ${restoredToken}`;
        } else {
          useAuthStore.setState({
            isLoggedIn: !config.appConfig.requireAuth,
            userInfo: null,
            token: null,
            verificationToken: null,
          });
          delete myAxios.defaults.headers.common["Authorization"];
        }

        // Check if there's a token in IndexedDB
        const token = await idbManager.getData("settings", "auth_token");

        if (token) {
          // Set token in axios headers for future requests
          myAxios.defaults.headers.common["Authorization"] = `Bearer ${token}`;

          // If token exists, get user info
          await getUserInfo();
        }

        setIsInitialized(true);
      } catch (err) {
        console.error("Error initializing auth:", err);
        setError(
          err instanceof Error ? err : new Error("Failed to initialize auth"),
        );

        // Clear token if authentication fails
        await idbManager.deleteData("settings", "auth_token");
        delete myAxios.defaults.headers.common["Authorization"];
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [getUserInfo]);

  return { isInitialized, isLoading, error };
};
