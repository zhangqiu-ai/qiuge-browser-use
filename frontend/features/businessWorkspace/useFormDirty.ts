import { useEffect, useRef } from "react";
import type { FormInstance } from "@/components/ui/antCompat";
import { useBusinessWorkspaceStore } from "./useBusinessWorkspaceStore";

export const useFormDirty = (
  tabId: string,
  form: FormInstance | undefined,
  enabled: boolean,
) => {
  const readyRef = useRef(false);
  const setDirty = useBusinessWorkspaceStore((state) => state.setDirty);

  useEffect(() => {
    readyRef.current = false;
    const timer = window.setTimeout(() => {
      readyRef.current = true;
    }, 120);
    return () => window.clearTimeout(timer);
  }, [tabId, enabled]);

  useEffect(() => {
    if (!form || !enabled) return undefined;
    return form.__subscribe(() => {
      if (!readyRef.current) return;
      setDirty(tabId, true);
    });
  }, [enabled, form, setDirty, tabId]);
};
