import { memo } from "react";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { Project } from "../../../api/slice/project/types";
import { MoldInfoDisplay } from "../../../components/slice/MoldInfoDisplay";
import {
  ManagementWorkspaceModal,
  type ManagementWorkspaceMode,
} from "../../../components/slice/ManagementWorkspaceModal";
import { MoldDevelopmentForm } from "./MoldDevelopmentForm";
import { MoldDevelopmentInfoPanel } from "./MoldDevelopmentInfoPanel";

interface MoldDevelopmentWorkspaceModalProps {
  open: boolean;
  mode: ManagementWorkspaceMode | null;
  development: MoldDevelopment | null;
  relatedMold: Mold | null;
  form: any;
  molds: Mold[];
  projects: Project[];
  users: any[];
  developmentStages: Record<string, string>;
  developmentStatuses: Record<string, string>;
  canEdit?: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onRequestEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onSubmit: (values: any) => Promise<void>;
  onOpenMold: (mold: Mold) => void;
  onBack?: () => void;
}

export const MoldDevelopmentWorkspaceModal = memo(
  ({
    open,
    mode,
    development,
    relatedMold,
    form,
    molds,
    projects,
    users,
    developmentStages,
    developmentStatuses,
    canEdit = true,
    canDelete = true,
    onClose,
    onRequestEdit,
    onCancelEdit,
    onDelete,
    onSubmit,
    onOpenMold,
    onBack,
  }: MoldDevelopmentWorkspaceModalProps) => {
    if (!open || !mode) return null;

    const viewingRelatedMold = Boolean(relatedMold);
    const title = (() => {
      if (mode === "create") return "新建模具开发";
      if (viewingRelatedMold) return "模具详情";
      return mode === "edit" ? "编辑模具开发" : "模具开发详情";
    })();

    const subtitle = viewingRelatedMold
      ? relatedMold?.mold_number || relatedMold?.mold_name
      : development?.development_number || null;

    return (
      <ManagementWorkspaceModal
        open={open}
        mode={mode}
        title={title}
        subtitle={subtitle}
        canEdit={canEdit && !viewingRelatedMold && mode === "view"}
        canDelete={canDelete && !viewingRelatedMold && mode === "edit"}
        onClose={onClose}
        onRequestEdit={onRequestEdit}
        onCancelEdit={onCancelEdit}
        onDelete={onDelete}
        onSubmit={() => form.submit()}
        onBack={onBack}
        backLabel={viewingRelatedMold ? "关联模具详情" : undefined}
      >
        {mode === "view" ? (
          relatedMold ? (
            <MoldInfoDisplay mold={relatedMold} embedded />
          ) : development ? (
            <MoldDevelopmentInfoPanel
              development={development}
              molds={molds}
              projects={projects}
              users={users}
              onOpenMold={onOpenMold}
            />
          ) : null
        ) : (
          <MoldDevelopmentForm
            visible={open}
            editingRecord={development}
            form={form}
            variant="embedded"
            molds={molds}
            projects={projects}
            users={users}
            developmentStages={developmentStages}
            developmentStatuses={developmentStatuses}
            onSubmit={onSubmit}
          />
        )}
      </ManagementWorkspaceModal>
    );
  },
);

MoldDevelopmentWorkspaceModal.displayName = "MoldDevelopmentWorkspaceModal";
