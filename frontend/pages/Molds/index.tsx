import { useEffect, useState, memo, useCallback, useRef } from "react";
import { Alert } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useSteelsStore } from "../../stores/slice/useSteelsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { Mold } from "../../api/slice/mold/types";
import { moldService } from "../../api";
import { userSettingApi } from "../../api/slice/user-setting";
import { type MoldFilterConfig } from "../../api/slice/user-setting/types";
import { MoldForm, MoldTable, MoldModals } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";

export const Molds = memo(() => {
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

  // 模具表单状态
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingMold, setEditingMold] = useState<Mold | null>(null);

  // 搜索状态
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    undefined,
  );
  const [customerFilter, setCustomerFilter] = useState<string | undefined>(
    undefined,
  );
  const [requirementLevelFilter, setRequirementLevelFilter] = useState<
    string | undefined
  >(undefined);
  const [dateRange, setDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);

  // 枚举值
  const [moldStatuses, setMoldStatuses] = useState<string[]>([]);
  const [requirementLevels, setRequirementLevels] = useState<string[]>([]);

  // Modal状态
  const [isProductsModalVisible, setIsProductsModalVisible] = useState(false);
  const [selectedMold, setSelectedMold] = useState<Mold | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [isMoldInfoModalVisible, setIsMoldInfoModalVisible] = useState(false);
  const [currentMold, setCurrentMold] = useState<Mold | null>(null);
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

  const loadEnums = useCallback(async () => {
    try {
      const [statuses, levels] = await Promise.all([
        moldService.getStatuses(),
        moldService.getRequirementLevels(),
      ]);
      setMoldStatuses(statuses);
      setRequirementLevels(levels);
    } catch (error) {
      console.error("Failed to fetch mold enums:", error);
    }
  }, []);

  const loadFilterConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getMoldFilterConfig();
      if (config) {
        setSearchText(config.search || "");
        setStatusFilter(config.status);
        setCustomerFilter(config.customer_id);
        setRequirementLevelFilter(config.requirement_level);
        if (config.start_date || config.end_date) {
          setDateRange([
            config.start_date ? dayjs(config.start_date) : null,
            config.end_date ? dayjs(config.end_date) : null,
          ]);
        } else {
          setDateRange(null);
        }
        setQueryParams({
          page: 1,
          search: config.search || undefined,
          status: config.status || undefined,
          customer_id: config.customer_id || undefined,
          requirement_level: config.requirement_level || undefined,
          start_date: config.start_date || undefined,
          end_date: config.end_date || undefined,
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
    loadEnums();
    loadFilterConfig();
  }, [
    fetchCustomers,
    fetchProducts,
    fetchPlastics,
    fetchSteels,
    fetchQuotations,
    loadEnums,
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
    const startDate = dateRange?.[0]?.toISOString();
    const endDate = dateRange?.[1]?.toISOString();
    setQueryParams({
      page: 1,
      status: statusFilter || undefined,
      customer_id: customerFilter || undefined,
      requirement_level: requirementLevelFilter || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    });
  }, [
    statusFilter,
    customerFilter,
    requirementLevelFilter,
    dateRange,
    setQueryParams,
  ]);

  useEffect(() => {
    if (!isFilterLoadedRef.current) return;
    if (saveFilterTimeoutRef.current) {
      clearTimeout(saveFilterTimeoutRef.current);
    }

    const config: MoldFilterConfig = {
      search: searchText.trim() || undefined,
      status: statusFilter || undefined,
      customer_id: customerFilter || undefined,
      requirement_level: requirementLevelFilter || undefined,
      start_date: dateRange?.[0]?.toISOString(),
      end_date: dateRange?.[1]?.toISOString(),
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
  }, [
    searchText,
    statusFilter,
    customerFilter,
    requirementLevelFilter,
    dateRange,
  ]);

  // 表格相关处理
  const handleTableChange = (pagination: any) => {
    setQueryParams({
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  // 表单相关处理
  const handleShowForm = (mold: Mold | null = null) => {
    setEditingMold(mold);
    setIsFormVisible(true);
  };

  const handleFormClose = () => {
    setIsFormVisible(false);
    setEditingMold(null);
  };

  const handleFormSubmit = async (submitData: any, productIds: string[]) => {
    try {
      let createdMoldId: string | null = null;

      if (editingMold) {
        await updateMold({ ...submitData, id: editingMold.id });
        createdMoldId = editingMold.id;
      } else {
        const newMold = await createMold(submitData);
        if (newMold) {
          createdMoldId = newMold.id;
        }
      }

      // 更新产品关联
      if (createdMoldId && productIds && productIds.length > 0) {
        const allProducts = products;

        // 更新选中的产品，设置其 mold_id 为当前模具
        const updatePromises = productIds.map(async (productId: string) => {
          const product = allProducts.find((p) => p.id === productId);
          if (product) {
            const { updateProduct } = useProductsStore.getState();
            await updateProduct({
              id: productId,
              mold_id: createdMoldId,
            });
          }
        });

        // 如果是在编辑模式下，还需要清除之前关联但现在未选中的产品的 mold_id
        if (editingMold) {
          const previouslyRelatedProducts = allProducts.filter(
            (p) => p.mold_id === editingMold.id,
          );
          const stillRelatedProductIds = new Set(productIds);

          const clearPromises = previouslyRelatedProducts
            .filter((p) => !stillRelatedProductIds.has(p.id))
            .map(async (product) => {
              const { updateProduct } = useProductsStore.getState();
              await updateProduct({
                id: product.id,
                mold_id: undefined,
              });
            });

          await Promise.all([...updatePromises, ...clearPromises]);
        } else {
          await Promise.all(updatePromises);
        }
      }

      // 重新获取模具列表以显示最新的关联关系
      await fetchMolds(queryParams);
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
    setStatusFilter(undefined);
    setCustomerFilter(undefined);
    setRequirementLevelFilter(undefined);
    setDateRange(null);
    setQueryParams({
      page: 1,
      search: undefined,
      status: undefined,
      customer_id: undefined,
      requirement_level: undefined,
      start_date: undefined,
      end_date: undefined,
    });
  }, [setQueryParams]);

  // Modal相关处理
  const handleShowMoldProducts = (mold: Mold, product?: any) => {
    setSelectedMold(mold);
    if (product) {
      setSelectedProduct(product);
    }
    setIsProductsModalVisible(true);
  };

  const handleShowMoldInfo = (mold: Mold) => {
    setCurrentMold(mold);
    setIsMoldInfoModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMold(id);
    } catch (e) {
      // Error is already handled and displayed by the store
    }
  };

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <MoldTable
        molds={molds}
        count={count}
        isLoading={isLoading}
        queryParams={queryParams}
        products={products}
        searchText={searchText}
        statusOptions={moldStatuses}
        requirementLevelOptions={requirementLevels}
        customerOptions={customers}
        statusFilter={statusFilter}
        customerFilter={customerFilter}
        requirementLevelFilter={requirementLevelFilter}
        dateRange={dateRange}
        onSearchChange={handleSearchChange}
        onSearch={handleSearch}
        onReset={handleReset}
        onStatusChange={setStatusFilter}
        onCustomerChange={setCustomerFilter}
        onRequirementLevelChange={setRequirementLevelFilter}
        onDateRangeChange={setDateRange}
        onShowMoldInfo={handleShowMoldInfo}
        onShowMoldProducts={handleShowMoldProducts}
        onEdit={handleShowForm}
        onDelete={handleDelete}
        onAdd={() => handleShowForm()}
        onTableChange={handleTableChange}
      />

      <MoldForm
        visible={isFormVisible}
        editingMold={editingMold}
        customers={customers}
        products={products}
        plastics={plastics}
        steels={steels}
        quotations={quotations}
        onClose={handleFormClose}
        onSubmit={handleFormSubmit}
        onDelete={handleDelete}
      />

      <MoldModals
        isProductsModalVisible={isProductsModalVisible}
        selectedMold={selectedMold}
        selectedProduct={selectedProduct}
        products={products}
        onProductsModalClose={() => setIsProductsModalVisible(false)}
        onProductBack={() => setSelectedProduct(null)}
        onProductSelect={setSelectedProduct}
        isMoldInfoModalVisible={isMoldInfoModalVisible}
        currentMold={currentMold}
        onMoldInfoModalClose={() => setIsMoldInfoModalVisible(false)}
      />
    </>
  );
});
