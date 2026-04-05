import { memo } from "react";
import type { Project } from "../../../api/slice/project/types";
import type { Product } from "../../../api/slice/product/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { Customer } from "../../../api/slice/customer/types";
import type { User } from "../../../api/slice/user/types";
import { ProductInfoDisplay } from "../../../components/slice/ProductInfoDisplay";
import { MoldInfoDisplay } from "../../../components/slice/MoldInfoDisplay";
import {
  ManagementWorkspaceModal,
  type ManagementWorkspaceMode,
} from "../../../components/slice/ManagementWorkspaceModal";
import { ProjectForm } from "./ProjectForm";
import { ProjectInfoPanel } from "./ProjectInfoPanel";

interface ProjectWorkspaceModalProps {
  open: boolean;
  mode: ManagementWorkspaceMode | null;
  project: Project | null;
  relatedProduct: Product | null;
  relatedMold: Mold | null;
  form: any;
  customers: Customer[];
  users: User[];
  products: Product[];
  molds: Mold[];
  projectStatuses: Record<string, string>;
  projectTypes: Record<string, string>;
  canManage: boolean;
  onClose: () => void;
  onRequestEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onSubmit: (values: any) => Promise<void>;
  onOpenProduct: (product: Product) => void;
  onOpenMold: (mold: Mold) => void;
  onBack?: () => void;
}

export const ProjectWorkspaceModal = memo(
  ({
    open,
    mode,
    project,
    relatedProduct,
    relatedMold,
    form,
    customers,
    users,
    products,
    molds,
    projectStatuses,
    projectTypes,
    canManage,
    onClose,
    onRequestEdit,
    onCancelEdit,
    onDelete,
    onSubmit,
    onOpenProduct,
    onOpenMold,
    onBack,
  }: ProjectWorkspaceModalProps) => {
    if (!open || !mode) return null;

    const activeTitle = (() => {
      if (mode === "create") return "新建项目";
      if (relatedProduct) return "产品详情";
      if (relatedMold) return "模具详情";
      return mode === "edit" ? "编辑项目" : "项目详情";
    })();

    const activeSubtitle =
      relatedProduct?.product_number ||
      relatedMold?.mold_number ||
      project?.project_number ||
      project?.name ||
      null;

    return (
      <ManagementWorkspaceModal
        open={open}
        mode={mode}
        title={activeTitle}
        subtitle={activeSubtitle}
        canEdit={
          canManage && !relatedProduct && !relatedMold && mode === "view"
        }
        canDelete={
          canManage &&
          !relatedProduct &&
          !relatedMold &&
          mode === "edit" &&
          Boolean(project)
        }
        onClose={onClose}
        onRequestEdit={onRequestEdit}
        onCancelEdit={onCancelEdit}
        onDelete={onDelete}
        onSubmit={() => form.submit()}
        onBack={onBack}
      >
        {mode === "view" ? (
          relatedProduct ? (
            <ProductInfoDisplay
              product={relatedProduct}
              embedded
              relatedMold={
                relatedProduct.mold_id
                  ? molds.find((mold) => mold.id === relatedProduct.mold_id) ||
                    null
                  : null
              }
              onOpenMold={onOpenMold}
            />
          ) : relatedMold ? (
            <MoldInfoDisplay
              mold={relatedMold}
              embedded
              relatedProducts={products.filter(
                (product) => product.mold_id === relatedMold.id,
              )}
              onOpenProduct={onOpenProduct}
            />
          ) : project ? (
            <ProjectInfoPanel
              project={project}
              customers={customers}
              users={users}
              relatedProducts={products.filter((item) =>
                (project.product_ids || []).includes(item.id),
              )}
              relatedMolds={molds.filter((item) =>
                (project.mold_ids || []).includes(item.id),
              )}
              onOpenProduct={onOpenProduct}
              onOpenMold={onOpenMold}
            />
          ) : null
        ) : (
          <ProjectForm
            visible={open}
            form={form}
            variant="embedded"
            editingProject={project}
            customers={customers}
            users={users}
            products={products}
            molds={molds}
            projectStatuses={projectStatuses}
            projectTypes={projectTypes}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        )}
      </ManagementWorkspaceModal>
    );
  },
);

ProjectWorkspaceModal.displayName = "ProjectWorkspaceModal";
