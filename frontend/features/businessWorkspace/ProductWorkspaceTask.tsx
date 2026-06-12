import { useCallback, useEffect, useState } from "react";
import { Empty, Form, Modal, Spin, Button, message } from "@/components/ui/antCompat";
import { PlusOutlined } from "@/components/ui/antIconsCompat";
import { productService } from "../../api/slice/product";
import type { Product } from "../../api/slice/product/types";
import type { Mold } from "../../api/slice/mold/types";
import { ProductInfoDisplay } from "@/components/slice/ProductInfoDisplay";
import { ProductForm } from "../../pages/Products/components/ProductForm";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { BusinessWorkspacePanel } from "./BusinessWorkspacePanel";
import type { BusinessWorkspaceTab } from "./types";
import {
  confirmDiscardBusinessWorkspaceChanges,
  useBusinessWorkspaceStore,
} from "./useBusinessWorkspaceStore";
import { useFormDirty } from "./useFormDirty";

interface ProductWorkspaceTaskProps {
  tab: BusinessWorkspaceTab;
  active: boolean;
}

const titleForProduct = (product: Product | null, mode: string) => {
  if (mode === "create") return "新建产品";
  if (mode === "edit") return "编辑产品";
  return product ? "产品详情" : "产品";
};

export function ProductWorkspaceTask({ tab }: ProductWorkspaceTaskProps) {
  const [form] = Form.useForm();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const customers = useCustomerStore((state) => state.customers);
  const fetchCustomers = useCustomerStore((state) => state.fetchCustomers);
  const molds = useMoldsStore((state) => state.molds);
  const fetchMolds = useMoldsStore((state) => state.fetchMolds);
  const plastics = usePlasticsStore((state) => state.plastics);
  const fetchPlastics = usePlasticsStore((state) => state.fetchPlastics);
  const quotations = useQuotationsStore((state) => state.quotations);
  const fetchQuotations = useQuotationsStore((state) => state.fetchQuotations);
  const productStatuses = useProductsStore((state) => state.productStatuses);
  const fetchProductStatuses = useProductsStore(
    (state) => state.fetchProductStatuses,
  );
  const fetchProducts = useProductsStore((state) => state.fetchProducts);
  const productQueryParams = useProductsStore((state) => state.queryParams);
  const deleteProduct = useProductsStore((state) => state.deleteProduct);
  const closeTab = useBusinessWorkspaceStore((state) => state.closeTab);
  const setDirty = useBusinessWorkspaceStore((state) => state.setDirty);
  const updateTab = useBusinessWorkspaceStore((state) => state.updateTab);
  const completeTask = useBusinessWorkspaceStore((state) => state.completeTask);
  const openTask = useBusinessWorkspaceStore((state) => state.openTask);
  const lastCompletion = useBusinessWorkspaceStore((state) => state.lastCompletion);

  const isEditing = tab.mode === "create" || tab.mode === "edit";
  useFormDirty(tab.id, form, isEditing);

  useEffect(() => {
    void fetchCustomers({ page: 1, size: 999 });
    void fetchMolds({ page: 1, size: 999 });
    void fetchPlastics({ page: 1, size: 999 });
    void fetchQuotations({ page: 1, size: 999 });
    void fetchProductStatuses();
  }, [
    fetchCustomers,
    fetchMolds,
    fetchPlastics,
    fetchProductStatuses,
    fetchQuotations,
  ]);

  const loadProduct = useCallback(async () => {
    if (!tab.entityId) {
      setProduct(null);
      return;
    }
    setLoading(true);
    try {
      const freshProductResponse = await productService.getProduct(tab.entityId);
      const freshProduct = freshProductResponse.data;
      setProduct(freshProduct);
      updateTab(tab.id, {
        title: freshProduct.product_name,
        subtitle: freshProduct.product_number,
      });
      setDirty(tab.id, false);
    } finally {
      setLoading(false);
    }
  }, [setDirty, tab.entityId, tab.id, updateTab]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    if (
      !lastCompletion ||
      lastCompletion.sourceTabId !== tab.id ||
      lastCompletion.relationIntent !== "selectCreatedMold" ||
      lastCompletion.entity !== "mold"
    ) {
      return;
    }
    form.setFieldValue("mold_id", lastCompletion.entityId);
    setDirty(tab.id, true);
  }, [form, lastCompletion, setDirty, tab.id]);

  const handleClose = () => {
    if (tab.dirty && !confirmDiscardBusinessWorkspaceChanges()) return;
    closeTab(tab.id, { force: true });
  };

  const handleSubmit = async (submitData: any) => {
    const modeBeforeSave = tab.mode;
    let savedProduct: Product;
    if (tab.entityId) {
      const result = await productService.updateProduct({
        ...submitData,
        id: tab.entityId,
      });
      savedProduct = result.data;
    } else {
      const result = await productService.createProduct(submitData);
      savedProduct = result.data;
    }
    await fetchProducts(productQueryParams);
    setProduct(savedProduct);
    completeTask(tab.id, {
      entity: "product",
      modeBeforeSave,
      entityId: savedProduct.id,
      record: savedProduct,
      sourceTabId: tab.sourceTabId,
      relationIntent: tab.relationIntent,
    });
  };

  const handleDelete = () => {
    if (!tab.entityId) return;
    Modal.confirm({
      title: "确定要删除此产品吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        await deleteProduct(tab.entityId!);
        closeTab(tab.id, { force: true });
      },
    });
  };

  const handleOpenCreateMold = () => {
    const customerId = form.getFieldValue("customer_id");
    const openedId = openTask({
      entity: "mold",
      mode: "create",
      sourceTabId: tab.id,
      relationIntent: "selectCreatedMold",
      initialValues: customerId ? { customer_id: customerId } : undefined,
    });
    if (!openedId) message.warning("最多只能同时打开 6 个工作区标签");
  };

  const relatedMold: Mold | null =
    product?.mold_id ? molds.find((mold) => mold.id === product.mold_id) || null : null;

  return (
    <BusinessWorkspacePanel
      title={titleForProduct(product, tab.mode)}
      subtitle={product?.product_number || tab.subtitle}
      mode={tab.mode}
      dirty={tab.dirty}
      canDelete={Boolean(tab.entityId)}
      onClose={handleClose}
      onRequestEdit={() => updateTab(tab.id, { mode: "edit" })}
      onCancelEdit={() =>
        tab.entityId ? updateTab(tab.id, { mode: "view" }) : handleClose()
      }
      onSubmit={() => form.submit()}
      onDelete={handleDelete}
    >
      <Spin spinning={loading}>
        {tab.mode === "view" ? (
          product ? (
            <ProductInfoDisplay
              product={product}
              embedded
              relatedMold={relatedMold}
              onOpenMold={(mold) =>
                openTask({ entity: "mold", mode: "view", entityId: mold.id })
              }
            />
          ) : (
            <Empty description="未找到产品" />
          )
        ) : (
          <div className="business-workspace-form-stack">
            <Button icon={<PlusOutlined />} onClick={handleOpenCreateMold}>
              新建模具并回填
            </Button>
            <ProductForm
              visible
              form={form}
              variant="embedded"
              editingProduct={product}
              customers={customers}
              molds={molds}
              plastics={plastics}
              quotations={quotations}
              productStatuses={productStatuses}
              onClose={handleClose}
              onSubmit={handleSubmit}
              onSubmitSuccess={() => undefined}
            />
          </div>
        )}
      </Spin>
    </BusinessWorkspacePanel>
  );
}
