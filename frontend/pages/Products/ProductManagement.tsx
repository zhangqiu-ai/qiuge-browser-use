import { useEffect, useState, memo, useCallback, useRef, useMemo } from "react";
import { Alert, Form, Modal, Switch, Tabs } from "@/components/ui/antCompat";
import type { TabsProps } from "@/components/ui/antCompat";
import { FilterOutlined } from "@/components/ui/antIconsCompat";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { Product } from "../../api/slice/product/types";
import type { Mold } from "../../api/slice/mold/types";
import { userSettingApi } from "../../api/slice/user-setting";
import { type ProductFilterConfig } from "../../api/slice/user-setting/types";
import { ProductTable, ProductWorkspaceModal } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";
import type { ManagementWorkspaceMode } from "../../components/slice/ManagementWorkspaceModal";

export const ProductManagement = memo(() => {
  const [modalForm] = Form.useForm();
  const {
    products,
    count,
    isLoading,
    error,
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    queryParams,
    productStatuses,
    fetchProductStatuses,
    setQueryParams,
  } = useProductsStore();
  const { customers, fetchCustomers } = useCustomerStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { plastics, fetchPlastics } = usePlasticsStore();
  const { quotations, fetchQuotations } = useQuotationsStore();

  const [searchText, setSearchText] = useState("");
  const [isTypeFilterVisible, setIsTypeFilterVisible] = useState(false);
  const [activeType, setActiveType] = useState("");
  const [modalMode, setModalMode] = useState<ManagementWorkspaceMode | null>(
    null,
  );
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [relatedMold, setRelatedMold] = useState<Mold | null>(null);
  const isFilterLoadedRef = useRef(false);
  const saveFilterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedSearchRef = useRef<DebouncedFunction<
    (value: string) => void
  > | null>(null);

  const loadFilterConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getProductFilterConfig();
      if (config) {
        setSearchText(config.search || "");
        setQueryParams({
          page: 1,
          search: config.search || undefined,
        });
      }
    } catch (error) {
      console.error("Failed to load product filter config:", error);
    } finally {
      isFilterLoadedRef.current = true;
    }
  }, [setQueryParams]);

  useEffect(() => {
    fetchProducts(queryParams);
  }, [fetchProducts, queryParams]);

  useEffect(() => {
    fetchProductStatuses();
    fetchCustomers({ page: 1, size: 999 });
    fetchMolds({ page: 1, size: 999 });
    fetchPlastics({ page: 1, size: 999 });
    fetchQuotations({ page: 1, size: 999 });
    loadFilterConfig();
  }, [
    fetchProductStatuses,
    fetchCustomers,
    fetchMolds,
    fetchPlastics,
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

    const config: ProductFilterConfig = {
      search: searchText.trim() || undefined,
    };

    saveFilterTimeoutRef.current = setTimeout(async () => {
      try {
        await userSettingApi.updateProductFilterConfig(config);
      } catch (error) {
        console.error("Failed to save product filter config:", error);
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
    setActiveProduct(null);
    setRelatedMold(null);
    modalForm.resetFields();
  }, [modalForm]);

  const handleOpenCreate = useCallback(() => {
    setActiveProduct(null);
    setRelatedMold(null);
    setModalMode("create");
  }, []);

  const handleOpenView = useCallback((product: Product) => {
    setActiveProduct(product);
    setRelatedMold(null);
    setModalMode("view");
  }, []);

  const handleOpenEdit = useCallback((product: Product) => {
    setActiveProduct(product);
    setRelatedMold(null);
    setModalMode("edit");
  }, []);

  const handleOpenRelatedMold = useCallback((mold: Mold) => {
    setRelatedMold(mold);
    setModalMode("view");
  }, []);

  const handleBackFromRelatedMold = useCallback(() => {
    setRelatedMold(null);
    setModalMode("view");
  }, []);

  const normalizeProductForView = useCallback(
    (base: Product | null, submitData: any, productId: string): Product => ({
      ...(base || ({} as Product)),
      ...submitData,
      id: productId,
      customer_id: submitData.customer_id ?? base?.customer_id ?? "",
      quotation_id: submitData.quotation_id ?? base?.quotation_id,
      mold_id: submitData.mold_id ?? base?.mold_id ?? null,
      plastic_id: submitData.plastic_id ?? base?.plastic_id,
      is_active: submitData.is_active ?? base?.is_active ?? true,
      status: submitData.status ?? base?.status ?? "planning",
      images: submitData.images ?? base?.images ?? [],
      specifications: submitData.specifications ?? base?.specifications ?? {},
      technical_parameters:
        submitData.technical_parameters ?? base?.technical_parameters ?? {},
      packaging_info: submitData.packaging_info ?? base?.packaging_info ?? {},
      design_files: submitData.design_files ?? base?.design_files ?? [],
      attributes: submitData.attributes ?? base?.attributes ?? {},
    }),
    [],
  );

  const handleWorkspaceSubmit = useCallback(
    async (submitData: any) => {
      try {
        const previousMoldId = activeProduct?.mold_id || null;
        let persistedProduct: Product | null = null;

        if (activeProduct) {
          const updatedProduct = await updateProduct({
            ...submitData,
            id: activeProduct.id,
          });
          persistedProduct = normalizeProductForView(
            updatedProduct || activeProduct,
            submitData,
            activeProduct.id,
          );
        } else {
          await createProduct(submitData);
          const refreshedProductsState = useProductsStore.getState().products;
          const createdProduct = [...refreshedProductsState]
            .reverse()
            .find(
              (product) =>
                product.product_number === submitData.product_number &&
                product.product_name === submitData.product_name,
            );
          if (createdProduct) {
            persistedProduct = normalizeProductForView(
              createdProduct,
              submitData,
              createdProduct.id,
            );
          }
        }

        const nextMoldId = submitData?.mold_id ?? null;
        if (previousMoldId !== nextMoldId) {
          await fetchMolds({ page: 1, size: 999 });
        }
        if (persistedProduct) {
          setActiveProduct(persistedProduct);
          setRelatedMold(null);
          setModalMode("view");
        } else {
          closeWorkspaceModal();
        }
      } catch (e) {
        console.error("提交失败:", e);
        throw e;
      }
    },
    [
      activeProduct,
      closeWorkspaceModal,
      createProduct,
      fetchMolds,
      normalizeProductForView,
      updateProduct,
    ],
  );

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

  const { groupedProducts, typeList } = useMemo(() => {
    try {
      const grouped: Record<string, Product[]> = {};
      (products || []).forEach((product) => {
        const type =
          product.product_type?.trim() || product.product_type || "未分类";
        if (!grouped[type]) grouped[type] = [];
        grouped[type].push(product);
      });
      const sortedTypes = Object.keys(grouped).sort((a, b) =>
        a.localeCompare(b, "zh-CN", { numeric: true, sensitivity: "base" }),
      );
      return { groupedProducts: grouped, typeList: sortedTypes };
    } catch (error) {
      console.error("[ProductManagement] Failed to group products:", error);
      return { groupedProducts: {}, typeList: [] };
    }
  }, [products]);

  useEffect(() => {
    if (!isTypeFilterVisible) {
      setActiveType("");
      return;
    }
    if (typeList.length === 0) {
      setActiveType("");
      return;
    }
    setActiveType((prev) => (typeList.includes(prev) ? prev : typeList[0]));
  }, [isTypeFilterVisible, typeList]);

  const tabItems = useMemo<TabsProps["items"]>(() => {
    try {
      return typeList.map((type) => ({
        key: type,
        label: `${type} (${groupedProducts[type]?.length || 0})`,
      }));
    } catch (error) {
      console.error("[ProductManagement] Failed to build tabs:", error);
      return [];
    }
  }, [groupedProducts, typeList]);

  const filteredProducts = useMemo(() => {
    try {
      if (!isTypeFilterVisible || !activeType) return products;
      return groupedProducts[activeType] || [];
    } catch (error) {
      console.error("[ProductManagement] Failed to filter products:", error);
      return products;
    }
  }, [activeType, groupedProducts, isTypeFilterVisible, products]);

  const displayCount =
    isTypeFilterVisible && activeType ? filteredProducts.length : count;

  const handleTypeFilterToggle = useCallback((checked: boolean) => {
    setIsTypeFilterVisible(checked);
    if (!checked) {
      setActiveType("");
    }
  }, []);

  const handleTypeChange = useCallback(
    (key: string) => {
      setActiveType(key);
      setQueryParams({ page: 1 });
    },
    [setQueryParams],
  );

  const handleRequestEdit = useCallback(() => {
    if (!activeProduct || relatedMold) return;
    setModalMode("edit");
  }, [activeProduct, relatedMold]);

  const handleVersionChanged = useCallback(async () => {
    if (!activeProduct) return;
    await fetchProducts(queryParams);
    const refreshedProduct = useProductsStore
      .getState()
      .products.find((item) => item.id === activeProduct.id);
    if (refreshedProduct) {
      setActiveProduct(refreshedProduct);
    }
  }, [activeProduct, fetchProducts, queryParams]);

  const handleCancelEdit = useCallback(() => {
    if (!activeProduct) {
      closeWorkspaceModal();
      return;
    }
    setModalMode("view");
  }, [activeProduct, closeWorkspaceModal]);

  const handleWorkspaceDelete = useCallback(() => {
    if (!activeProduct) return;
    Modal.confirm({
      title: "确定要删除此产品吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        await deleteProduct(activeProduct.id);
        closeWorkspaceModal();
      },
    });
  }, [activeProduct, closeWorkspaceModal, deleteProduct]);

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <ProductTable
        products={filteredProducts}
        molds={molds}
        count={displayCount}
        isLoading={isLoading}
        queryParams={queryParams}
        searchText={searchText}
        onSearchChange={handleSearchChange}
        onSearch={handleSearch}
        onReset={handleReset}
        onShowProductInfo={handleOpenView}
        onEdit={handleOpenEdit}
        onDelete={deleteProduct}
        onAdd={handleOpenCreate}
        onTableChange={handleTableChange}
        showReset={false}
        showSpecificationsColumn={true}
        hiddenColumns={["annual_demand", "unit_cost"]}
        density="compact"
        openOnDoubleClick={true}
        onShowRelatedMold={handleOpenRelatedMold}
        actionExtras={
          <Switch
            checked={isTypeFilterVisible}
            onChange={handleTypeFilterToggle}
            checkedChildren={<FilterOutlined />}
            unCheckedChildren={<FilterOutlined />}
          />
        }
        productStatuses={productStatuses}
        afterSearchContent={
          isTypeFilterVisible ? (
            <div
              className="theme-tab-strip"
              style={{
                borderRadius: 10,
                padding: "8px 12px",
                overflowX: "auto",
              }}
            >
              <Tabs
                activeKey={activeType}
                items={tabItems}
                onChange={handleTypeChange}
                size="small"
                tabBarStyle={{ marginBottom: 0, minWidth: "max-content" }}
              />
            </div>
          ) : null
        }
      />

      <ProductWorkspaceModal
        open={Boolean(modalMode)}
        mode={modalMode}
        product={activeProduct}
        relatedMold={relatedMold}
        form={modalForm}
        customers={customers}
        molds={molds}
        plastics={plastics}
        quotations={quotations}
        productStatuses={productStatuses}
        onClose={closeWorkspaceModal}
        onRequestEdit={handleRequestEdit}
        onCancelEdit={handleCancelEdit}
        onDelete={handleWorkspaceDelete}
        onSubmit={handleWorkspaceSubmit}
        onAfterSubmit={() => undefined}
        onVersionChanged={handleVersionChanged}
        onOpenMold={handleOpenRelatedMold}
        onBack={relatedMold ? handleBackFromRelatedMold : undefined}
      />
    </>
  );
});
