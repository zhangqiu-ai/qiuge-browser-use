import React, { useState, useEffect } from "react";
import { Modal, Table, Button, Space, message, Input, Upload } from "antd";
import {
  HistoryOutlined,
  RollbackOutlined,
  PlusOutlined,
  PictureOutlined,
} from "@ant-design/icons";
import type { UploadFile } from "antd";
import { productService } from "../../../api/slice/product";
import type { Product } from "../../../api/slice/product/types";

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

  const loadVersions = async () => {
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
  };

  useEffect(() => {
    if (visible && product) {
      loadVersions();
    }
  }, [visible, product]);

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
      width: 100,
    },
    {
      title: "修订号",
      dataIndex: "revision",
      key: "revision",
      width: 80,
    },
    {
      title: "变更说明",
      dataIndex: "change_description",
      key: "change_description",
    },
    {
      title: "附件",
      dataIndex: "images",
      key: "images",
      width: 100,
      render: (images: any[]) => {
        if (!images || images.length === 0) return "-";
        return (
          <Space>
            <PictureOutlined />
            {images.length}
          </Space>
        );
      },
    },
    {
      title: "创建时间",
      dataIndex: "created_at",
      key: "created_at",
      width: 180,
      render: (text: string) => new Date(text).toLocaleString("zh-CN"),
    },
    {
      title: "操作",
      key: "actions",
      width: 100,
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
      width={900}
      footer={null}
    >
      <Space direction="vertical" style={{ width: "100%", marginBottom: 16 }}>
        <Input
          placeholder="自定义版本号（留空自动递增，如：2.0）"
          value={customVersion}
          onChange={(e) => setCustomVersion(e.target.value)}
          style={{ width: "100%" }}
        />
        <Input
          placeholder="输入版本说明（可选）"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ width: "100%" }}
        />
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
        <Button
          type="primary"
          loading={createLoading}
          onClick={handleCreateVersion}
          block
        >
          创建新版本
        </Button>
      </Space>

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
