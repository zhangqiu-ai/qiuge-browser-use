import { memo } from "react";
import { Modal, Button, Divider, Card, Row, Col } from "@/components/ui/antCompat";
import { ProductInfoDisplay, MoldInfoDisplay } from "../../../components";
import type { Mold } from "../../../api/slice/mold/types";

// 产品状态中文映射
const PRODUCT_STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_development: "开发中",
  trial_production: "试产中",
  mass_production: "量产中",
  discontinued: "已停产",
};

interface MoldModalsProps {
  // 产品关联Modal
  isProductsModalVisible: boolean;
  selectedMold: Mold | null;
  selectedProduct: any;
  products: any[];
  onProductsModalClose: () => void;
  onProductBack: () => void;
  onProductSelect: (product: any) => void;

  // 模具详情Modal
  isMoldInfoModalVisible: boolean;
  currentMold: Mold | null;
  onMoldInfoModalClose: () => void;
}

export const MoldModals = memo(
  ({
    isProductsModalVisible,
    selectedMold,
    selectedProduct,
    products,
    onProductsModalClose,
    onProductBack,
    onProductSelect,
    isMoldInfoModalVisible,
    currentMold,
    onMoldInfoModalClose,
  }: MoldModalsProps) => {
    return (
      <>
        {/* 显示模具关联产品的 Modal */}
        <Modal
          title={`${selectedMold?.mold_name} - 产品`}
          open={isProductsModalVisible}
          onCancel={onProductsModalClose}
          footer={[
            <Button key="close" onClick={onProductsModalClose}>
              关闭
            </Button>,
          ]}
          width={800}
        >
          {selectedMold && (
            <div>
              <p>
                <strong>模具信息：</strong>
              </p>
              <p>名称：{selectedMold.mold_name}</p>
              <p>编号：{selectedMold.mold_number}</p>
              <Divider />
              <p>
                <strong>关联产品：</strong>
              </p>
              {(() => {
                const relatedProducts = products.filter(
                  (p) => p.mold_id === selectedMold.id,
                );
                if (relatedProducts.length === 0) {
                  return <p style={{ color: "#999" }}>暂无关联产品</p>;
                }

                // 如果点击了特定产品，显示该产品的详细信息
                if (selectedProduct) {
                  return (
                    <ProductInfoDisplay
                      product={selectedProduct}
                      showBackButton={true}
                      onBack={onProductBack}
                    />
                  );
                }

                // 显示产品列表
                return (
                  <div>
                    {relatedProducts.map((product) => (
                      <Card
                        key={product.id}
                        size="small"
                        style={{ marginBottom: 8 }}
                        hoverable
                      >
                        <Row gutter={16} align="middle">
                          <Col span={16}>
                            <p>
                              <strong>产品名称：</strong>
                              {product.product_name}
                            </p>
                            <p>
                              <strong>产品编号：</strong>
                              {product.product_number}
                            </p>
                            <p>
                              <strong>产品类型：</strong>
                              {product.product_type}
                            </p>
                            <p>
                              <strong>状态：</strong>
                              {PRODUCT_STATUS_LABELS[product.status] ||
                                product.status}
                            </p>
                          </Col>
                          <Col span={8} style={{ textAlign: "right" }}>
                            <Button
                              type="primary"
                              size="small"
                              onClick={() => onProductSelect(product)}
                            >
                              查看详情
                            </Button>
                          </Col>
                        </Row>
                      </Card>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </Modal>

        {/* 显示模具详情 Modal */}
        <Modal
          title={currentMold?.mold_name || "模具详情"}
          open={isMoldInfoModalVisible}
          onCancel={onMoldInfoModalClose}
          footer={[
            <Button key="close" onClick={onMoldInfoModalClose}>
              关闭
            </Button>,
          ]}
          width={800}
        >
          {currentMold && <MoldInfoDisplay mold={currentMold} />}
        </Modal>
      </>
    );
  },
);

MoldModals.displayName = "MoldModals";
