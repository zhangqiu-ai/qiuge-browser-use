import { memo } from "react";
import { Modal, Button } from "@/components/ui/antCompat";
import { ProductInfoDisplay } from "../../../components";
import type { Product } from "../../../api/slice/product/types";

interface ProductModalsProps {
  // 产品详情Modal
  isProductModalVisible: boolean;
  selectedProduct: Product | null;
  onProductModalClose: () => void;
}

export const ProductModals = memo(
  ({
    isProductModalVisible,
    selectedProduct,
    onProductModalClose,
  }: ProductModalsProps) => {
    return (
      <>
        {/* 产品详情 Modal */}
        <Modal
          title="产品详情"
          open={isProductModalVisible}
          onCancel={onProductModalClose}
          footer={[
            <Button key="close" onClick={onProductModalClose}>
              关闭
            </Button>,
          ]}
          width={800}
        >
          {selectedProduct && (
            <ProductInfoDisplay
              product={selectedProduct}
              showBackButton={false}
            />
          )}
        </Modal>
      </>
    );
  },
);

ProductModals.displayName = "ProductModals";
