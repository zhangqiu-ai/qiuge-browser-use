import { ReactNode } from "react";
import { Modal, Button, Space, Typography } from "@/components/ui/antCompat";
import {
  ArrowLeftOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
} from "@/components/ui/antIconsCompat";
import {
  constrainedWorkspaceModalRootStyle,
  constrainedWorkspaceModalStyles,
  constrainedWorkspaceScrollAreaStyle,
} from "./modalViewport";

export type ManagementWorkspaceMode = "create" | "view" | "edit";

interface ManagementWorkspaceModalProps {
  open: boolean;
  title: string;
  subtitle?: string | null;
  mode: ManagementWorkspaceMode;
  canEdit?: boolean;
  canDelete?: boolean;
  saveLabel?: string;
  creatingLabel?: string;
  onClose: () => void;
  onRequestEdit?: () => void;
  onCancelEdit?: () => void;
  onSubmit?: () => void;
  onDelete?: () => void;
  backLabel?: string;
  onBack?: () => void;
  children: ReactNode;
  width?: number;
}

const actionButtonStyle = {
  height: 40,
  minWidth: 96,
  borderRadius: 999,
};

export function ManagementWorkspaceModal({
  open,
  title,
  subtitle,
  mode,
  canEdit = true,
  canDelete = false,
  saveLabel = "保存",
  creatingLabel = "创建",
  onClose,
  onRequestEdit,
  onCancelEdit,
  onSubmit,
  onDelete,
  backLabel,
  onBack,
  children,
  width = 1080,
}: ManagementWorkspaceModalProps) {
  const isCreate = mode === "create";
  const isView = mode === "view";

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={width}
      style={constrainedWorkspaceModalRootStyle}
      maskClosable={isView}
      closeIcon={null}
      styles={constrainedWorkspaceModalStyles}
      title={
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid var(--border-default)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            background: "var(--surface-1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {onBack ? (
              <Button
                icon={<ArrowLeftOutlined />}
                onClick={onBack}
                style={{
                  ...actionButtonStyle,
                  minWidth: 44,
                  paddingInline: 0,
                }}
              />
            ) : null}
            <div>
              <Typography.Title
                level={3}
                style={{
                  margin: 0,
                  color: "var(--text-primary)",
                  fontSize: 22,
                  lineHeight: 1.2,
                }}
              >
                {title}
              </Typography.Title>
              {subtitle ? (
                <Typography.Text
                  style={{
                    color: "var(--text-secondary)",
                    fontSize: 13,
                  }}
                >
                  {subtitle}
                </Typography.Text>
              ) : null}
            </div>
          </div>

          <Space size={12}>
            {isView ? (
              <>
                {canEdit && onRequestEdit ? (
                  <Button
                    type="primary"
                    icon={<EditOutlined />}
                    onClick={onRequestEdit}
                    style={actionButtonStyle}
                  >
                    编辑
                  </Button>
                ) : null}
                <Button
                  icon={<CloseOutlined />}
                  onClick={onClose}
                  style={actionButtonStyle}
                >
                  关闭
                </Button>
              </>
            ) : (
              <>
                {canDelete && onDelete ? (
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    onClick={onDelete}
                    style={actionButtonStyle}
                  >
                    删除
                  </Button>
                ) : null}
                <Button
                  onClick={isCreate ? onClose : (onCancelEdit ?? onClose)}
                  style={actionButtonStyle}
                >
                  取消
                </Button>
                <Button
                  type="primary"
                  onClick={onSubmit}
                  style={actionButtonStyle}
                >
                  {isCreate ? creatingLabel : saveLabel}
                </Button>
              </>
            )}
          </Space>
        </div>
      }
    >
      <div
        style={{
          ...constrainedWorkspaceScrollAreaStyle,
          padding: "20px 24px 24px",
        }}
      >
        {onBack && backLabel ? (
          <Typography.Text
            style={{
              display: "inline-block",
              marginBottom: 14,
              color: "var(--text-secondary)",
              fontSize: 13,
            }}
          >
            {backLabel}
          </Typography.Text>
        ) : null}
        {children}
      </div>
    </Modal>
  );
}
