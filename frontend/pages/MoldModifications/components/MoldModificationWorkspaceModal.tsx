import { memo } from "react";
import type { MoldModification } from "../../../api";
import type { Mold } from "../../../api/slice/mold/types";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import type { Position } from "../../../api/slice/position/types";
import { MoldInfoDisplay } from "../../../components/slice/MoldInfoDisplay";
import {
  ManagementWorkspaceModal,
  type ManagementWorkspaceMode,
} from "../../../components/slice/ManagementWorkspaceModal";
import { MoldDevelopmentInfoPanel } from "../../MoldDevelopments/components/MoldDevelopmentInfoPanel";
import { MoldModificationForm } from "./MoldModificationForm";
import { MoldModificationInfoPanel } from "./MoldModificationInfoPanel";

interface MoldModificationWorkspaceModalProps {
  open: boolean;
  mode: ManagementWorkspaceMode | null;
  modification: MoldModification | null;
  relatedMold: Mold | null;
  relatedDevelopment: MoldDevelopment | null;
  form: any;
  molds: Mold[];
  developments: MoldDevelopment[];
  users: any[];
  positions: Position[];
  projects: any[];
  statusOptions: Record<string, string>;
  reasonTypeOptions: Record<string, string>;
  canEdit?: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onRequestEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onSubmit: (values: any) => Promise<void>;
  onOpenMold: (mold: Mold) => void;
  onOpenDevelopment: (development: MoldDevelopment) => void;
  onBack?: () => void;
}

export const MoldModificationWorkspaceModal = memo(
  ({
    open,
    mode,
    modification,
    relatedMold,
    relatedDevelopment,
    form,
    molds,
    developments,
    users,
    positions,
    projects,
    statusOptions,
    reasonTypeOptions,
    canEdit = true,
    canDelete = true,
    onClose,
    onRequestEdit,
    onCancelEdit,
    onDelete,
    onSubmit,
    onOpenMold,
    onOpenDevelopment,
    onBack,
  }: MoldModificationWorkspaceModalProps) => {
    if (!open || !mode) return null;

    const viewingRelatedMold = Boolean(relatedMold);
    const viewingRelatedDevelopment = Boolean(relatedDevelopment);
    const title = (() => {
      if (mode === "create") return "新建修模单";
      if (viewingRelatedMold) return "模具详情";
      if (viewingRelatedDevelopment) return "模具开发详情";
      return mode === "edit" ? "编辑修模单" : "修模详情";
    })();

    const subtitle = viewingRelatedMold
      ? relatedMold?.mold_number || relatedMold?.mold_name
      : viewingRelatedDevelopment
        ? relatedDevelopment?.development_number || null
        : modification?.modification_number || null;

    return (
      <ManagementWorkspaceModal
        open={open}
        mode={mode}
        title={title}
        subtitle={subtitle}
        canEdit={
          canEdit &&
          !viewingRelatedMold &&
          !viewingRelatedDevelopment &&
          mode === "view"
        }
        canDelete={
          canDelete &&
          !viewingRelatedMold &&
          !viewingRelatedDevelopment &&
          mode === "edit"
        }
        onClose={onClose}
        onRequestEdit={onRequestEdit}
        onCancelEdit={onCancelEdit}
        onDelete={onDelete}
        onSubmit={() => form.submit()}
        onBack={onBack}
        backLabel={
          viewingRelatedMold
            ? "关联模具详情"
            : viewingRelatedDevelopment
              ? "关联开发详情"
              : undefined
        }
      >
        {mode === "view" ? (
          relatedMold ? (
            <MoldInfoDisplay mold={relatedMold} embedded />
          ) : relatedDevelopment ? (
            <MoldDevelopmentInfoPanel
              development={relatedDevelopment}
              molds={molds}
              projects={projects}
              users={users}
              onOpenMold={onOpenMold}
            />
          ) : modification ? (
            <MoldModificationInfoPanel
              modification={modification}
              molds={molds}
              developments={developments}
              users={users}
              positions={positions}
              onOpenMold={onOpenMold}
              onOpenDevelopment={onOpenDevelopment}
            />
          ) : null
        ) : (
          <MoldModificationForm
            visible={open}
            editingRecord={modification}
            form={form}
            variant="embedded"
            molds={molds}
            developments={developments}
            users={users}
            positions={positions}
            statusOptions={statusOptions}
            reasonTypeOptions={reasonTypeOptions}
            onSubmit={onSubmit}
          />
        )}
      </ManagementWorkspaceModal>
    );
  },
);

MoldModificationWorkspaceModal.displayName = "MoldModificationWorkspaceModal";
