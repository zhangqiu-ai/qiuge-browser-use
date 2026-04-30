import { useState } from "react";
import {
  CloseOutlined,
  ExportOutlined,
  MinusOutlined,
  RobotOutlined,
  SendOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import config from "../../../config";

export const GlobalAIAssistant = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const closeAssistant = () => {
    setDraft("");
    setIsOpen(false);
  };
  const minimizeAssistant = () => setIsOpen(false);
  const submitPrompt = () => {
    if (!draft.trim()) {
      return;
    }
  };
  const openFullPage = () => {
    setIsOpen(false);
    navigate(config.routeKeys.aiAssistant.path);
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
              <small>{t("aiAssistant.floating.subtitle")}</small>
            </span>
          </div>
          <div className="global-ai-assistant-chat__actions">
            <button type="button" aria-label={t("common.actions.refresh")}>
              <SyncOutlined />
            </button>
            <button
              type="button"
              onClick={openFullPage}
              aria-label={t("aiAssistant.floating.openFullPage")}
            >
              <ExportOutlined />
            </button>
            <button
              type="button"
              onClick={minimizeAssistant}
              aria-label={t("common.actions.minimize")}
            >
              <MinusOutlined />
            </button>
            <button
              type="button"
              onClick={closeAssistant}
              aria-label={t("common.actions.close")}
            >
              <CloseOutlined />
            </button>
          </div>
        </header>

        <div className="global-ai-assistant-chat__messages">
          <div className="global-ai-assistant-message global-ai-assistant-message--user">
            <small>{t("aiAssistant.floating.you")}</small>
            <p>{draft || t("aiAssistant.floating.sampleQuestion")}</p>
          </div>

          <div className="global-ai-assistant-message global-ai-assistant-message--assistant">
            <small>{t("aiAssistant.floating.assistantMeta")}</small>
            <p>{t("aiAssistant.floating.sampleAnswer.intro")}</p>
            <ul>
              <li>{t("aiAssistant.floating.sampleAnswer.total")}</li>
              <li>{t("aiAssistant.floating.sampleAnswer.progress")}</li>
              <li>{t("aiAssistant.floating.sampleAnswer.done")}</li>
              <li>{t("aiAssistant.floating.sampleAnswer.pending")}</li>
              <li>{t("aiAssistant.floating.sampleAnswer.risk")}</li>
            </ul>
            <p>{t("aiAssistant.floating.sampleAnswer.followup")}</p>
          </div>
        </div>

        <div className="global-ai-assistant-chat__footer">
          <button
            type="button"
            className="global-ai-assistant-chat__page-link"
            onClick={openFullPage}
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
