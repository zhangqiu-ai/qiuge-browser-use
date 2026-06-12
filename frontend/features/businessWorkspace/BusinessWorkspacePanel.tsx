import type { ReactNode } from "react";
import { Button, Space, Typography } from "@/components/ui/antCompat";
import {
  ArrowLeftOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  SaveOutlined,
} from "@/components/ui/antIconsCompat";
import type { BusinessWorkspaceMode } from "./types";

interface BusinessWorkspacePanelProps {
  title: string;
  subtitle?: string | null;
  mode: BusinessWorkspaceMode;
  dirty?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  saveLabel?: string;
  createLabel?: string;
  onClose: () => void;
  onRequestEdit?: () => void;
  onCancelEdit?: () => void;
  onSubmit?: () => void;
  onDelete?: () => void;
  onBack?: () => void;
  children: ReactNode;
}

export function BusinessWorkspacePanel({
  title,
  subtitle,
  mode,
  dirty,
  canEdit = true,
  canDelete = false,
  saveLabel = "保存",
  createLabel = "创建",
  onClose,
  onRequestEdit,
  onCancelEdit,
  onSubmit,
  onDelete,
  onBack,
  children,
}: BusinessWorkspacePanelProps) {
  const isCreate = mode === "create";
  const isView = mode === "view";

  return (
    <div className="business-workspace-panel">
      <header className="business-workspace-panel__header">
        <div className="business-workspace-panel__title-wrap">
          {onBack ? (
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={onBack}
              className="business-workspace-panel__icon-button"
            />
          ) : null}
          <div className="business-workspace-panel__title-block">
            <Typography.Title level={4} className="business-workspace-panel__title">
              {title}
              {dirty ? <span className="business-workspace-panel__dirty-dot" /> : null}
            </Typography.Title>
            {subtitle ? (
              <Typography.Text className="business-workspace-panel__subtitle">
                {subtitle}
              </Typography.Text>
            ) : null}
          </div>
        </div>

        <Space size={8} className="business-workspace-panel__actions">
          {isView ? (
            <>
              {canEdit && onRequestEdit ? (
                <Button icon={<EditOutlined />} onClick={onRequestEdit}>
                  编辑
                </Button>
              ) : null}
              <Button icon={<CloseOutlined />} onClick={onClose}>
                关闭
              </Button>
            </>
          ) : (
            <>
              {canDelete && onDelete ? (
                <Button danger icon={<DeleteOutlined />} onClick={onDelete}>
                  删除
                </Button>
              ) : null}
              <Button onClick={isCreate ? onClose : (onCancelEdit || onClose)}>
                取消
              </Button>
              <Button type="primary" icon={<SaveOutlined />} onClick={onSubmit}>
                {isCreate ? createLabel : saveLabel}
              </Button>
            </>
          )}
        </Space>
      </header>
      <div className="business-workspace-panel__body">{children}</div>
    </div>
  );
}
