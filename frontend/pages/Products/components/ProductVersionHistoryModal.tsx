import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Modal,
  Table,
  Button,
  Space,
  message,
  Input,
  Upload,
  Image,
  Row,
  Col,
  Card,
} from "antd";
import {
  HistoryOutlined,
  RollbackOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import type { UploadFile } from "antd";
import { productService } from "../../../api/slice/product";
import type { Product } from "../../../api/slice/product/types";
import { useAuthStore } from "../../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../../common/utils";
import { getEnvironment } from "../../../common/utils/slice/getEnvironment";

interface ProductVersionHistoryModalProps {
  visible: boolean;
  product: Product | null;
  onClose: () => void;
  onVersionRestored: () => void;
}

export const ProductVersionHistoryModal: React.FC<
  ProductVersionHistoryModalProps
> = ({ visible, product, onClose, onVersionRestored }) => {
  const [versions, setVersions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [description, setDescription] = useState("");
  const [customVersion, setCustomVersion] = useState("");
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const tokenFromStore = useAuthStore((state) => state.token);
  const token =
    tokenFromStore ||
    (() => {
      try {
        const raw = localStorage.getItem("auth-storage");
        if (!raw) return "";
        const parsed = JSON.parse(raw);
        return parsed?.state?.token || "";
      } catch {
        return "";
      }
    })();

  const apiBaseUrl = useMemo(() => {
    const axiosBase = myAxios.defaults.baseURL;
    const envBase = getEnvironment.getUrl();
    const base = axiosBase || envBase || "";
    return base.replace(/\/$/, "");
  }, []);

  const buildVersionImageUrl = useCallback(
    (imagePath: string) => {
      return buildImageSrc({
        img: { path: imagePath },
        apiBaseUrl,
        token: token || undefined,
        path: imagePath,
      });
    },
    [apiBaseUrl, token],
  );

  const loadVersions = useCallback(async () => {
    if (!product?.id) return;
    setLoading(true);
    try {
      const data = await productService.getVersionHistory(product.id);
      setVersions(data);
    } catch (error) {
      message.error("加载版本历史失败");
    } finally {
      setLoading(false);
    }
  }, [product?.id]);

  useEffect(() => {
    if (visible && product) {
      loadVersions();
    }
  }, [visible, product, loadVersions]);

  const handleCreateVersion = async () => {
    if (!product?.id) return;
    setCreateLoading(true);
    try {
      // 将图片转换为base64
      const images = await Promise.all(
        fileList.map(async (file) => {
          if (file.originFileObj) {
            return new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = (e) => resolve(e.target?.result as string);
              reader.readAsDataURL(file.originFileObj as Blob);
            });
          }
          return null;
        }),
      );

      await productService.createVersion(product.id, {
        change_description: description || "手动创建版本",
        change_type: "manual",
        custom_version: customVersion || undefined,
        images: images.filter((img) => img !== null) as any,
      } as any);
      message.success("版本创建成功");
      setDescription("");
      setCustomVersion("");
      setFileList([]);
      loadVersions();
    } catch (error) {
      message.error("创建版本失败");
    } finally {
      setCreateLoading(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    if (!product?.id) return;
    Modal.confirm({
      title: "确认恢复",
      content: "确定要恢复到此版本吗？当前数据将被覆盖。",
      onOk: async () => {
        try {
          await productService.restoreVersion(product.id, versionId);
          message.success("版本恢复成功");
          onVersionRestored();
          onClose();
        } catch (error) {
          message.error("恢复版本失败");
        }
      },
    });
  };

  const columns = [
    {
      title: "版本号",
      dataIndex: "version",
      key: "version",
      width: 90,
    },
    {
      title: "修订号",
      dataIndex: "revision",
      key: "revision",
      width: 70,
    },
    {
      title: "变更说明",
      dataIndex: "change_description",
      key: "change_description",
      ellipsis: true,
    },
    {
      title: "附件",
      dataIndex: "images",
      key: "images",
      width: 200,
      render: (images: any[]) => {
        if (!images || images.length === 0)
          return <span style={{ color: "#999" }}>无附件</span>;

        const displayImages = images.slice(0, 3);
        const remainingCount = images.length - 3;

        return (
          <Image.PreviewGroup>
            <Space size={4}>
              {displayImages.map((img: any, index: number) => {
                const imageUrl = buildVersionImageUrl(img.path);
                return (
                  <Image
                    key={index}
                    src={imageUrl}
                    alt={`附件${index + 1}`}
                    width={40}
                    height={40}
                    style={{
                      objectFit: "cover",
                      borderRadius: 4,
                      cursor: "pointer",
                    }}
                    preview={{
                      src: imageUrl,
                    }}
                  />
                );
              })}
              {remainingCount > 0 && (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#f0f0f0",
                    borderRadius: 4,
                    fontSize: 12,
                    color: "#666",
                  }}
                >
                  +{remainingCount}
                </div>
              )}
            </Space>
          </Image.PreviewGroup>
        );
      },
    },
    {
      title: "创建时间",
      dataIndex: "created_at",
      key: "created_at",
      width: 160,
      render: (text: string) => new Date(text).toLocaleString("zh-CN"),
    },
    {
      title: "操作",
      key: "actions",
      width: 80,
      render: (_: any, record: any) => (
        <Button
          type="link"
          size="small"
          icon={<RollbackOutlined />}
          onClick={() => handleRestore(record.id)}
        >
          恢复
        </Button>
      ),
    },
  ];

  return (
    <Modal
      title={
        <Space>
          <HistoryOutlined />
          版本历史 - {product?.product_number}
        </Space>
      }
      open={visible}
      onCancel={onClose}
      width={1000}
      footer={null}
      destroyOnHidden
    >
      <Card
        size="small"
        style={{ marginBottom: 16 }}
        styles={{ body: { padding: 16 } }}
      >
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12}>
            <Input
              placeholder="自定义版本号（留空自动递增，如：2.0）"
              value={customVersion}
              onChange={(e) => setCustomVersion(e.target.value)}
              prefix={<HistoryOutlined style={{ color: "#1890ff" }} />}
            />
          </Col>
          <Col xs={24} sm={12}>
            <Input
              placeholder="输入版本说明（可选）"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              prefix={<span style={{ color: "#1890ff" }}>📝</span>}
            />
          </Col>
          <Col span={24}>
            <Upload
              listType="picture-card"
              fileList={fileList}
              onChange={({ fileList: newFileList }) => setFileList(newFileList)}
              beforeUpload={() => false}
              multiple
            >
              {fileList.length >= 8 ? null : (
                <div>
                  <PlusOutlined />
                  <div style={{ marginTop: 8 }}>上传图片</div>
                </div>
              )}
            </Upload>
          </Col>
          <Col span={24}>
            <Button
              type="primary"
              loading={createLoading}
              onClick={handleCreateVersion}
              block
              size="large"
            >
              创建新版本
            </Button>
          </Col>
        </Row>
      </Card>

      <Table
        columns={columns}
        dataSource={versions}
        loading={loading}
        rowKey="id"
        pagination={false}
        scroll={{ y: 400 }}
      />
    </Modal>
  );
};
