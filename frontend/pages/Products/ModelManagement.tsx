import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Empty, Tabs } from "antd";
import type { TabsProps } from "antd";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { Product } from "../../api/slice/product/types";
import { ProductModals, ProductTable } from "./components";
import { debounce, type DebouncedFunction } from "../../common/utils/debounce";

const ALL_PRODUCTS_SIZE = 9999;
const UNCLASSIFIED_TYPE = "未分类";

interface ProductGroupResult {
  groupedProducts: Record<string, Product[]>;
  typeList: string[];
}

export const ModelManagement = memo(() => {
  const { products, isLoading, error, fetchProducts } = useProductsStore();

  const [searchText, setSearchText] = useState("");
  const [activeType, setActiveType] = useState("");
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [tablePagination, setTablePagination] = useState({
    page: 1,
    size: 10,
  });
  const debouncedSearchRef = useRef<DebouncedFunction<
    (value: string) => void
  > | null>(null);

  const fetchAllProducts = useCallback(
    async (search?: string) => {
      try {
        await fetchProducts({
          page: 1,
          size: ALL_PRODUCTS_SIZE,
          search,
          is_active: true,
        });
        return true;
      } catch (error) {
        console.error("[ModelManagement] Failed to fetch products:", error);
        return false;
      }
    },
    [fetchProducts],
  );

  useEffect(() => {
    fetchAllProducts();
  }, [fetchAllProducts]);

  useEffect(() => {
    debouncedSearchRef.current = debounce((value: string) => {
      const trimmedSearch = value.trim();
      setTablePagination((prev) => ({ ...prev, page: 1 }));
      fetchAllProducts(trimmedSearch || undefined);
    }, 300);

    return () => {
      if (debouncedSearchRef.current?.cancel) {
        debouncedSearchRef.current.cancel();
      }
    };
  }, [fetchAllProducts]);

  const { groupedProducts, typeList } = useMemo<ProductGroupResult>(() => {
    try {
      const grouped: Record<string, Product[]> = {};
      (products || []).forEach((product) => {
        const type =
          product.product_type?.trim() ||
          product.product_type ||
          UNCLASSIFIED_TYPE;
        if (!grouped[type]) grouped[type] = [];
        grouped[type].push(product);
      });
      const sortedTypes = Object.keys(grouped).sort((a, b) =>
        a.localeCompare(b, "zh-CN", { numeric: true, sensitivity: "base" }),
      );
      return { groupedProducts: grouped, typeList: sortedTypes };
    } catch (error) {
      console.error("[ModelManagement] Failed to group products:", error);
      return { groupedProducts: {}, typeList: [] };
    }
  }, [products]);

  useEffect(() => {
    try {
      if (typeList.length === 0) {
        setActiveType("");
        return;
      }
      setActiveType((prev) => (typeList.includes(prev) ? prev : typeList[0]));
    } catch (error) {
      console.error("[ModelManagement] Failed to sync active type:", error);
    }
  }, [typeList]);

  const handleTableChange = useCallback((pagination: any) => {
    try {
      setTablePagination({
        page: pagination.current,
        size: pagination.pageSize,
      });
      return pagination;
    } catch (error) {
      console.error("[ModelManagement] Failed to update pagination:", error);
      return pagination;
    }
  }, []);

  const handleSearch = useCallback(() => {
    try {
      const trimmedSearch = searchText.trim();
      setTablePagination((prev) => ({ ...prev, page: 1 }));
      fetchAllProducts(trimmedSearch || undefined);
      return true;
    } catch (error) {
      console.error("[ModelManagement] Failed to search products:", error);
      return false;
    }
  }, [fetchAllProducts, searchText]);

  const handleSearchChange = useCallback((value: string) => {
    try {
      setSearchText(value);
      if (debouncedSearchRef.current) {
        debouncedSearchRef.current(value);
      }
      return value;
    } catch (error) {
      console.error("[ModelManagement] Failed to update search:", error);
      return value;
    }
  }, []);

  const handleReset = useCallback(() => {
    try {
      setSearchText("");
      setTablePagination((prev) => ({ ...prev, page: 1 }));
      fetchAllProducts(undefined);
      return true;
    } catch (error) {
      console.error("[ModelManagement] Failed to reset search:", error);
      return false;
    }
  }, [fetchAllProducts]);

  const handleTabChange = useCallback((key: string) => {
    try {
      setActiveType(key);
      setTablePagination((prev) => ({ ...prev, page: 1 }));
      return key;
    } catch (error) {
      console.error("[ModelManagement] Failed to switch type:", error);
      return key;
    }
  }, []);

  const handleShowProductInfo = useCallback((product: Product) => {
    try {
      setSelectedProduct(product);
      setIsProductModalVisible(true);
      return product;
    } catch (error) {
      console.error("[ModelManagement] Failed to open product modal:", error);
      return product;
    }
  }, []);

  const handleCloseProductModal = useCallback(() => {
    try {
      setIsProductModalVisible(false);
      return true;
    } catch (error) {
      console.error("[ModelManagement] Failed to close product modal:", error);
      return false;
    }
  }, []);

  const noopAction = useCallback((value?: unknown) => {
    try {
      return value ?? null;
    } catch (error) {
      console.error("[ModelManagement] Action failed:", error);
      return value ?? null;
    }
  }, []);

  const currentProducts = useMemo(() => {
    try {
      if (!activeType) return [];
      return groupedProducts[activeType] || [];
    } catch (error) {
      console.error(
        "[ModelManagement] Failed to read current products:",
        error,
      );
      return [];
    }
  }, [activeType, groupedProducts]);

  const tableQueryParams = useMemo(
    () => ({ page: tablePagination.page, size: tablePagination.size }),
    [tablePagination.page, tablePagination.size],
  );

  const tabItems = useMemo<TabsProps["items"]>(() => {
    try {
      return typeList.map((type) => ({
        key: type,
        label: `${type} (${groupedProducts[type]?.length || 0})`,
      }));
    } catch (error) {
      console.error("[ModelManagement] Failed to build tabs:", error);
      return [];
    }
  }, [groupedProducts, typeList]);

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      {typeList.length === 0 ? (
        <div style={{ padding: 24 }}>
          <Empty description="暂无产品数据" />
        </div>
      ) : (
        <>
          <div style={{ padding: "0 16px" }}>
            <Tabs
              activeKey={activeType}
              items={tabItems}
              onChange={handleTabChange}
              size="small"
              tabBarStyle={{ marginBottom: 8 }}
            />
          </div>
          <ProductTable
            products={currentProducts}
            count={currentProducts.length}
            isLoading={isLoading}
            queryParams={tableQueryParams}
            searchText={searchText}
            onSearchChange={handleSearchChange}
            onSearch={handleSearch}
            onReset={handleReset}
            onShowProductInfo={handleShowProductInfo}
            onEdit={() => noopAction()}
            onDelete={() => noopAction()}
            onAdd={() => noopAction()}
            onTableChange={handleTableChange}
            showActions={false}
            showReset={false}
            showSpecificationsColumn={true}
            hiddenColumns={["annual_demand", "unit_cost"]}
            columnOrder={[
              "image",
              "product_number",
              "product_name",
              "product_type",
              "specifications",
              "status",
            ]}
            density="compact"
          />
        </>
      )}

      <ProductModals
        isProductModalVisible={isProductModalVisible}
        selectedProduct={selectedProduct}
        onProductModalClose={handleCloseProductModal}
      />
    </>
  );
});

ModelManagement.displayName = "ModelManagement";
