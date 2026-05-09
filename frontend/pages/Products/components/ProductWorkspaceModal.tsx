import { memo } from "react";
import type { Product } from "../../../api/slice/product/types";
import type { Mold } from "../../../api/slice/mold/types";
import { ProductInfoDisplay } from "../../../components/slice/ProductInfoDisplay";
import { MoldInfoDisplay } from "../../../components/slice/MoldInfoDisplay";
import {
  ManagementWorkspaceModal,
  type ManagementWorkspaceMode,
} from "../../../components/slice/ManagementWorkspaceModal";
import { ProductForm } from "./ProductForm";

interface ProductWorkspaceModalProps {
  open: boolean;
  mode: ManagementWorkspaceMode | null;
  product: Product | null;
  relatedMold: Mold | null;
  form: any;
  customers: any[];
  molds: Mold[];
  plastics: any[];
  quotations: any[];
  productStatuses: Record<string, string>;
  onClose: () => void;
  onRequestEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onSubmit: (values: any) => Promise<void>;
  onAfterSubmit: () => void;
  onVersionChanged: () => void;
  onOpenMold: (mold: Mold) => void;
  onBack?: () => void;
}

export const ProductWorkspaceModal = memo(
  ({
    open,
    mode,
    product,
    relatedMold,
    form,
    customers,
    molds,
    plastics,
    quotations,
    productStatuses,
    onClose,
    onRequestEdit,
    onCancelEdit,
    onDelete,
    onSubmit,
    onAfterSubmit,
    onVersionChanged,
    onOpenMold,
    onBack,
  }: ProductWorkspaceModalProps) => {
    if (!open || !mode) return null;

    const viewingRelatedMold = Boolean(relatedMold);
    const activeTitle = (() => {
      if (mode === "create") return "新建产品";
      if (viewingRelatedMold) return "模具详情";
      return mode === "edit" ? "编辑产品" : "产品详情";
    })();

    const activeSubtitle = viewingRelatedMold
      ? relatedMold?.mold_number || relatedMold?.mold_name
      : product?.product_number || product?.product_name || null;

    return (
      <ManagementWorkspaceModal
        open={open}
        mode={mode}
        title={activeTitle}
        subtitle={activeSubtitle}
        canEdit={!viewingRelatedMold && mode === "view"}
        canDelete={!viewingRelatedMold && mode === "edit" && Boolean(product)}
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
          ) : product ? (
            <ProductInfoDisplay
              product={product}
              embedded
              relatedMold={
                product.mold_id
                  ? molds.find((mold) => mold.id === product.mold_id) || null
                  : null
              }
              onOpenMold={onOpenMold}
            />
          ) : null
        ) : (
          <ProductForm
            visible={open}
            form={form}
            variant="embedded"
            editingProduct={product}
            customers={customers}
            molds={molds}
            plastics={plastics}
            quotations={quotations}
            productStatuses={productStatuses}
            onClose={onClose}
            onSubmit={onSubmit}
            onSubmitSuccess={onAfterSubmit}
            onVersionChanged={onVersionChanged}
          />
        )}
      </ManagementWorkspaceModal>
    );
  },
);

ProductWorkspaceModal.displayName = "ProductWorkspaceModal";
