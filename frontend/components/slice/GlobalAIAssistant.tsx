import {
  CloseOutlined,
  ExportOutlined,
  MinusOutlined,
} from "@ant-design/icons";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import config from "../../../config";
import {
  AIAssistant,
  type AIAssistantFloatingContext,
  type AssistantWorkspaceMode,
} from "../../pages/AIAssistant";

const GLOBAL_AI_MODE_STORAGE_KEY = "global_ai_assistant_mode";

const getInitialWorkspaceMode = (): AssistantWorkspaceMode => {
  try {
    return sessionStorage.getItem(GLOBAL_AI_MODE_STORAGE_KEY) === "translation"
      ? "translation"
      : "chat";
  } catch {
    return "chat";
  }
};

export const GlobalAIAssistant = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<AssistantWorkspaceMode>(
    getInitialWorkspaceMode,
  );
  const [floatingContext, setFloatingContext] =
    useState<AIAssistantFloatingContext>({
      workspaceMode,
      draft: "",
    });

  useEffect(() => {
    try {
      sessionStorage.setItem(GLOBAL_AI_MODE_STORAGE_KEY, workspaceMode);
    } catch {
      // Floating window mode persistence is non-critical.
    }
  }, [workspaceMode]);

  const handleWorkspaceModeChange = useCallback(
    (nextMode: AssistantWorkspaceMode) => {
      setWorkspaceMode(nextMode);
      setFloatingContext((current) => ({
        ...current,
        workspaceMode: nextMode,
      }));
    },
    [],
  );

  const openFullPage = useCallback(() => {
    const targetMode = floatingContext.workspaceMode || workspaceMode;
    const targetPath =
      targetMode === "translation"
        ? config.routeKeys.aiAssistantTranslation.path
        : config.routeKeys.aiAssistantChat.path;
    const initialPrompt = floatingContext.conversationId
      ? undefined
      : floatingContext.draft?.trim() || undefined;

    setIsOpen(false);
    navigate(targetPath, {
      state: {
        backgroundLocation: location,
        initialConversationId: floatingContext.conversationId || undefined,
        initialPrompt,
      },
    });
  }, [floatingContext, location, navigate, workspaceMode]);

  if (!isOpen) {
    return (
      <button
        type="button"
        className="global-ai-assistant-dock"
        onClick={() => setIsOpen(true)}
        aria-label={t("aiAssistant.floating.open")}
      >
        <span />
      </button>
    );
  }

  return (
    <>
      <div className="global-ai-assistant-backdrop" aria-hidden="true" />
      <section
        className="global-ai-assistant-chat"
        aria-label={t("aiAssistant.floating.title")}
      >
        <div className="global-ai-assistant-window-actions">
          <button
            type="button"
            onClick={openFullPage}
            aria-label={t("aiAssistant.floating.openFullPage")}
          >
            <ExportOutlined />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={t("common.actions.minimize")}
          >
            <MinusOutlined />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={t("common.actions.close")}
          >
            <CloseOutlined />
          </button>
        </div>

        <AIAssistant
          variant="floating"
          workspaceMode={workspaceMode}
          onWorkspaceModeChange={handleWorkspaceModeChange}
          onFloatingContextChange={setFloatingContext}
        />
      </section>
    </>
  );
};
