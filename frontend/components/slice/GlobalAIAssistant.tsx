import { useState } from "react";
import {
  CloseOutlined,
  ExportOutlined,
  MinusOutlined,
  RobotOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import config from "../../../config";

export const GlobalAIAssistant = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const openFullPage = (prompt?: string) => {
    setIsOpen(false);
    setDraft("");
    navigate(config.routeKeys.aiAssistant.path, {
      state: {
        backgroundLocation: location,
        initialPrompt: prompt?.trim() || undefined,
      },
    });
  };

  const submitPrompt = () => {
    if (!draft.trim()) return;
    openFullPage(draft);
  };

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
        <header className="global-ai-assistant-chat__header">
          <div className="global-ai-assistant-chat__identity">
            <span className="global-ai-assistant-chat__avatar">
              <RobotOutlined />
            </span>
            <span>
              <strong>{t("aiAssistant.floating.title")}</strong>
              <small>{t("aiAssistant.floating.realSubtitle")}</small>
            </span>
          </div>
          <div className="global-ai-assistant-chat__actions">
            <button
              type="button"
              onClick={() => openFullPage()}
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
              onClick={() => {
                setDraft("");
                setIsOpen(false);
              }}
              aria-label={t("common.actions.close")}
            >
              <CloseOutlined />
            </button>
          </div>
        </header>

        <div className="global-ai-assistant-chat__messages">
          <div className="global-ai-assistant-message global-ai-assistant-message--assistant">
            <small>{t("aiAssistant.floating.assistantMeta")}</small>
            <p>{t("aiAssistant.floating.realIntro")}</p>
          </div>
        </div>

        <div className="global-ai-assistant-chat__footer">
          <button
            type="button"
            className="global-ai-assistant-chat__page-link"
            onClick={() => openFullPage()}
          >
            {t("aiAssistant.floating.enterWorkspace")}
            <ExportOutlined />
          </button>

          <div className="global-ai-assistant-chat__composer">
            <span>
              <RobotOutlined />
            </span>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submitPrompt();
                }
              }}
              placeholder={t("aiAssistant.floating.placeholder")}
            />
            <button
              type="button"
              onClick={submitPrompt}
              aria-label={t("common.actions.send")}
            >
              <SendOutlined />
            </button>
          </div>
        </div>
      </section>
    </>
  );
};
