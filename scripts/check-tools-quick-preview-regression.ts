import assert from "node:assert/strict";
import { shouldHandleQuickPreviewSpace } from "../frontend/pages/Tools/quickPreview";

const baseInput = {
  key: " ",
  code: "Space",
  isBlockedTarget: false,
  hasContextMenu: false,
  isSiteManagerOpen: false,
  isEditingPath: false,
} as const;

assert.equal(
  shouldHandleQuickPreviewSpace({
    ...baseInput,
    previewMode: "native-quick-look",
  }),
  true,
  "native quick look state must not block the next space preview",
);

assert.equal(
  shouldHandleQuickPreviewSpace({
    ...baseInput,
    previewMode: "modal",
  }),
  false,
  "modal preview must keep blocking repeated space presses",
);

assert.equal(
  shouldHandleQuickPreviewSpace({
    ...baseInput,
    key: "Enter",
    code: "Enter",
    previewMode: "native-quick-look",
  }),
  false,
  "non-space keys must not trigger quick preview",
);

assert.equal(
  shouldHandleQuickPreviewSpace({
    ...baseInput,
    isBlockedTarget: true,
    previewMode: "native-quick-look",
  }),
  false,
  "interactive targets must still block quick preview",
);

console.log("quick preview regression checks passed");
