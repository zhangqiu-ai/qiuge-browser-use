import { useEffect, useState, memo, useCallback, useRef, useMemo } from "react";
import { Alert, Switch, Tabs, message } from "antd";
import type { TabsProps } from "antd";
import { FilterOutlined } from "@ant-design/icons";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { Product } from "../../api/slice/product/types";
import { userSettingApi } from "../../api/slice/user-setting";
import { type ProductFilterConfig } from "../../api/slice/user-setting/types";
import { ProductTable, ProductForm, ProductModals } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";

export const ProductManagement = memo(() => {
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

  // 产品表单状态
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // 搜索状态
  const [searchText, setSearchText] = useState("");
  const [isTypeFilterVisible, setIsTypeFilterVisible] = useState(false);
  const [activeType, setActiveType] = useState("");

  // Modal状态
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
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

  // 表格相关处理
  const handleTableChange = (pagination: any) => {
    setQueryParams({
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  // 表单相关处理
  const handleShowForm = (product: Product | null = null) => {
    setEditingProduct(product);
    setIsFormVisible(true);
  };

  const handleFormClose = () => {
    setIsFormVisible(false);
    setEditingProduct(null);
  };

  const handleFormSubmit = async (submitData: any) => {
    try {
      const previousMoldId = editingProduct?.mold_id || null;
      if (editingProduct) {
        await updateProduct({ ...submitData, id: editingProduct.id });
      } else {
        await createProduct(submitData);
      }
      const nextMoldId = submitData?.mold_id ?? null;
      if (previousMoldId !== nextMoldId) {
        await fetchMolds({ page: 1, size: 999 });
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

  // Modal相关处理
  const handleShowProductInfo = (product: Product) => {
    setSelectedProduct(product);
    setIsProductModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProduct(id);
      message.success("产品删除成功");
    } catch (e) {
      message.error("删除失败，请重试");
    }
  };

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
        onShowProductInfo={handleShowProductInfo}
        onEdit={handleShowForm}
        onDelete={handleDelete}
        onAdd={() => handleShowForm()}
        onTableChange={handleTableChange}
        showReset={false}
        showSpecificationsColumn={true}
        hiddenColumns={["annual_demand", "unit_cost"]}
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
              style={{
                background: "#f5f7fa",
                borderRadius: 10,
                padding: "8px 12px",
                border: "1px solid #e6e8ec",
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

      <ProductForm
        visible={isFormVisible}
        editingProduct={editingProduct}
        customers={customers}
        molds={molds}
        plastics={plastics}
        quotations={quotations}
        productStatuses={productStatuses}
        onClose={handleFormClose}
        onSubmit={handleFormSubmit}
        onDelete={handleDelete}
      />

      <ProductModals
        isProductModalVisible={isProductModalVisible}
        selectedProduct={selectedProduct}
        onProductModalClose={() => setIsProductModalVisible(false)}
      />
    </>
  );
});
