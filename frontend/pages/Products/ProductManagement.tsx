import { useEffect, useState, memo, useCallback, useRef, useMemo } from "react";
import { Alert, Switch, Tabs, message } from "@/components/ui/antCompat";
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
import { ProductTable } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";
import { useBusinessWorkspaceStore } from "../../features/businessWorkspace/useBusinessWorkspaceStore";

export const ProductManagement = memo(() => {
  const {
    products,
    count,
    isLoading,
    error,
    fetchProducts,
    deleteProduct,
    queryParams,
    productStatuses,
    fetchProductStatuses,
    setQueryParams,
  } = useProductsStore();
  const { fetchCustomers } = useCustomerStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { fetchPlastics } = usePlasticsStore();
  const { fetchQuotations } = useQuotationsStore();

  const [searchText, setSearchText] = useState("");
  const [isTypeFilterVisible, setIsTypeFilterVisible] = useState(false);
  const [activeType, setActiveType] = useState("");
  const openTask = useBusinessWorkspaceStore((state) => state.openTask);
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

  const handleOpenCreate = useCallback(() => {
    const tabId = openTask({ entity: "product", mode: "create" });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

  const handleOpenView = useCallback((product: Product) => {
    const tabId = openTask({
      entity: "product",
      mode: "view",
      entityId: product.id,
      title: product.product_name,
      subtitle: product.product_number,
    });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

  const handleOpenEdit = useCallback((product: Product) => {
    const tabId = openTask({
      entity: "product",
      mode: "edit",
      entityId: product.id,
      title: product.product_name,
      subtitle: product.product_number,
    });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

  const handleOpenRelatedMold = useCallback((mold: Mold) => {
    const tabId = openTask({
      entity: "mold",
      mode: "view",
      entityId: mold.id,
      title: mold.mold_name,
      subtitle: mold.mold_number,
    });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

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
    </>
  );
});
