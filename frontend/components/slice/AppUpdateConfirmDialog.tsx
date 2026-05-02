import { useTranslation } from "react-i18next";

import { rendererIpc } from "../../ipc";
import { useGlobalStore } from "../../stores";
import { UiConfirmDialog } from "../ui";
import { uiToast } from "../ui/toast";

export const AppUpdateConfirmDialog = () => {
  const { t } = useTranslation();
  const isOpen = useGlobalStore((state) => state.isUpdatePromptOpen);
  const updateState = useGlobalStore((state) => state.updateState);
  const closeUpdatePrompt = useGlobalStore((state) => state.closeUpdatePrompt);
  const dismissCurrentUpdatePrompt = useGlobalStore(
    (state) => state.dismissCurrentUpdatePrompt,
  );

  const handleOpenChange = (open: boolean) => {
    if (open) {
      return;
    }

    dismissCurrentUpdatePrompt();
  };

  const handleInstall = async () => {
    try {
      await rendererIpc.installDownloadedUpdate();
    } catch (error) {
      console.error("Failed to install downloaded update:", error);
      uiToast.error(t("appUpdate.messages.installFailed"));
      closeUpdatePrompt();
      throw error;
    }
  };

  return (
    <UiConfirmDialog
      isOpen={isOpen && updateState.status === "downloaded"}
      onOpenChange={handleOpenChange}
      title={t("appUpdate.confirm.title")}
      description={t("appUpdate.confirm.content")}
      confirmText={t("common.actions.update")}
      cancelText={t("common.actions.cancel")}
      onConfirm={handleInstall}
    />
  );
};
