import { useEffect } from "react";

import { rendererIpc } from "../../ipc";
import { useGlobalStore } from "../../stores";

export const useAppUpdate = () => {
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);
  const setUpdateState = useGlobalStore((state) => state.setUpdateState);

  useEffect(() => {
    if (!isElectronEnv || !window.ipcRenderer) {
      return;
    }

    let isMounted = true;

    void rendererIpc
      .getUpdateState()
      .then((state) => {
        if (isMounted) {
          setUpdateState(state);
        }
      })
      .catch((error) => {
        console.error("Failed to read update state:", error);
      });

    const unsubscribe = rendererIpc.onUpdateStateChanged((state) => {
      setUpdateState(state);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isElectronEnv, setUpdateState]);
};
