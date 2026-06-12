import { useCallback, useEffect, useState } from "react";
import { Empty, Form, Modal, Spin } from "@/components/ui/antCompat";
import { moldService } from "../../api/slice/mold";
import type { Mold } from "../../api/slice/mold/types";
import { MoldInfoDisplay } from "@/components/slice/MoldInfoDisplay";
import { MoldForm } from "../../pages/Molds/components/MoldForm";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useSteelsStore } from "../../stores/slice/useSteelsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { BusinessWorkspacePanel } from "./BusinessWorkspacePanel";
import type { BusinessWorkspaceTab } from "./types";
import {
  confirmDiscardBusinessWorkspaceChanges,
  useBusinessWorkspaceStore,
} from "./useBusinessWorkspaceStore";
import { useFormDirty } from "./useFormDirty";

interface MoldWorkspaceTaskProps {
  tab: BusinessWorkspaceTab;
  active: boolean;
}

const titleForMold = (mold: Mold | null, mode: string) => {
  if (mode === "create") return "新建模具";
  if (mode === "edit") return "编辑模具";
  return mold ? "模具详情" : "模具";
};

export function MoldWorkspaceTask({ tab }: MoldWorkspaceTaskProps) {
  const [form] = Form.useForm();
  const [mold, setMold] = useState<Mold | null>(null);
  const [loading, setLoading] = useState(false);
  const customers = useCustomerStore((state) => state.customers);
  const fetchCustomers = useCustomerStore((state) => state.fetchCustomers);
  const products = useProductsStore((state) => state.products);
  const fetchProducts = useProductsStore((state) => state.fetchProducts);
  const updateProduct = useProductsStore((state) => state.updateProduct);
  const plastics = usePlasticsStore((state) => state.plastics);
  const fetchPlastics = usePlasticsStore((state) => state.fetchPlastics);
  const steels = useSteelsStore((state) => state.steels);
  const fetchSteels = useSteelsStore((state) => state.fetchSteels);
  const quotations = useQuotationsStore((state) => state.quotations);
  const fetchQuotations = useQuotationsStore((state) => state.fetchQuotations);
  const fetchMolds = useMoldsStore((state) => state.fetchMolds);
  const moldQueryParams = useMoldsStore((state) => state.queryParams);
  const closeTab = useBusinessWorkspaceStore((state) => state.closeTab);
  const setDirty = useBusinessWorkspaceStore((state) => state.setDirty);
  const updateTab = useBusinessWorkspaceStore((state) => state.updateTab);
  const completeTask = useBusinessWorkspaceStore((state) => state.completeTask);
  const openTask = useBusinessWorkspaceStore((state) => state.openTask);
  const isEditing = tab.mode === "create" || tab.mode === "edit";
  useFormDirty(tab.id, form, isEditing);

  useEffect(() => {
    void fetchCustomers({ page: 1, size: 999 });
    void fetchProducts({ page: 1, size: 999 });
    void fetchPlastics({ page: 1, size: 999 });
    void fetchSteels({ skip: 0, limit: 999 });
    void fetchQuotations({ page: 1, size: 999 });
  }, [fetchCustomers, fetchPlastics, fetchProducts, fetchQuotations, fetchSteels]);

  useEffect(() => {
    if (tab.mode === "create" && tab.initialValues) {
      form.setFieldsValue(tab.initialValues);
    }
  }, [form, tab.initialValues, tab.mode]);

  const loadMold = useCallback(async () => {
    if (!tab.entityId) {
      setMold(null);
      return;
    }
    setLoading(true);
    try {
      const freshMoldResponse = await moldService.getMold(tab.entityId);
      const freshMold = freshMoldResponse.data;
      setMold(freshMold);
      updateTab(tab.id, {
        title: freshMold.mold_name,
        subtitle: freshMold.mold_number,
      });
      setDirty(tab.id, false);
    } finally {
      setLoading(false);
    }
  }, [setDirty, tab.entityId, tab.id, updateTab]);

  useEffect(() => {
    void loadMold();
  }, [loadMold]);

  const handleClose = () => {
    if (tab.dirty && !confirmDiscardBusinessWorkspaceChanges()) return;
    closeTab(tab.id, { force: true });
  };

  const handleSubmit = async (submitData: any, productIds: string[]) => {
    const modeBeforeSave = tab.mode;
    let savedMold: Mold;
    if (tab.entityId) {
      await moldService.updateMold({ ...submitData, id: tab.entityId });
      savedMold = (await moldService.getMold(tab.entityId)).data;
    } else {
      savedMold = await moldService.createMold(submitData);
    }

    const selectedProductIds = productIds || [];
    const selectedSet = new Set(selectedProductIds);
    await Promise.all(
      selectedProductIds.map(async (productId) => {
        await updateProduct({ id: productId, mold_id: savedMold.id }, { silent: true });
      }),
    );
    if (tab.entityId) {
      await Promise.all(
        products
          .filter((product) => product.mold_id === tab.entityId)
          .filter((product) => !selectedSet.has(product.id))
          .map((product) =>
            updateProduct({ id: product.id, mold_id: null }, { silent: true }),
          ),
      );
    }

    await fetchProducts({ page: 1, size: 999 });
    await fetchMolds(moldQueryParams);
    setMold(savedMold);
    completeTask(tab.id, {
      entity: "mold",
      modeBeforeSave,
      entityId: savedMold.id,
      record: savedMold,
      sourceTabId: tab.sourceTabId,
      relationIntent: tab.relationIntent,
    });
  };

  const handleDelete = () => {
    if (!tab.entityId) return;
    Modal.confirm({
      title: "确定要删除此模具吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        await moldService.deleteMold(tab.entityId!);
        await fetchMolds(moldQueryParams);
        closeTab(tab.id, { force: true });
      },
    });
  };

  return (
    <BusinessWorkspacePanel
      title={titleForMold(mold, tab.mode)}
      subtitle={mold?.mold_number || tab.subtitle}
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
          mold ? (
            <MoldInfoDisplay
              mold={mold}
              embedded
              relatedProducts={products.filter((product) => product.mold_id === mold.id)}
              onOpenProduct={(product) =>
                openTask({ entity: "product", mode: "view", entityId: product.id })
              }
            />
          ) : (
            <Empty description="未找到模具" />
          )
        ) : (
          <MoldForm
            visible
            form={form}
            variant="embedded"
            editingMold={mold}
            customers={customers}
            products={products}
            plastics={plastics}
            steels={steels}
            quotations={quotations}
            onClose={handleClose}
            onSubmit={handleSubmit}
            onSubmitSuccess={() => undefined}
          />
        )}
      </Spin>
    </BusinessWorkspacePanel>
  );
}
