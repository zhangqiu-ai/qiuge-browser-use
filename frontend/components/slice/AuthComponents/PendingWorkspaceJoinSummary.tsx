import { CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { UiButton } from "../../ui";
import type { PendingWorkspaceJoinDraft } from "./workspaceJoinDraft";

interface PendingWorkspaceJoinSummaryProps {
  className?: string;
  draft: PendingWorkspaceJoinDraft;
  onClear?: () => void;
}

export const PendingWorkspaceJoinSummary = ({
  className = "",
  draft,
  onClear,
}: PendingWorkspaceJoinSummaryProps) => {
  const { t } = useTranslation();

  return (
    <div
      className={`rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-2)] px-3 py-2.5 text-sm text-[var(--text-primary)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              {t("auth.workspaceJoin.readyTitle")}
            </span>
            <span className="rounded-[var(--radius-pill)] border border-[var(--border-default)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
              {t("auth.workspaceJoin.readyBadge")}
            </span>
          </div>
          <div className="mt-1 truncate text-[var(--text-secondary)]">
            {draft.name}
          </div>
          <div className="mt-1 break-all font-mono text-xs text-[var(--text-secondary)]">
            {draft.host}:{draft.port}
          </div>
        </div>
        {onClear ? (
          <UiButton
            isIconOnly
            aria-label={t("auth.workspaceJoin.clear")}
            size="sm"
            type="button"
            variant="light"
            onPress={onClear}
            className="h-7 min-h-7 w-7 min-w-7 rounded-full text-[var(--text-secondary)]"
          >
            <CloseOutlined />
          </UiButton>
        ) : null}
      </div>
    </div>
  );
};
