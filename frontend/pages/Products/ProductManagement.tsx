import { useEffect, useState, memo, useCallback, useRef, useMemo } from "react";
import { Alert, message } from "antd";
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
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    undefined,
  );
  const [productTypeFilter, setProductTypeFilter] = useState<
    string | undefined
  >(undefined);
  const [customerFilter, setCustomerFilter] = useState<string | undefined>(
    undefined,
  );
  const [moldFilter, setMoldFilter] = useState<string | undefined>(undefined);
  const [plasticFilter, setPlasticFilter] = useState<string | undefined>(
    undefined,
  );
  const [quotationFilter, setQuotationFilter] = useState<string | undefined>(
    undefined,
  );
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | undefined>(
    undefined,
  );

  // Modal状态
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const isFilterLoadedRef = useRef(false);
  const saveFilterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedSearchRef = useRef<DebouncedFunction<
    (value: string) => void
  > | null>(null);

  const productTypeOptions = useMemo(() => {
    const uniqueTypes = Array.from(
      new Set(
        products
          .map((product) => product.product_type)
          .filter((type) => typeof type === "string" && type.trim()),
      ),
    ) as string[];
    if (productTypeFilter && !uniqueTypes.includes(productTypeFilter)) {
      return [productTypeFilter, ...uniqueTypes];
    }
    return uniqueTypes;
  }, [products, productTypeFilter]);

  const statusOptions = useMemo(
    () => Object.keys(productStatuses || {}),
    [productStatuses],
  );

  const loadFilterConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getProductFilterConfig();
      if (config) {
        setSearchText(config.search || "");
        setStatusFilter(config.status);
        setProductTypeFilter(config.product_type);
        setCustomerFilter(config.customer_id);
        setMoldFilter(config.mold_id);
        setPlasticFilter(config.plastic_id);
        setQuotationFilter(config.quotation_id);
        setIsActiveFilter(
          config.is_active === undefined ? undefined : config.is_active,
        );
        setQueryParams({
          page: 1,
          search: config.search || undefined,
          status: config.status || undefined,
          product_type: config.product_type || undefined,
          customer_id: config.customer_id || undefined,
          mold_id: config.mold_id || undefined,
          plastic_id: config.plastic_id || undefined,
          quotation_id: config.quotation_id || undefined,
          is_active:
            config.is_active === undefined ? undefined : config.is_active,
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
    setQueryParams({
      page: 1,
      status: statusFilter || undefined,
      product_type: productTypeFilter || undefined,
      customer_id: customerFilter || undefined,
      mold_id: moldFilter || undefined,
      plastic_id: plasticFilter || undefined,
      quotation_id: quotationFilter || undefined,
      is_active: isActiveFilter,
    });
  }, [
    statusFilter,
    productTypeFilter,
    customerFilter,
    moldFilter,
    plasticFilter,
    quotationFilter,
    isActiveFilter,
    setQueryParams,
  ]);

  useEffect(() => {
    if (!isFilterLoadedRef.current) return;
    if (saveFilterTimeoutRef.current) {
      clearTimeout(saveFilterTimeoutRef.current);
    }

    const config: ProductFilterConfig = {
      search: searchText.trim() || undefined,
      status: statusFilter || undefined,
      product_type: productTypeFilter || undefined,
      customer_id: customerFilter || undefined,
      mold_id: moldFilter || undefined,
      plastic_id: plasticFilter || undefined,
      quotation_id: quotationFilter || undefined,
      is_active: isActiveFilter,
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
  }, [
    searchText,
    statusFilter,
    productTypeFilter,
    customerFilter,
    moldFilter,
    plasticFilter,
    quotationFilter,
    isActiveFilter,
  ]);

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
      if (editingProduct) {
        await updateProduct({ ...submitData, id: editingProduct.id });
      } else {
        await createProduct(submitData);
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
    setStatusFilter(undefined);
    setProductTypeFilter(undefined);
    setCustomerFilter(undefined);
    setMoldFilter(undefined);
    setPlasticFilter(undefined);
    setQuotationFilter(undefined);
    setIsActiveFilter(undefined);
    setQueryParams({
      page: 1,
      search: undefined,
      status: undefined,
      product_type: undefined,
      customer_id: undefined,
      mold_id: undefined,
      plastic_id: undefined,
      quotation_id: undefined,
      is_active: undefined,
    });
  }, [setQueryParams]);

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
        products={products}
        count={count}
        isLoading={isLoading}
        queryParams={queryParams}
        searchText={searchText}
        statusOptions={statusOptions}
        productTypeOptions={productTypeOptions}
        customerOptions={customers}
        moldOptions={molds}
        plasticOptions={plastics}
        quotationOptions={quotations}
        statusFilter={statusFilter}
        productTypeFilter={productTypeFilter}
        customerFilter={customerFilter}
        moldFilter={moldFilter}
        plasticFilter={plasticFilter}
        quotationFilter={quotationFilter}
        isActiveFilter={isActiveFilter}
        onSearchChange={handleSearchChange}
        onSearch={handleSearch}
        onReset={handleReset}
        onStatusChange={setStatusFilter}
        onProductTypeChange={setProductTypeFilter}
        onCustomerChange={setCustomerFilter}
        onMoldChange={setMoldFilter}
        onPlasticChange={setPlasticFilter}
        onQuotationChange={setQuotationFilter}
        onIsActiveChange={setIsActiveFilter}
        onShowProductInfo={handleShowProductInfo}
        onEdit={handleShowForm}
        onDelete={handleDelete}
        onAdd={() => handleShowForm()}
        onTableChange={handleTableChange}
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
