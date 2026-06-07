import { useEffect, useState, memo, useCallback, useRef } from "react";
import { Alert, Form, Modal } from "@/components/ui/antCompat";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useSteelsStore } from "../../stores/slice/useSteelsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { Mold } from "../../api/slice/mold/types";
import type { Product } from "../../api/slice/product/types";
import { userSettingApi } from "../../api/slice/user-setting";
import { type MoldFilterConfig } from "../../api/slice/user-setting/types";
import { MoldTable, MoldWorkspaceModal } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";
import type { ManagementWorkspaceMode } from "../../components/slice/ManagementWorkspaceModal";

export const Molds = memo(() => {
  const [modalForm] = Form.useForm();
  const {
    molds,
    count,
    isLoading,
    error,
    fetchMolds,
    createMold,
    updateMold,
    deleteMold,
    queryParams,
    setQueryParams,
  } = useMoldsStore();
  const { customers, fetchCustomers } = useCustomerStore();
  const { products, fetchProducts } = useProductsStore();
  const { plastics, fetchPlastics } = usePlasticsStore();
  const { steels, fetchSteels } = useSteelsStore();
  const { quotations, fetchQuotations } = useQuotationsStore();

  const [searchText, setSearchText] = useState("");
  const [modalMode, setModalMode] = useState<ManagementWorkspaceMode | null>(
    null,
  );
  const [activeMold, setActiveMold] = useState<Mold | null>(null);
  const [relatedProduct, setRelatedProduct] = useState<Product | null>(null);
  const isFilterLoadedRef = useRef(false);
  const saveFilterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedSearchRef = useRef<DebouncedFunction<
    (value: string) => void
  > | null>(null);
  const lastQueryKeyRef = useRef<string>("");

  const buildQueryKey = useCallback((params: Record<string, any>) => {
    const sortedKeys = Object.keys(params).sort();
    const normalized = sortedKeys.reduce<Record<string, any>>((acc, key) => {
      acc[key] = params[key];
      return acc;
    }, {});
    return JSON.stringify(normalized);
  }, []);

  const loadFilterConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getMoldFilterConfig();
      if (config) {
        setSearchText(config.search || "");
        setQueryParams({
          page: 1,
          search: config.search || undefined,
        });
      }
    } catch (error) {
      console.error("Failed to load mold filter config:", error);
    } finally {
      isFilterLoadedRef.current = true;
    }
  }, [setQueryParams]);

  useEffect(() => {
    const queryKey = buildQueryKey(queryParams || {});
    if (queryKey === lastQueryKeyRef.current) return;
    lastQueryKeyRef.current = queryKey;
    fetchMolds(queryParams);
  }, [buildQueryKey, fetchMolds, queryParams]);

  useEffect(() => {
    fetchCustomers({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchPlastics({ page: 1, size: 999 });
    fetchSteels({ skip: 0, limit: 999 });
    fetchQuotations({ page: 1, size: 999 });
    loadFilterConfig();
  }, [
    fetchCustomers,
    fetchProducts,
    fetchPlastics,
    fetchSteels,
    fetchQuotations,
    loadFilterConfig,
  ]);

  useEffect(() => {
    debouncedSearchRef.current = debounce((value: string) => {
      const trimmedSearch = value.trim();
      setQueryParams({
        page: 1,
        search: trimmedSearch || undefined,
      });
    }, 300);

    return () => {
      if (debouncedSearchRef.current?.cancel) {
        debouncedSearchRef.current.cancel();
      }
    };
  }, [setQueryParams]);

  useEffect(() => {
    if (!isFilterLoadedRef.current) return;
    if (saveFilterTimeoutRef.current) {
      clearTimeout(saveFilterTimeoutRef.current);
    }

    const config: MoldFilterConfig = {
      search: searchText.trim() || undefined,
    };

    saveFilterTimeoutRef.current = setTimeout(async () => {
      try {
        await userSettingApi.updateMoldFilterConfig(config);
      } catch (error) {
        console.error("Failed to save mold filter config:", error);
      }
    }, 500);

    return () => {
      if (saveFilterTimeoutRef.current) {
        clearTimeout(saveFilterTimeoutRef.current);
      }
    };
  }, [searchText]);

  const handleTableChange = (pagination: any) => {
    setQueryParams({
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const closeWorkspaceModal = useCallback(() => {
    setModalMode(null);
    setActiveMold(null);
    setRelatedProduct(null);
    modalForm.resetFields();
  }, [modalForm]);

  const handleOpenCreate = useCallback(() => {
    setActiveMold(null);
    setRelatedProduct(null);
    setModalMode("create");
  }, []);

  const handleOpenView = useCallback((mold: Mold) => {
    setActiveMold(mold);
    setRelatedProduct(null);
    setModalMode("view");
  }, []);

  const handleOpenEdit = useCallback((mold: Mold) => {
    setActiveMold(mold);
    setRelatedProduct(null);
    setModalMode("edit");
  }, []);

  const handleOpenRelatedProduct = useCallback(
    (mold: Mold, product?: Product) => {
      const relatedProducts = products.filter(
        (item) => item.mold_id === mold.id,
      );
      const targetProduct = product || relatedProducts[0] || null;
      if (!targetProduct) return;
      setActiveMold(mold);
      setRelatedProduct(targetProduct);
      setModalMode("view");
    },
    [products],
  );

  const handleBackFromRelatedProduct = useCallback(() => {
    setRelatedProduct(null);
    setModalMode("view");
  }, []);

  const handleRequestEdit = useCallback(() => {
    if (!activeMold || relatedProduct) return;
    setModalMode("edit");
  }, [activeMold, relatedProduct]);

  const handleVersionChanged = useCallback(async () => {
    if (!activeMold) return;
    await fetchMolds(queryParams);
    const refreshedMold = useMoldsStore
      .getState()
      .molds.find((item) => item.id === activeMold.id);
    if (refreshedMold) {
      setActiveMold(refreshedMold);
    }
  }, [activeMold, fetchMolds, queryParams]);

  const handleCancelEdit = useCallback(() => {
    if (!activeMold) {
      closeWorkspaceModal();
      return;
    }
    setModalMode("view");
  }, [activeMold, closeWorkspaceModal]);

  const handleWorkspaceDelete = useCallback(() => {
    if (!activeMold) return;
    Modal.confirm({
      title: "确定要删除此模具吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        await deleteMold(activeMold.id);
        closeWorkspaceModal();
      },
    });
  }, [activeMold, closeWorkspaceModal, deleteMold]);

  const normalizeMoldForView = useCallback(
    (base: Mold | null, submitData: any, moldId: string): Mold => ({
      ...(base || ({} as Mold)),
      ...submitData,
      id: moldId,
      customer_id: submitData.customer_id ?? base?.customer_id ?? "",
      quotation_id: submitData.quotation_id ?? base?.quotation_id,
      steel_id: submitData.steel_id ?? base?.steel_id,
      plastic_id: submitData.plastic_id ?? base?.plastic_id,
      project_start_date: submitData.project_start_date || null,
      planned_delivery_date: submitData.planned_delivery_date || null,
      actual_delivery_date: submitData.actual_delivery_date || null,
      mold_transfer_date: submitData.mold_transfer_date || null,
      last_maintenance_date: submitData.last_maintenance_date || null,
      status: submitData.status ?? base?.status ?? "planning",
      images: submitData.images ?? base?.images ?? [],
    }),
    [],
  );

  const handleWorkspaceSubmit = async (
    submitData: any,
    productIds: string[],
  ) => {
    try {
      let persistedMold: Mold | null = null;

      if (activeMold) {
        await updateMold({ ...submitData, id: activeMold.id });
        persistedMold = normalizeMoldForView(
          activeMold,
          submitData,
          activeMold.id,
        );
      } else {
        const newMold = await createMold(submitData);
        if (newMold) {
          persistedMold = normalizeMoldForView(newMold, submitData, newMold.id);
        }
      }

      const persistedMoldId = persistedMold?.id || null;

      if (persistedMoldId) {
        const allProducts = products;
        const selectedProductIds = productIds || [];
        const stillRelatedProductIds = new Set(selectedProductIds);

        const updatePromises = selectedProductIds.map(
          async (productId: string) => {
            const product = allProducts.find((item) => item.id === productId);
            if (!product) return;
            const { updateProduct } = useProductsStore.getState();
            await updateProduct(
              { id: productId, mold_id: persistedMoldId },
              { silent: true },
            );
          },
        );

        const clearPromises = activeMold
          ? allProducts
              .filter((item) => item.mold_id === activeMold.id)
              .filter((item) => !stillRelatedProductIds.has(item.id))
              .map(async (product) => {
                const { updateProduct } = useProductsStore.getState();
                await updateProduct(
                  { id: product.id, mold_id: null },
                  { silent: true },
                );
              })
          : [];

        await Promise.all([...updatePromises, ...clearPromises]);
      }

      await fetchProducts({ page: 1, size: 999 });
      await fetchMolds(queryParams);

      if (persistedMold) {
        setActiveMold(persistedMold);
        setRelatedProduct(null);
        setModalMode("view");
      } else {
        closeWorkspaceModal();
      }
    } catch (e) {
      console.error("提交失败:", e);
      throw e;
    }
  };

  // 搜索相关处理
  const handleSearch = useCallback(() => {
    const trimmedSearch = searchText.trim();
    setQueryParams({
      page: 1,
      search: trimmedSearch || undefined,
    });
  }, [searchText, setQueryParams]);

  const handleSearchChange = useCallback((value: string) => {
    setSearchText(value);
    if (debouncedSearchRef.current) {
      debouncedSearchRef.current(value);
    }
  }, []);

  const handleReset = useCallback(() => {
    setSearchText("");
    setQueryParams({
      page: 1,
      search: undefined,
    });
  }, [setQueryParams]);

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <div className="theme-page theme-page--management">
        <MoldTable
          molds={molds}
          count={count}
          isLoading={isLoading}
          queryParams={queryParams}
          products={products}
          searchText={searchText}
          onSearchChange={handleSearchChange}
          onSearch={handleSearch}
          onReset={handleReset}
          onShowMoldInfo={handleOpenView}
          onShowMoldProducts={handleOpenRelatedProduct}
          onEdit={handleOpenEdit}
          onDelete={deleteMold}
          onAdd={handleOpenCreate}
          onTableChange={handleTableChange}
        />
      </div>

      <MoldWorkspaceModal
        open={Boolean(modalMode)}
        mode={modalMode}
        mold={activeMold}
        relatedProduct={relatedProduct}
        form={modalForm}
        customers={customers}
        products={products}
        plastics={plastics}
        steels={steels}
        quotations={quotations}
        onClose={closeWorkspaceModal}
        onRequestEdit={handleRequestEdit}
        onCancelEdit={handleCancelEdit}
        onDelete={handleWorkspaceDelete}
        onSubmit={handleWorkspaceSubmit}
        onAfterSubmit={() => undefined}
        onVersionChanged={handleVersionChanged}
        onOpenProduct={(product) => {
          if (!activeMold) return;
          handleOpenRelatedProduct(activeMold, product);
        }}
        onBack={relatedProduct ? handleBackFromRelatedProduct : undefined}
      />
    </>
  );
});
