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
  InputNumber,
  Switch,
  message,
} from "@/components/ui/antCompat";
import { PlusOutlined, DeleteOutlined, EditOutlined } from "@/components/ui/antIconsCompat";

const { TextArea } = Input;
const { Text } = Typography;
const { Option } = Select;

interface JsonFieldEditorProps {
  title: string;
  value: Record<string, any>;
  onChange: (value: Record<string, any>) => void;
  placeholder?: string;
  allowNested?: boolean;
  valueTypes?: Array<"string" | "number" | "boolean" | "object" | "array">;
}

interface FieldItem {
  key: string;
  value: any;
  type: "string" | "number" | "boolean" | "object" | "array";
  isEditing: boolean;
}

export const JsonFieldEditor: React.FC<JsonFieldEditorProps> = ({
  title,
  value,
  onChange,
  valueTypes = ["string", "number", "boolean"],
}) => {
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newType, setNewType] = useState<
    "string" | "number" | "boolean" | "object" | "array"
  >("string");
  const [editingFields, setEditingFields] = useState<FieldItem[]>([]);

  // 将当前值转换为编辑状态
  React.useEffect(() => {
    const fields: FieldItem[] = Object.entries(value).map(([key, val]) => ({
      key,
      value: val,
      type: getValueType(val),
      isEditing: false,
    }));
    setEditingFields(fields);
  }, [value]);

  const getValueType = (
    val: any,
  ): "string" | "number" | "boolean" | "object" | "array" => {
    if (typeof val === "string") return "string";
    if (typeof val === "number") return "number";
    if (typeof val === "boolean") return "boolean";
    if (Array.isArray(val)) return "array";
    if (typeof val === "object" && val !== null) return "object";
    return "string";
  };

  const parseValue = (val: string, type: string): any => {
    try {
      switch (type) {
        case "string":
          return val;
        case "number":
          return Number(val);
        case "boolean":
          return val === "true" || val === "1";
        case "object":
          return JSON.parse(val);
        case "array":
          return JSON.parse(val);
        default:
          return val;
      }
    } catch (error) {
      return val;
    }
  };

  const handleAdd = () => {
    if (!newKey.trim()) {
      message.error("请输入字段名称");
      return;
    }

    if (editingFields.some((field) => field.key === newKey.trim())) {
      message.error("字段名称已存在");
      return;
    }

    const parsedValue = parseValue(newValue, newType);
    const updatedValue = { ...value, [newKey.trim()]: parsedValue };
    onChange(updatedValue);

    setNewKey("");
    setNewValue("");
    setNewType("string");
  };

  const handleRemove = (key: string) => {
    const updated = { ...value };
    delete updated[key];
    onChange(updated);
  };

  const handleUpdate = (
    oldKey: string,
    newKey: string,
    newValue: any,
    newType: string,
  ) => {
    const updated = { ...value };
    delete updated[oldKey];

    const parsedValue = parseValue(newValue, newType);
    updated[newKey] = parsedValue;
    onChange(updated);
  };

  const handleEdit = (index: number) => {
    const updated = [...editingFields];
    updated[index].isEditing = true;
    setEditingFields(updated);
  };

  const handleSave = (index: number) => {
    const field = editingFields[index];
    if (!field.key.trim()) {
      message.error("字段名称不能为空");
      return;
    }

    const parsedValue = parseValue(field.value, field.type);
    handleUpdate(field.key, field.key, parsedValue, field.type);

    const updated = [...editingFields];
    updated[index].isEditing = false;
    setEditingFields(updated);
  };

  const handleCancel = (index: number) => {
    const updated = [...editingFields];
    updated[index].isEditing = false;
    // 恢复原始值
    const originalField = Object.entries(value)[index];
    if (originalField) {
      updated[index].key = originalField[0];
      updated[index].value = originalField[1];
      updated[index].type = getValueType(originalField[1]);
    }
    setEditingFields(updated);
  };

  const renderValueInput = (field: FieldItem, index: number) => {
    const { value, type } = field;

    switch (type) {
      case "string":
        return (
          <Input
            value={value}
            onChange={(e) => {
              const updated = [...editingFields];
              updated[index].value = e.target.value;
              setEditingFields(updated);
            }}
            placeholder="请输入字符串值"
          />
        );
      case "number":
        return (
          <InputNumber
            value={value}
            onChange={(val) => {
              const updated = [...editingFields];
              updated[index].value = val;
              setEditingFields(updated);
            }}
            style={{ width: "100%" }}
            placeholder="请输入数字值"
          />
        );
      case "boolean":
        return (
          <Switch
            checked={value}
            onChange={(checked) => {
              const updated = [...editingFields];
              updated[index].value = checked;
              setEditingFields(updated);
            }}
          />
        );
      case "object":
      case "array":
        return (
          <TextArea
            value={
              typeof value === "string" ? value : JSON.stringify(value, null, 2)
            }
            onChange={(e) => {
              const updated = [...editingFields];
              updated[index].value = e.target.value;
              setEditingFields(updated);
            }}
            rows={3}
            placeholder={`请输入${type === "object" ? "对象" : "数组"}格式的JSON数据`}
          />
        );
      default:
        return (
          <Input
            value={value}
            onChange={(e) => {
              const updated = [...editingFields];
              updated[index].value = e.target.value;
              setEditingFields(updated);
            }}
            placeholder="请输入值"
          />
        );
    }
  };

  return (
    <Card size="small" title={title} style={{ marginBottom: 16 }}>
      {/* 添加新字段 */}
      <div
        style={{
          marginBottom: 16,
          padding: 16,
          background: "#fafafa",
          borderRadius: 6,
        }}
      >
        <Text strong style={{ display: "block", marginBottom: 8 }}>
          添加新字段
        </Text>
        <Row gutter={8}>
          <Col span={6}>
            <Input
              placeholder="字段名称"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              onPressEnter={handleAdd}
            />
          </Col>
          <Col span={6}>
            <Select
              value={newType}
              onChange={setNewType}
              style={{ width: "100%" }}
            >
              {valueTypes.map((type) => (
                <Option key={type} value={type}>
                  {type === "string"
                    ? "文本"
                    : type === "number"
                      ? "数字"
                      : type === "boolean"
                        ? "布尔值"
                        : type === "object"
                          ? "对象"
                          : "数组"}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            {newType === "string" && (
              <Input
                placeholder="请输入值"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                onPressEnter={handleAdd}
              />
            )}
            {newType === "number" && (
              <InputNumber
                placeholder="请输入数字"
                value={newValue ? Number(newValue) : undefined}
                onChange={(val) => setNewValue(val?.toString() || "")}
                style={{ width: "100%" }}
              />
            )}
            {newType === "boolean" && (
              <Switch
                checked={newValue === "true"}
                onChange={(checked) => setNewValue(checked.toString())}
              />
            )}
            {(newType === "object" || newType === "array") && (
              <TextArea
                placeholder={`请输入${newType === "object" ? "对象" : "数组"}格式的JSON数据`}
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                rows={2}
              />
            )}
          </Col>
          <Col span={4}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAdd}
              disabled={!newKey.trim()}
            >
              添加
            </Button>
          </Col>
        </Row>
      </div>

      <Divider />

      {/* 显示现有字段 */}
      <div>
        <Text strong style={{ display: "block", marginBottom: 8 }}>
          现有字段
        </Text>
        {editingFields.length === 0 ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            暂无数据，请添加字段
          </Text>
        ) : (
          editingFields.map((field, index) => (
            <div
              key={field.key}
              style={{
                marginBottom: 12,
                padding: 12,
                border: "1px solid #f0f0f0",
                borderRadius: 6,
              }}
            >
              <Row gutter={8} align="middle">
                <Col span={6}>
                  {field.isEditing ? (
                    <Input
                      value={field.key}
                      onChange={(e) => {
                        const updated = [...editingFields];
                        updated[index].key = e.target.value;
                        setEditingFields(updated);
                      }}
                      placeholder="字段名称"
                    />
                  ) : (
                    <Text strong>{field.key}</Text>
                  )}
                </Col>
                <Col span={4}>
                  <Text type="secondary">
                    {field.type === "string"
                      ? "文本"
                      : field.type === "number"
                        ? "数字"
                        : field.type === "boolean"
                          ? "布尔值"
                          : field.type === "object"
                            ? "对象"
                            : "数组"}
                  </Text>
                </Col>
                <Col span={10}>
                  {field.isEditing ? (
                    renderValueInput(field, index)
                  ) : (
                    <Text>
                      {field.type === "boolean"
                        ? field.value
                          ? "是"
                          : "否"
                        : typeof field.value === "object"
                          ? JSON.stringify(field.value)
                          : String(field.value)}
                    </Text>
                  )}
                </Col>
                <Col span={4}>
                  <Space>
                    {field.isEditing ? (
                      <>
                        <Button
                          type="primary"
                          size="small"
                          onClick={() => handleSave(index)}
                        >
                          保存
                        </Button>
                        <Button
                          size="small"
                          onClick={() => handleCancel(index)}
                        >
                          取消
                        </Button>
                      </>
                    ) : (
                      <>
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
                          onClick={() => handleRemove(field.key)}
                        >
                          删除
                        </Button>
                      </>
                    )}
                  </Space>
                </Col>
              </Row>
            </div>
          ))
        )}
      </div>
    </Card>
  );
};
