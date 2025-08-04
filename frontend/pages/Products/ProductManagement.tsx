import { useEffect, useState, memo, useCallback } from "react";
import { Alert, message } from "antd";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { Product } from "../../api/slice/product/types";
import { ProductTable, ProductForm, ProductModals } from "./components";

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

  // Modal状态
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    fetchProducts(queryParams);
    fetchProductStatuses();
    fetchCustomers({ page: 1, size: 999 });
    fetchMolds({ page: 1, size: 999 });
    fetchPlastics({ page: 1, size: 999 });
    fetchQuotations({ page: 1, size: 999 });
  }, [
    fetchProducts,
    queryParams,
    fetchProductStatuses,
    fetchCustomers,
    fetchMolds,
    fetchPlastics,
    fetchQuotations,
  ]);

  // 表格相关处理
  const handleTableChange = (pagination: any) => {
    fetchProducts({
      ...queryParams,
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
    fetchProducts({
      ...queryParams,
      product_number: searchText || undefined,
      product_name: searchText || undefined,
    });
  }, [searchText, queryParams, fetchProducts]);

  const handleSearchChange = (value: string) => {
    setSearchText(value);
  };

  const handleReset = () => {
    setSearchText("");
    fetchProducts(queryParams);
  };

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
        onSearchChange={handleSearchChange}
        onSearch={handleSearch}
        onReset={handleReset}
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
