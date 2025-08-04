import { useEffect, useState, memo, useCallback } from "react";
import { Alert } from "antd";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { useSteelsStore } from "../../stores/slice/useSteelsStore";
import { useQuotationsStore } from "../../stores/slice/useQuotationsStore";
import { Mold } from "../../api/slice/mold/types";
import { MoldForm, MoldTable, MoldModals } from "./components";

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

  // Modal状态
  const [isProductsModalVisible, setIsProductsModalVisible] = useState(false);
  const [selectedMold, setSelectedMold] = useState<Mold | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [isMoldInfoModalVisible, setIsMoldInfoModalVisible] = useState(false);
  const [currentMold, setCurrentMold] = useState<Mold | null>(null);

  useEffect(() => {
    fetchMolds(queryParams);
    fetchCustomers({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchPlastics({ page: 1, size: 999 });
    fetchSteels({ skip: 0, limit: 999 });
    fetchQuotations({ page: 1, size: 999 });
  }, [
    fetchMolds,
    fetchCustomers,
    fetchProducts,
    fetchPlastics,
    fetchSteels,
    fetchQuotations,
    queryParams,
  ]);

  // 表格相关处理
  const handleTableChange = (pagination: any) => {
    fetchMolds({
      ...queryParams,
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
    fetchMolds({
      ...queryParams,
      q: searchText || undefined,
    });
  }, [searchText, queryParams, fetchMolds]);

  const handleSearchChange = (value: string) => {
    setSearchText(value);
  };

  const handleReset = () => {
    setSearchText("");
    fetchMolds(queryParams);
  };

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
        onSearchChange={handleSearchChange}
        onSearch={handleSearch}
        onReset={handleReset}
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
