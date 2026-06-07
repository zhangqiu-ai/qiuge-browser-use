import React, { useState } from "react";
import {
  Card,
  Row,
  Col,
  Input,
  Button,
  Space,
  Typography,
  Divider,
  Select,
  message,
} from "@/components/ui/antCompat";
import {
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  FileTextOutlined,
} from "@/components/ui/antIconsCompat";

const { Text } = Typography;
const { Option } = Select;

interface DesignFile {
  name: string;
  type: string;
  url: string;
  description?: string;
  version?: string;
  size?: string;
}

interface DesignFilesEditorProps {
  value: DesignFile[];
  onChange: (value: DesignFile[]) => void;
}

export const DesignFilesEditor: React.FC<DesignFilesEditorProps> = ({
  value,
  onChange,
}) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [newFile, setNewFile] = useState<DesignFile>({
    name: "",
    type: "",
    url: "",
    description: "",
    version: "",
    size: "",
  });

  const fileTypes = [
    { value: "2d_drawing", label: "2D图纸" },
    { value: "3d_model", label: "3D模型" },
    { value: "technical_spec", label: "技术规格书" },
    { value: "assembly_drawing", label: "装配图" },
    { value: "bom", label: "BOM清单" },
    { value: "quality_control", label: "质量控制文件" },
    { value: "other", label: "其他" },
  ];

  const handleAdd = () => {
    if (!newFile.name.trim()) {
      message.error("请输入文件名称");
      return;
    }

    if (!newFile.type) {
      message.error("请选择文件类型");
      return;
    }

    const updatedFiles = [...value, { ...newFile }];
    onChange(updatedFiles);

    // 重置表单
    setNewFile({
      name: "",
      type: "",
      url: "",
      description: "",
      version: "",
      size: "",
    });
  };

  const handleRemove = (index: number) => {
    const updatedFiles = value.filter((_, i) => i !== index);
    onChange(updatedFiles);
  };

  const handleEdit = (index: number) => {
    setEditingIndex(index);
  };

  const handleSave = (index: number) => {
    const file = value[index];
    if (!file.name.trim()) {
      message.error("文件名称不能为空");
      return;
    }

    setEditingIndex(null);
  };

  const handleCancel = () => {
    setEditingIndex(null);
  };

  const handleUpdateFile = (
    index: number,
    field: keyof DesignFile,
    newValue: string,
  ) => {
    const updatedFiles = (value as DesignFile[]).map((file, i) =>
      i === index ? { ...file, [field]: newValue } : file,
    );
    onChange(updatedFiles);
  };

  return (
    <Card size="small" title="设计文件" style={{ marginBottom: 16 }}>
      {/* 添加新文件 */}
      <div
        style={{
          marginBottom: 16,
          padding: 16,
          background: "#fafafa",
          borderRadius: 6,
        }}
      >
        <Text strong style={{ display: "block", marginBottom: 8 }}>
          添加新文件
        </Text>
        <Row gutter={8}>
          <Col span={6}>
            <Input
              placeholder="文件名称"
              value={newFile.name}
              onChange={(e) => setNewFile({ ...newFile, name: e.target.value })}
              onPressEnter={handleAdd}
            />
          </Col>
          <Col span={6}>
            <Select
              placeholder="文件类型"
              value={newFile.type}
              onChange={(val) => setNewFile({ ...newFile, type: val })}
              style={{ width: "100%" }}
            >
              {fileTypes.map((type) => (
                <Option key={type.value} value={type.value}>
                  {type.label}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            <Input
              placeholder="文件URL或路径"
              value={newFile.url}
              onChange={(e) => setNewFile({ ...newFile, url: e.target.value })}
              onPressEnter={handleAdd}
            />
          </Col>
          <Col span={4}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAdd}
              disabled={!newFile.name.trim() || !newFile.type}
            >
              添加
            </Button>
          </Col>
        </Row>
        <Row gutter={8} style={{ marginTop: 8 }}>
          <Col span={6}>
            <Input
              placeholder="版本号"
              value={newFile.version}
              onChange={(e) =>
                setNewFile({ ...newFile, version: e.target.value })
              }
            />
          </Col>
          <Col span={6}>
            <Input
              placeholder="文件大小"
              value={newFile.size}
              onChange={(e) => setNewFile({ ...newFile, size: e.target.value })}
            />
          </Col>
          <Col span={12}>
            <Input
              placeholder="文件描述"
              value={newFile.description}
              onChange={(e) =>
                setNewFile({ ...newFile, description: e.target.value })
              }
            />
          </Col>
        </Row>
      </div>

      <Divider />

      {/* 显示现有文件 */}
      <div>
        <Text strong style={{ display: "block", marginBottom: 8 }}>
          现有文件 ({value.length})
        </Text>
        {value.length === 0 ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            暂无设计文件，请添加文件
          </Text>
        ) : (
          value.map((file, index) => (
            <div
              key={index}
              style={{
                marginBottom: 12,
                padding: 12,
                border: "1px solid #f0f0f0",
                borderRadius: 6,
              }}
            >
              {editingIndex === index ? (
                // 编辑模式
                <div>
                  <Row gutter={8}>
                    <Col span={6}>
                      <Input
                        placeholder="文件名称"
                        value={file.name}
                        onChange={(e) =>
                          handleUpdateFile(index, "name", e.target.value)
                        }
                      />
                    </Col>
                    <Col span={6}>
                      <Select
                        placeholder="文件类型"
                        value={file.type}
                        onChange={(val) => handleUpdateFile(index, "type", val)}
                        style={{ width: "100%" }}
                      >
                        {fileTypes.map((type) => (
                          <Option key={type.value} value={type.value}>
                            {type.label}
                          </Option>
                        ))}
                      </Select>
                    </Col>
                    <Col span={8}>
                      <Input
                        placeholder="文件URL或路径"
                        value={file.url}
                        onChange={(e) =>
                          handleUpdateFile(index, "url", e.target.value)
                        }
                      />
                    </Col>
                    <Col span={4}>
                      <Space>
                        <Button
                          type="primary"
                          size="small"
                          onClick={() => handleSave(index)}
                        >
                          保存
                        </Button>
                        <Button size="small" onClick={handleCancel}>
                          取消
                        </Button>
                      </Space>
                    </Col>
                  </Row>
                  <Row gutter={8} style={{ marginTop: 8 }}>
                    <Col span={6}>
                      <Input
                        placeholder="版本号"
                        value={file.version}
                        onChange={(e) =>
                          handleUpdateFile(index, "version", e.target.value)
                        }
                      />
                    </Col>
                    <Col span={6}>
                      <Input
                        placeholder="文件大小"
                        value={file.size}
                        onChange={(e) =>
                          handleUpdateFile(index, "size", e.target.value)
                        }
                      />
                    </Col>
                    <Col span={12}>
                      <Input
                        placeholder="文件描述"
                        value={file.description}
                        onChange={(e) =>
                          handleUpdateFile(index, "description", e.target.value)
                        }
                      />
                    </Col>
                  </Row>
                </div>
              ) : (
                // 显示模式
                <Row gutter={8} align="middle">
                  <Col span={6}>
                    <Space>
                      <FileTextOutlined />
                      <Text strong>{file.name}</Text>
                    </Space>
                  </Col>
                  <Col span={4}>
                    <Text type="secondary">
                      {fileTypes.find((t) => t.value === file.type)?.label ||
                        file.type}
                    </Text>
                  </Col>
                  <Col span={8}>
                    <Text ellipsis style={{ maxWidth: "100%" }}>
                      {file.url || "无URL"}
                    </Text>
                  </Col>
                  <Col span={6}>
                    <Space>
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => handleEdit(index)}
                      >
                        编辑
                      </Button>
                      <Button
                        type="text"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => handleRemove(index)}
                      >
                        删除
                      </Button>
                    </Space>
                  </Col>
                </Row>
              )}

              {/* 显示额外信息 */}
              {editingIndex !== index &&
                (file.version || file.size || file.description) && (
                  <Row gutter={8} style={{ marginTop: 8 }}>
                    {file.version && (
                      <Col span={6}>
                        <Text type="secondary">版本: {file.version}</Text>
                      </Col>
                    )}
                    {file.size && (
                      <Col span={6}>
                        <Text type="secondary">大小: {file.size}</Text>
                      </Col>
                    )}
                    {file.description && (
                      <Col span={12}>
                        <Text type="secondary">描述: {file.description}</Text>
                      </Col>
                    )}
                  </Row>
                )}
            </div>
          ))
        )}
      </div>
    </Card>
  );
};
