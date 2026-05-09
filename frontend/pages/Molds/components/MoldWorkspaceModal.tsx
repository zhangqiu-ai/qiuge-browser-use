import { memo } from "react";
import { Product } from "../../../api/slice/product/types";
import type { Mold } from "../../../api/slice/mold/types";
import { ProductInfoDisplay } from "../../../components/slice/ProductInfoDisplay";
import { MoldInfoDisplay } from "../../../components/slice/MoldInfoDisplay";
import {
  ManagementWorkspaceModal,
  type ManagementWorkspaceMode,
} from "../../../components/slice/ManagementWorkspaceModal";
import { MoldForm } from "./MoldForm";

interface MoldWorkspaceModalProps {
  open: boolean;
  mode: ManagementWorkspaceMode | null;
  mold: Mold | null;
  relatedProduct: Product | null;
  form: any;
  customers: any[];
  products: Product[];
  plastics: any[];
  steels: any[];
  quotations: any[];
  onClose: () => void;
  onRequestEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onSubmit: (values: any, productIds: string[]) => Promise<void>;
  onAfterSubmit: () => void;
  onVersionChanged: () => void;
  onOpenProduct: (product: Product) => void;
  onBack?: () => void;
}

export const MoldWorkspaceModal = memo(
  ({
    open,
    mode,
    mold,
    relatedProduct,
    form,
    customers,
    products,
    plastics,
    steels,
    quotations,
    onClose,
    onRequestEdit,
    onCancelEdit,
    onDelete,
    onSubmit,
    onAfterSubmit,
    onVersionChanged,
    onOpenProduct,
    onBack,
  }: MoldWorkspaceModalProps) => {
    if (!open || !mode) return null;

    const viewingRelatedProduct = Boolean(relatedProduct);
    const activeTitle = (() => {
      if (mode === "create") return "新建模具";
      if (viewingRelatedProduct) return "产品详情";
      return mode === "edit" ? "编辑模具" : "模具详情";
    })();

    const activeSubtitle = viewingRelatedProduct
      ? relatedProduct?.product_number || relatedProduct?.product_name
      : mold?.mold_number || mold?.mold_name || null;

    return (
      <ManagementWorkspaceModal
        open={open}
        mode={mode}
        title={activeTitle}
        subtitle={activeSubtitle}
        canEdit={!viewingRelatedProduct && mode === "view"}
        canDelete={!viewingRelatedProduct && mode === "edit" && Boolean(mold)}
        onClose={onClose}
        onRequestEdit={onRequestEdit}
        onCancelEdit={onCancelEdit}
        onDelete={onDelete}
        onSubmit={() => form.submit()}
        onBack={onBack}
        backLabel={viewingRelatedProduct ? "关联产品详情" : undefined}
      >
        {mode === "view" ? (
          relatedProduct ? (
            <ProductInfoDisplay product={relatedProduct} embedded />
          ) : mold ? (
            <MoldInfoDisplay
              mold={mold}
              embedded
              relatedProducts={products.filter(
                (product) => product.mold_id === mold.id,
              )}
              onOpenProduct={onOpenProduct}
            />
          ) : null
        ) : (
          <MoldForm
            visible={open}
            form={form}
            variant="embedded"
            editingMold={mold}
            customers={customers}
            products={products}
            plastics={plastics}
            steels={steels}
            quotations={quotations}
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

MoldWorkspaceModal.displayName = "MoldWorkspaceModal";
