export type QuickPreviewMode = "native-quick-look" | "modal";

type QuickPreviewGuardInput = {
  key: string;
  code: string;
  isBlockedTarget: boolean;
  hasContextMenu: boolean;
  isSiteManagerOpen: boolean;
  isEditingPath: boolean;
  previewMode?: QuickPreviewMode | null;
};

export const shouldHandleQuickPreviewSpace = ({
  key,
  code,
  isBlockedTarget,
  hasContextMenu,
  isSiteManagerOpen,
  isEditingPath,
  previewMode,
}: QuickPreviewGuardInput) => {
  if (key !== " " && code !== "Space") {
    return false;
  }

  if (isBlockedTarget || hasContextMenu || isSiteManagerOpen || isEditingPath) {
    return false;
  }

  // Native Quick Look can be closed by the OS directly, so stale renderer
  // state must not block the next Space-triggered preview.
  if (previewMode === "modal") {
    return false;
  }

  return true;
};
