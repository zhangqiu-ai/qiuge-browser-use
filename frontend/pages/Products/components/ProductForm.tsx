import { memo, useState, useEffect } from "react";
import { Drawer, Form, Button, Space, Modal, message } from "@/components/ui/antCompat";
import type { Product, ProductImage } from "../../../api/slice/product/types";
import { ProductFormTabs } from "./";
import { ProductVersionPanel } from "./ProductVersionHistoryModal";
import {
  normalizeProductStatusOptions,
  resolveProductStatusCode,
} from "../../../common/constants/productStatus";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../../components/slice/modalViewport";

const { confirm } = Modal;

interface ProductFormProps {
  visible: boolean;
  editingProduct: Product | null;
  form?: any;
  variant?: "drawer" | "embedded";
  customers: any[];
  molds: any[];
  plastics: any[];
  quotations: any[];
  productStatuses: Record<string, string>;
  onClose: () => void;
  onSubmit: (values: any) => Promise<void>;
  onDelete?: (id: string) => void;
  onSubmitSuccess?: () => void;
  onVersionChanged?: () => void;
}

export const ProductForm = memo(
  ({
    visible,
    editingProduct,
    form: providedForm,
    variant = "drawer",
    customers,
    molds,
    plastics,
    quotations,
    productStatuses,
    onClose,
    onSubmit,
    onDelete,
    onSubmitSuccess,
    onVersionChanged,
  }: ProductFormProps) => {
    const [innerForm] = Form.useForm();
    const form = providedForm || innerForm;
    const isEmbedded = variant === "embedded";

    // JSON 字段的状态
    const [specifications, setSpecifications] = useState<Record<string, any>>(
      {},
    );
    const [technicalParameters, setTechnicalParameters] = useState<
      Record<string, any>
    >({});
    const [packagingInfo, setPackagingInfo] = useState<Record<string, any>>({});
    const [designFiles, setDesignFiles] = useState<
      Array<{
        name: string;
        type: string;
        url: string;
        description?: string;
        version?: string;
        size?: string;
      }>
    >([]);
    const [attributes, setAttributes] = useState<Record<string, any>>({});

    useEffect(() => {
      if (visible) {
        if (editingProduct) {
          // 处理图片数据：优先使用 images 数组，如果只有 image_data 则转换为数组格式
          let imagesData: ProductImage[] = [];
          if (editingProduct.images && editingProduct.images.length > 0) {
            imagesData = editingProduct.images;
          } else if (editingProduct.image_data) {
            // 向后兼容：将单张图片转换为数组格式
            imagesData = [
              {
                name: `product_image_${editingProduct.id}.jpg`,
                base64: `data:image/jpeg;base64,${editingProduct.image_data}`,
                type: "image/jpeg",
                size: 0,
              },
            ];
          }

          form.setFieldsValue({
            ...editingProduct,
            status: resolveProductStatusCode(
              editingProduct.status,
              productStatuses,
            ),
            images: imagesData,
          });
          // 设置 JSON 字段
          setSpecifications(editingProduct.specifications || {});
          setTechnicalParameters(editingProduct.technical_parameters || {});
          setPackagingInfo(editingProduct.packaging_info || {});
          setDesignFiles(
            editingProduct.design_files?.map((file) => ({
              name: file.name || "",
              type: file.type || "",
              url: file.url || "",
              description: file.description || "",
              version: file.version || "",
              size: file.size || "",
            })) || [],
          );
          setAttributes(editingProduct.attributes || {});
        } else {
          const statusOptions = normalizeProductStatusOptions(productStatuses);
          const defaultStatus =
            statusOptions.find((option) => option.code === "planning")?.code ||
            statusOptions[0]?.code;
          form.resetFields();
          form.setFieldsValue({
            images: [],
            status: defaultStatus,
            is_active: true,
          });
          setSpecifications({});
          setTechnicalParameters({});
          setPackagingInfo({});
          setDesignFiles([]);
          setAttributes({});
        }
      }
    }, [visible, editingProduct, form, productStatuses]);

    const handleClose = () => {
      form.resetFields();
      setSpecifications({});
      setTechnicalParameters({});
      setPackagingInfo({});
      setDesignFiles([]);
      setAttributes({});
      onClose();
    };

    const onFinish = async (values: any) => {
      try {
        const moldId = form.getFieldValue("mold_id");
        const normalizedMoldId = moldId === undefined ? null : moldId;
        const submitData = {
          ...values,
          status: resolveProductStatusCode(values.status, productStatuses),
          mold_id: normalizedMoldId,
          images: values.images || [], // 使用新的 images 数组
          specifications,
          technical_parameters: technicalParameters,
          packaging_info: packagingInfo,
          design_files: designFiles,
          attributes,
        };

        await onSubmit(submitData);
        if (isEmbedded) {
          onSubmitSuccess?.();
        } else {
          handleClose();
          message.success(editingProduct ? "产品更新成功" : "产品创建成功");
        }
      } catch (e) {
        message.error("操作失败，请重试");
      }
    };

    // 删除产品
    const handleDelete = () => {
      if (editingProduct && onDelete) {
        confirm({
          title: "确定要删除此产品吗？",
          content: "此操作无法撤销。",
          onOk: async () => {
            onDelete(editingProduct.id);
            handleClose();
          },
        });
      }
    };

    const formContent = (
      <Form layout="vertical" form={form} onFinish={onFinish}>
        <ProductFormTabs
          customers={customers}
          molds={molds}
          plastics={plastics}
          quotations={quotations}
          productStatuses={productStatuses}
          specifications={specifications}
          onSpecificationsChange={setSpecifications}
          technicalParameters={technicalParameters}
          onTechnicalParametersChange={setTechnicalParameters}
          packagingInfo={packagingInfo}
          onPackagingInfoChange={setPackagingInfo}
          designFiles={designFiles}
          onDesignFilesChange={setDesignFiles}
          attributes={attributes}
          onAttributesChange={setAttributes}
          versionPanel={
            editingProduct ? (
              <ProductVersionPanel
                product={editingProduct}
                onVersionRestored={() => void onVersionChanged?.()}
              />
            ) : null
          }
        />
      </Form>
    );

    if (isEmbedded) {
      return formContent;
    }

    return (
      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingProduct ? "编辑产品" : "添加产品"}
          </div>
        }
        width={800}
        onClose={handleClose}
        open={visible}
        styles={constrainedFormDrawerStyles}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={handleClose} style={overlayActionButtonStyle}>
              取消
            </Button>
            {editingProduct && onDelete && (
              <Button
                danger
                onClick={handleDelete}
                style={overlayActionButtonStyle}
              >
                删除
              </Button>
            )}
            <Button
              onClick={() => form.submit()}
              type="primary"
              style={overlayActionButtonStyle}
            >
              提交
            </Button>
          </Space>
        }
      >
        {formContent}
      </Drawer>
    );
  },
);

ProductForm.displayName = "ProductForm";
