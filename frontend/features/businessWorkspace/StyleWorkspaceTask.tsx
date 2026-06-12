import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Col,
  Empty,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Upload,
  message,
} from "@/components/ui/antCompat";
import type { UploadFile, UploadProps } from "@/components/ui/antCompat";
import { PlusOutlined } from "@/components/ui/antIconsCompat";
import { productStyleService } from "../../api/slice/product-style";
import type { ProductStyle } from "../../api/slice/product-style/types";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useProductStyleStore } from "../../stores/slice/useProductStyleStore";
import { BusinessWorkspacePanel } from "./BusinessWorkspacePanel";
import type { BusinessWorkspaceTab } from "./types";
import {
  confirmDiscardBusinessWorkspaceChanges,
  useBusinessWorkspaceStore,
} from "./useBusinessWorkspaceStore";
import { useFormDirty } from "./useFormDirty";

const { Option } = Select;

interface StyleWorkspaceTaskProps {
  tab: BusinessWorkspaceTab;
  active: boolean;
}

const getStyleTitle = (style: ProductStyle | null, mode: string) => {
  if (mode === "create") return "新建款式";
  if (mode === "edit") return "编辑款式";
  return style?.style_name ? "款式详情" : "款式";
};

export function StyleWorkspaceTask({ tab }: StyleWorkspaceTaskProps) {
  const [form] = Form.useForm();
  const [style, setStyle] = useState<ProductStyle | null>(null);
  const [loading, setLoading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [coverImageIndex, setCoverImageIndex] = useState<number | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const products = useProductsStore((state) => state.products);
  const fetchProducts = useProductsStore((state) => state.fetchProducts);
  const fetchStyles = useProductStyleStore((state) => state.fetchStyles);
  const styleQueryParams = useProductStyleStore((state) => state.queryParams);
  const closeTab = useBusinessWorkspaceStore((state) => state.closeTab);
  const setDirty = useBusinessWorkspaceStore((state) => state.setDirty);
  const updateTab = useBusinessWorkspaceStore((state) => state.updateTab);
  const completeTask = useBusinessWorkspaceStore((state) => state.completeTask);
  const openTask = useBusinessWorkspaceStore((state) => state.openTask);
  const lastCompletion = useBusinessWorkspaceStore((state) => state.lastCompletion);

  const isEditing = tab.mode === "create" || tab.mode === "edit";
  useFormDirty(tab.id, form, isEditing);

  const loadStyle = useCallback(async () => {
    if (!tab.entityId) {
      setStyle(null);
      form.resetFields();
      setFileList([]);
      setCoverImageIndex(null);
      setSelectedProductIds([]);
      return;
    }
    setLoading(true);
    try {
      const freshStyle = (await productStyleService.getStyleById(
        tab.entityId,
      )) as ProductStyle;
      setStyle(freshStyle);
      form.setFieldsValue({
        style_name: freshStyle.style_name,
        style_code: freshStyle.style_code,
        description: freshStyle.description,
        year: freshStyle.year,
        category: freshStyle.category,
      });
      const imageFiles = (freshStyle.images || []).map(
        (url: string, index: number) => ({
        uid: `${index}`,
        name: `image-${index + 1}.jpg`,
        status: "done" as const,
        url,
        }),
      );
      setFileList(imageFiles);
      const coverIndex = (freshStyle.images || []).findIndex(
        (image: string) => image === freshStyle.cover_image,
      );
      setCoverImageIndex(coverIndex >= 0 ? coverIndex : null);
      setSelectedProductIds(
        (freshStyle.items || []).map((item) => item.product_id),
      );
      updateTab(tab.id, {
        title: freshStyle.style_name,
        subtitle: freshStyle.style_code,
      });
      setDirty(tab.id, false);
    } finally {
      setLoading(false);
    }
  }, [form, setDirty, tab.entityId, tab.id, updateTab]);

  useEffect(() => {
    void fetchProducts({ page: 1, size: 999 });
  }, [fetchProducts]);

  useEffect(() => {
    void loadStyle();
  }, [loadStyle]);

  useEffect(() => {
    if (
      !lastCompletion ||
      lastCompletion.sourceTabId !== tab.id ||
      lastCompletion.relationIntent !== "addCreatedProductToStyle" ||
      lastCompletion.entity !== "product"
    ) {
      return;
    }
    setSelectedProductIds((current) =>
      current.includes(lastCompletion.entityId)
        ? current
        : [...current, lastCompletion.entityId],
    );
    setDirty(tab.id, true);
  }, [lastCompletion, setDirty, tab.id]);

  const images = useMemo(
    () =>
      fileList
        .map((file) => file.url || file.thumbUrl || "")
        .filter((value): value is string => Boolean(value)),
    [fileList],
  );

  const handleBeforeUpload: UploadProps["beforeUpload"] = (file) => {
    if (!file.type.startsWith("image/")) {
      message.error("只能上传图片文件");
      return Upload.LIST_IGNORE;
    }
    if (file.size / 1024 / 1024 >= 5) {
      message.error("图片大小不能超过 5MB");
      return Upload.LIST_IGNORE;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setFileList((current) => [
        ...current,
        {
          uid: file.uid,
          name: file.name,
          status: "done",
          url: result,
          thumbUrl: result,
        },
      ]);
      setDirty(tab.id, true);
    };
    reader.readAsDataURL(file);
    return false;
  };

  const handleRemoveImage = (file: UploadFile) => {
    const index = fileList.findIndex((item) => item.uid === file.uid);
    setFileList((current) => current.filter((item) => item.uid !== file.uid));
    setCoverImageIndex((current) => {
      if (current === index) return null;
      if (current !== null && index < current) return current - 1;
      return current;
    });
    setDirty(tab.id, true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const coverImage =
      coverImageIndex !== null && images[coverImageIndex]
        ? images[coverImageIndex]
        : images[0] || undefined;
    const payload = {
      ...values,
      images,
      cover_image: coverImage,
    };

    let savedStyle: ProductStyle | null = null;
    const modeBeforeSave = tab.mode;
    if (tab.entityId) {
      savedStyle = await productStyleService.updateStyle({
        ...payload,
        id: tab.entityId,
      });
      savedStyle = await productStyleService.getStyleById(tab.entityId);
    } else {
      savedStyle = await productStyleService.createStyle(payload);
      if (!savedStyle?.id) {
        const { data } = await productStyleService.getStyles({
          ...styleQueryParams,
          style_code: values.style_code,
        });
        savedStyle = data?.[0] || null;
      }
    }

    if (!savedStyle?.id) {
      throw new Error("款式保存成功，但无法读取保存后的记录");
    }

    const existingProductIds = new Set(
      (savedStyle.items || []).map((item) => item.product_id),
    );
    const selectedSet = new Set(selectedProductIds);
    const additions = selectedProductIds.filter((id) => !existingProductIds.has(id));
    const removals = [...existingProductIds].filter((id) => !selectedSet.has(id));
    if (additions.length) {
      await productStyleService.addProducts(savedStyle.id, {
        products: additions.map((productId, index) => ({
          product_id: productId,
          sort_order: existingProductIds.size + index,
          quantity: 1,
        })),
      });
    }
    await Promise.all(
      removals.map((productId) =>
        productStyleService.removeProduct(savedStyle!.id, productId),
      ),
    );

    const freshStyle = await productStyleService.getStyleById(savedStyle.id);
    setStyle(freshStyle);
    await fetchStyles(styleQueryParams);
    completeTask(tab.id, {
      entity: "style",
      modeBeforeSave,
      entityId: freshStyle.id,
      record: freshStyle,
      sourceTabId: tab.sourceTabId,
      relationIntent: tab.relationIntent,
    });
  };

  const handleClose = () => {
    if (tab.dirty && !confirmDiscardBusinessWorkspaceChanges()) return;
    closeTab(tab.id, { force: true });
  };

  const handleDelete = () => {
    if (!tab.entityId) return;
    Modal.confirm({
      title: "确定要删除此款式吗？",
      content: "此操作将同时删除该款式下的所有产品关联关系。",
      onOk: async () => {
        await productStyleService.deleteStyle(tab.entityId!);
        await fetchStyles(styleQueryParams);
        closeTab(tab.id, { force: true });
      },
    });
  };

  const openCreateProduct = () => {
    const openedId = openTask({
      entity: "product",
      mode: "create",
      sourceTabId: tab.id,
      relationIntent: "addCreatedProductToStyle",
    });
    if (!openedId) message.warning("最多只能同时打开 6 个工作区标签");
  };

  return (
    <BusinessWorkspacePanel
      title={getStyleTitle(style, tab.mode)}
      subtitle={style?.style_code || tab.subtitle}
      mode={tab.mode}
      dirty={tab.dirty}
      canDelete={Boolean(tab.entityId)}
      onClose={handleClose}
      onRequestEdit={() => updateTab(tab.id, { mode: "edit" })}
      onCancelEdit={() =>
        tab.entityId ? updateTab(tab.id, { mode: "view" }) : handleClose()
      }
      onSubmit={() => void handleSubmit()}
      onDelete={handleDelete}
    >
      <Spin spinning={loading}>
        {tab.mode === "view" ? (
          style ? (
            <div className="business-workspace-detail">
              {style.cover_image ? (
                <Image src={style.cover_image} alt={style.style_name} preview={false} />
              ) : null}
              <div className="business-workspace-detail__grid">
                <span>名称</span>
                <strong>{style.style_name}</strong>
                <span>编号</span>
                <strong>{style.style_code}</strong>
                <span>分类</span>
                <strong>{style.category || "-"}</strong>
                <span>年份</span>
                <strong>{style.year || "-"}</strong>
                <span>描述</span>
                <strong>{style.description || "-"}</strong>
              </div>
              <div className="business-workspace-section">
                <strong>关联产品</strong>
                <Space wrap>
                  {(style.items || []).length ? (
                    style.items?.map((item) => {
                      const product = products.find(
                        (candidate) => candidate.id === item.product_id,
                      );
                      return (
                        <Tag key={item.id}>
                          {product?.product_name || item.product_id}
                        </Tag>
                      );
                    })
                  ) : (
                    <Empty description="暂无关联产品" />
                  )}
                </Space>
              </div>
            </div>
          ) : (
            <Empty description="未找到款式" />
          )
        ) : (
          <Form layout="vertical" form={form}>
            <Form.Item
              name="style_name"
              label="名称"
              rules={[{ required: true, message: "请输入名称" }]}
            >
              <Input placeholder="如：第三代铝底壳" />
            </Form.Item>
            <Form.Item
              name="style_code"
              label="编号"
              rules={[{ required: true, message: "请输入编号" }]}
            >
              <Input placeholder="如：SS2024-001" />
            </Form.Item>
            <Form.Item name="description" label="描述">
              <Input.TextArea rows={3} placeholder="输入描述..." />
            </Form.Item>
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item name="year" label="年份">
                  <InputNumber
                    placeholder="2024"
                    style={{ width: "100%" }}
                    min={2000}
                    max={2100}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="category" label="分类">
                  <Input placeholder="如：铝底壳、塑胶底壳、软底壳" />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item label="关联产品">
              <Space direction="vertical" style={{ width: "100%" }}>
                <Select
                  mode="multiple"
                  value={selectedProductIds}
                  onChange={(value) => {
                    setSelectedProductIds(value);
                    setDirty(tab.id, true);
                  }}
                  placeholder="选择款式包含的产品"
                >
                  {products.map((product) => (
                    <Option key={product.id} value={product.id}>
                      {product.product_name} ({product.product_number})
                    </Option>
                  ))}
                </Select>
                <Button icon={<PlusOutlined />} onClick={openCreateProduct}>
                  新建产品并回填
                </Button>
              </Space>
            </Form.Item>
            <Form.Item label="图片">
              <Upload
                listType="picture-card"
                fileList={fileList}
                beforeUpload={handleBeforeUpload}
                onRemove={handleRemoveImage}
                multiple
              >
                {fileList.length >= 8 ? null : (
                  <div>
                    <PlusOutlined />
                    <div style={{ marginTop: 8 }}>上传图片</div>
                  </div>
                )}
              </Upload>
            </Form.Item>
            {fileList.length > 0 ? (
              <Form.Item label="选择封面图片">
                <Radio.Group
                  value={coverImageIndex}
                  onChange={(event) => {
                    setCoverImageIndex(event.target.value);
                    setDirty(tab.id, true);
                  }}
                >
                  <Space wrap>
                    {fileList.map((file, index) => (
                      <Radio key={file.uid} value={index}>
                        图片 {index + 1}
                      </Radio>
                    ))}
                  </Space>
                </Radio.Group>
              </Form.Item>
            ) : null}
          </Form>
        )}
      </Spin>
    </BusinessWorkspacePanel>
  );
}
