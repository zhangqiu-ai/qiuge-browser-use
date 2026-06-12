import { useEffect, useState, memo, useCallback, useRef } from "react";
import { Alert, message } from "@/components/ui/antCompat";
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
import { MoldTable } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";
import { useBusinessWorkspaceStore } from "../../features/businessWorkspace/useBusinessWorkspaceStore";

export const Molds = memo(() => {
  const {
    molds,
    count,
    isLoading,
    error,
    fetchMolds,
    deleteMold,
    queryParams,
    setQueryParams,
  } = useMoldsStore();
  const { fetchCustomers } = useCustomerStore();
  const { products, fetchProducts } = useProductsStore();
  const { fetchPlastics } = usePlasticsStore();
  const { fetchSteels } = useSteelsStore();
  const { fetchQuotations } = useQuotationsStore();

  const [searchText, setSearchText] = useState("");
  const openTask = useBusinessWorkspaceStore((state) => state.openTask);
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

  const handleOpenCreate = useCallback(() => {
    const tabId = openTask({ entity: "mold", mode: "create" });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

  const handleOpenView = useCallback((mold: Mold) => {
    const tabId = openTask({
      entity: "mold",
      mode: "view",
      entityId: mold.id,
      title: mold.mold_name,
      subtitle: mold.mold_number,
    });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

  const handleOpenEdit = useCallback((mold: Mold) => {
    const tabId = openTask({
      entity: "mold",
      mode: "edit",
      entityId: mold.id,
      title: mold.mold_name,
      subtitle: mold.mold_number,
    });
    if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
  }, [openTask]);

  const handleOpenRelatedProduct = useCallback(
    (mold: Mold, product?: Product) => {
      const relatedProducts = products.filter(
        (item) => item.mold_id === mold.id,
      );
      const targetProduct = product || relatedProducts[0] || null;
      if (!targetProduct) return;
      const tabId = openTask({
        entity: "product",
        mode: "view",
        entityId: targetProduct.id,
        title: targetProduct.product_name,
        subtitle: targetProduct.product_number,
      });
      if (!tabId) message.warning("最多只能同时打开 6 个工作区标签");
    },
    [openTask, products],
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
    </>
  );
});
