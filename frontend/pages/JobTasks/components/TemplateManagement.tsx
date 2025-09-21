import { useState, useEffect, memo } from "react";
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  message,
  Popconfirm,
  Typography,
  Tag,
  Card,
  Row,
  Col,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CopyOutlined,
  SnippetsOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  JobTaskTemplate,
  TEMPLATE_CATEGORIES,
} from "../../../api/slice/job-task-template/types";
import { useJobTasksStore } from "../../../stores";
import {
  getJobTaskTemplates,
  saveJobTaskTemplates,
} from "../utils/templateInitializer";

const { TextArea } = Input;
const { Option } = Select;
const { Title, Text } = Typography;

interface TemplateManagementProps {
  embedded?: boolean;
}

export const TemplateManagement = memo(
  ({ embedded = false }: TemplateManagementProps) => {
    // 模拟数据管理 - 在实际项目中应该使用API
    const [templates, setTemplates] = useState<JobTaskTemplate[]>([]);
    const [loading] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [editingTemplate, setEditingTemplate] =
      useState<JobTaskTemplate | null>(null);
    const [form] = Form.useForm();

    // 获取任务状态和产品更新状态选项
    const { statuses, productUpdateStatuses, priorities } = useJobTasksStore();

    // 初始化模板数据
    useEffect(() => {
      const loadTemplates = () => {
        const templates = getJobTaskTemplates();
        setTemplates(templates);
      };

      loadTemplates();
    }, []);

    // 保存模板
    const saveTemplates = (newTemplates: JobTaskTemplate[]) => {
      setTemplates(newTemplates);
      saveJobTaskTemplates(newTemplates);
    };

    const handleCreate = () => {
      setEditingTemplate(null);
      form.resetFields();
      setIsModalVisible(true);
    };

    const handleEdit = (template: JobTaskTemplate) => {
      setEditingTemplate(template);
      form.setFieldsValue(template);
      setIsModalVisible(true);
    };

    const handleDelete = (id: string) => {
      const newTemplates = templates.filter((t) => t.id !== id);
      saveTemplates(newTemplates);
      message.success("模板删除成功");
    };

    const handleCopy = (template: JobTaskTemplate) => {
      const newTemplate: JobTaskTemplate = {
        ...template,
        id: `template_${Date.now()}`,
        name: `${template.name} - 副本`,
        is_system: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const newTemplates = [...templates, newTemplate];
      saveTemplates(newTemplates);
      message.success("模板复制成功");
    };

    const handleSubmit = (values: any) => {
      if (editingTemplate) {
        // 更新模板
        const newTemplates = templates.map((t) =>
          t.id === editingTemplate.id
            ? { ...t, ...values, updated_at: new Date().toISOString() }
            : t,
        );
        saveTemplates(newTemplates);
        message.success("模板更新成功");
      } else {
        // 创建新模板
        const newTemplate: JobTaskTemplate = {
          ...values,
          id: `template_${Date.now()}`,
          is_system: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        const newTemplates = [...templates, newTemplate];
        saveTemplates(newTemplates);
        message.success("模板创建成功");
      }
      setIsModalVisible(false);
      form.resetFields();
    };

    const handleCancel = () => {
      setIsModalVisible(false);
      form.resetFields();
      setEditingTemplate(null);
    };

    // 状态转换为中文
    const getStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        in_progress: "进行中",
        pending: "等待中",
        paused: "暂停中",
        completed: "完成",
        archived: "已归档",
        discarded: "废弃",
        other: "其它",
      };
      return statusMap[status] || status;
    };

    const getProductUpdateStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        updated: "已更新",
        not_required: "无需更新",
        pending: "待更新",
      };
      return statusMap[status] || status;
    };

    const getPriorityText = (priority: string): string => {
      const priorityMap: Record<string, string> = {
        low: "低",
        medium: "中",
        high: "高",
        urgent: "紧急",
      };
      return priorityMap[priority] || priority;
    };

    const columns: ColumnsType<JobTaskTemplate> = [
      {
        title: "模板名称",
        dataIndex: "name",
        key: "name",
        width: 160,
        render: (name: string, record: JobTaskTemplate) => (
          <div>
            <div style={{ fontWeight: 500, fontSize: "14px" }}>{name}</div>
            {record.description && (
              <div
                style={{
                  fontSize: "12px",
                  color: "#666",
                  marginTop: "2px",
                  lineHeight: "1.3",
                  maxWidth: "140px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {record.description}
              </div>
            )}
          </div>
        ),
      },
      {
        title: "分类",
        dataIndex: "category",
        key: "category",
        width: 100,
        render: (category: string) => (
          <Tag
            color={
              category === TEMPLATE_CATEGORIES.MOLD_DESIGN ? "blue" : "green"
            }
            style={{ fontSize: "12px" }}
          >
            {category}
          </Tag>
        ),
      },
      {
        title: "任务标题",
        dataIndex: "title",
        key: "title",
        width: 140,
        ellipsis: true,
        render: (title: string) => (
          <span style={{ fontSize: "13px" }} title={title}>
            {title || "-"}
          </span>
        ),
      },
      {
        title: "优先级",
        dataIndex: "priority",
        key: "priority",
        width: 80,
        render: (priority?: string) => {
          if (!priority) return <span style={{ color: "#999" }}>-</span>;
          const color =
            priority === "urgent"
              ? "red"
              : priority === "high"
                ? "orange"
                : priority === "medium"
                  ? "blue"
                  : "default";
          return (
            <Tag color={color} style={{ fontSize: "12px" }}>
              {getPriorityText(priority)}
            </Tag>
          );
        },
      },
      {
        title: "状态",
        dataIndex: "status",
        key: "status",
        width: 90,
        render: (status?: string) => {
          if (!status) return <span style={{ color: "#999" }}>-</span>;
          const color =
            status === "completed"
              ? "success"
              : status === "in_progress"
                ? "processing"
                : "warning";
          return (
            <Tag color={color} style={{ fontSize: "12px" }}>
              {getStatusText(status)}
            </Tag>
          );
        },
      },
      {
        title: "类型",
        dataIndex: "is_system",
        key: "is_system",
        width: 70,
        render: (isSystem: boolean) => (
          <Tag
            color={isSystem ? "purple" : "default"}
            style={{ fontSize: "12px" }}
          >
            {isSystem ? "系统" : "自定义"}
          </Tag>
        ),
      },
      {
        title: "操作",
        key: "actions",
        width: 180,
        fixed: "right",
        render: (_, record: JobTaskTemplate) => (
          <Space size={2}>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              编辑
            </Button>
            <Button
              type="link"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => handleCopy(record)}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              复制
            </Button>
            {!record.is_system && (
              <Popconfirm
                title="确定删除这个模板吗？"
                onConfirm={() => handleDelete(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Button
                  type="link"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  style={{ padding: "4px 8px", fontSize: "12px" }}
                >
                  删除
                </Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ];

    const content = (
      <div>
        <div
          style={{
            marginBottom: 20,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            padding: "0 0 16px 0",
            borderBottom: "1px solid #f0f0f0",
          }}
        >
          <div style={{ flex: 1 }}>
            <Title level={4} style={{ margin: "0 0 8px 0", fontSize: "18px" }}>
              <SnippetsOutlined style={{ marginRight: 8, color: "#1890ff" }} />
              任务模板管理
            </Title>
            <Text
              type="secondary"
              style={{ fontSize: "14px", lineHeight: "1.5" }}
            >
              创建和管理任务模板，提高任务创建效率
            </Text>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreate}
            style={{
              borderRadius: "6px",
              boxShadow: "0 2px 4px rgba(24, 144, 255, 0.2)",
              fontWeight: "500",
            }}
          >
            新建模板
          </Button>
        </div>

        <div
          style={{
            backgroundColor: "#fff",
            borderRadius: "8px",
            overflow: "hidden",
            border: "1px solid #f0f0f0",
          }}
        >
          <Table
            columns={columns}
            dataSource={templates}
            rowKey="id"
            loading={loading}
            scroll={{ x: 900 }}
            pagination={{
              pageSize: 8,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) =>
                `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
              size: "default",
              style: {
                padding: "16px 20px",
                borderTop: "1px solid #f0f0f0",
                backgroundColor: "#fafafa",
              },
            }}
            size="small"
            style={{
              backgroundColor: "#fff",
            }}
            className="template-management-table"
          />
        </div>

        <Modal
          title={editingTemplate ? "编辑模板" : "新建模板"}
          open={isModalVisible}
          onCancel={handleCancel}
          footer={[
            <Button key="cancel" onClick={handleCancel}>
              取消
            </Button>,
            <Button key="submit" type="primary" onClick={() => form.submit()}>
              {editingTemplate ? "更新" : "创建"}
            </Button>,
          ]}
          width={800}
        >
          <Form form={form} layout="vertical" onFinish={handleSubmit}>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="name"
                  label="模板名称"
                  rules={[{ required: true, message: "请输入模板名称" }]}
                >
                  <Input placeholder="请输入模板名称" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="category"
                  label="模板分类"
                  rules={[{ required: true, message: "请选择模板分类" }]}
                >
                  <Select placeholder="请选择模板分类">
                    {Object.values(TEMPLATE_CATEGORIES).map((category) => (
                      <Option key={category} value={category}>
                        {category}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="description" label="模板描述">
              <TextArea rows={2} placeholder="请输入模板描述（可选）" />
            </Form.Item>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="title" label="预设标题">
                  <Input placeholder="请输入预设任务标题（可选）" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="priority" label="预设优先级">
                  <Select placeholder="请选择预设优先级（可选）" allowClear>
                    {Object.values(priorities).map((priority) => (
                      <Option key={priority} value={priority}>
                        {getPriorityText(priority)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="task_content" label="预设任务内容">
              <TextArea rows={4} placeholder="请输入预设任务内容（可选）" />
            </Form.Item>

            <Form.Item name="notes" label="预设备注">
              <TextArea rows={2} placeholder="请输入预设备注信息（可选）" />
            </Form.Item>

            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="status" label="预设状态">
                  <Select placeholder="请选择预设状态（可选）" allowClear>
                    {Object.values(statuses).map((status) => (
                      <Option key={status} value={status}>
                        {getStatusText(status)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item
                  name="product_update_status"
                  label="预设产品更新状态"
                >
                  <Select
                    placeholder="请选择预设产品更新状态（可选）"
                    allowClear
                  >
                    {Object.values(productUpdateStatuses).map((status) => (
                      <Option key={status} value={status}>
                        {getProductUpdateStatusText(status)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item
                  name="drawing_upload_status"
                  label="预设图纸上传状态"
                >
                  <Select
                    placeholder="请选择预设图纸上传状态（可选）"
                    allowClear
                  >
                    <Option value="pending">待上传</Option>
                    <Option value="uploaded">已上传</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>
          </Form>
        </Modal>
      </div>
    );

    const containerStyle: React.CSSProperties = {
      ...(embedded ? {} : { margin: 24 }),
    };

    const wrappedContent = (
      <div style={containerStyle}>
        <style>
          {`
            .template-management-table .ant-table-thead > tr > th {
              background-color: #fafafa;
              font-weight: 600;
              font-size: 13px;
            }
            .template-management-table .ant-table-tbody > tr > td {
              padding: 12px 8px;
              font-size: 13px;
            }
            .template-management-table .ant-table-tbody > tr:hover > td {
              background-color: #f5f7fa;
            }
            .template-management-table .ant-pagination {
              margin: 0;
            }
          `}
        </style>
        {content}
      </div>
    );

    if (embedded) {
      return wrappedContent;
    }

    return <Card style={{ margin: 24 }}>{wrappedContent}</Card>;
  },
);

TemplateManagement.displayName = "TemplateManagement";
