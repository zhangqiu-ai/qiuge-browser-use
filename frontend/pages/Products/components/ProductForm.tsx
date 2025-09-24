import { memo, useState, useEffect } from "react";
import { Drawer, Form, Button, Space, Modal, message } from "antd";
import type { Product } from "../../../api/slice/product/types";
import { ProductFormTabs } from "./";

const { confirm } = Modal;

interface ProductFormProps {
  visible: boolean;
  editingProduct: Product | null;
  customers: any[];
  molds: any[];
  plastics: any[];
  quotations: any[];
  productStatuses: Record<string, string>;
  onClose: () => void;
  onSubmit: (values: any) => Promise<void>;
  onDelete?: (id: string) => void;
}

export const ProductForm = memo(
  ({
    visible,
    editingProduct,
    customers,
    molds,
    plastics,
    quotations,
    productStatuses,
    onClose,
    onSubmit,
    onDelete,
  }: ProductFormProps) => {
    const [form] = Form.useForm();
    const [imageUrl, setImageUrl] = useState<string | null>(null);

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
          form.setFieldsValue(editingProduct);
          // 设置图片预览
          if (editingProduct.image_data) {
            setImageUrl(`data:image/jpeg;base64,${editingProduct.image_data}`);
          } else {
            setImageUrl(null);
          }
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
          form.resetFields();
          setImageUrl(null);
          setSpecifications({});
          setTechnicalParameters({});
          setPackagingInfo({});
          setDesignFiles([]);
          setAttributes({});
        }
      }
    }, [visible, editingProduct, form]);

    const handleClose = () => {
      form.resetFields();
      setImageUrl(null);
      setSpecifications({});
      setTechnicalParameters({});
      setPackagingInfo({});
      setDesignFiles([]);
      setAttributes({});
      onClose();
    };

    const onFinish = async (values: any) => {
      try {
        // 处理图片数据
        let imageData = null;
        if (imageUrl && imageUrl.startsWith("data:")) {
          // 从 base64 数据 URL 中提取 base64 字符串
          imageData = imageUrl.split(",")[1];
        }

        const submitData = {
          ...values,
          image_data: imageData,
          specifications,
          technical_parameters: technicalParameters,
          packaging_info: packagingInfo,
          design_files: designFiles,
          attributes,
        };

        await onSubmit(submitData);
        handleClose();
        message.success(editingProduct ? "产品更新成功" : "产品创建成功");
      } catch (e) {
        message.error("操作失败，请重试");
      }
    };

    // 处理图片上传
    const handleImageUpload = (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setImageUrl(result);
        form.setFieldsValue({ image_data: result.split(",")[1] });
      };
      reader.readAsDataURL(file);
      return false; // 阻止默认上传行为
    };

    // 删除图片
    const handleRemoveImage = () => {
      setImageUrl(null);
      form.setFieldsValue({ image_data: null });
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

    return (
      <Drawer
        title={editingProduct ? "编辑产品" : "添加产品"}
        width={800}
        onClose={handleClose}
        open={visible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={handleClose}>取消</Button>
            {editingProduct && onDelete && (
              <Button danger onClick={handleDelete}>
                删除
              </Button>
            )}
            <Button onClick={() => form.submit()} type="primary">
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <ProductFormTabs
            customers={customers}
            molds={molds}
            plastics={plastics}
            quotations={quotations}
            productStatuses={productStatuses}
            imageUrl={imageUrl}
            onImageUpload={handleImageUpload}
            onRemoveImage={handleRemoveImage}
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
          />
        </Form>
      </Drawer>
    );
  },
);

ProductForm.displayName = "ProductForm";
