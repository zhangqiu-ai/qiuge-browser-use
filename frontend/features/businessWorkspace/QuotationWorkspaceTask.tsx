import { useMemo } from "react";
import {
  Quotations,
  type QuotationEmbeddedWorkspaceTask,
} from "../../pages/Quotations";
import type { Quotation } from "../../api/slice/quotation/types";
import type { BusinessWorkspaceTab } from "./types";
import {
  confirmDiscardBusinessWorkspaceChanges,
  useBusinessWorkspaceStore,
} from "./useBusinessWorkspaceStore";

interface QuotationWorkspaceTaskProps {
  tab: BusinessWorkspaceTab;
  active: boolean;
}

export function QuotationWorkspaceTask({ tab }: QuotationWorkspaceTaskProps) {
  const closeTab = useBusinessWorkspaceStore((state) => state.closeTab);
  const setDirty = useBusinessWorkspaceStore((state) => state.setDirty);
  const completeTask = useBusinessWorkspaceStore((state) => state.completeTask);

  const workspaceTask = useMemo<QuotationEmbeddedWorkspaceTask>(
    () => ({
      id: tab.id,
      mode: tab.mode,
      entityId: tab.entityId,
    }),
    [tab.entityId, tab.id, tab.mode],
  );

  const handleRequestClose = () => {
    if (tab.dirty && !confirmDiscardBusinessWorkspaceChanges()) return false;
    closeTab(tab.id, { force: true });
    return true;
  };

  const handleSaved = (quotation: Quotation) => {
    completeTask(tab.id, {
      entity: "quotation",
      modeBeforeSave: tab.mode,
      entityId: quotation.id,
      record: quotation,
      sourceTabId: tab.sourceTabId,
      relationIntent: tab.relationIntent,
    });
  };

  return (
    <Quotations
      embeddedWorkspaceTask={workspaceTask}
      onEmbeddedDirtyChange={(dirty) => setDirty(tab.id, dirty)}
      onEmbeddedRequestClose={handleRequestClose}
      onEmbeddedSaved={handleSaved}
    />
  );
}
