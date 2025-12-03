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
  Tooltip,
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
  TaskTemplate,
  TEMPLATE_CATEGORIES,
} from "../../../../api/slice/task-template/types";
import {
  createTaskTemplate,
  updateTaskTemplate,
  deleteTaskTemplate,
  copyTaskTemplate,
} from "../../../../api/slice/task-template/api";
import { useJobTasksStore, useAuthStore } from "../../../../stores";
import {
  getJobTaskTemplates,
  resetToDefaultTemplates,
} from "../utils/templateInitializer";
import { MODULE_TYPES } from "../../../../api/slice/task-template/types";
import config from "../../../../../config";

const rendererConfig = config.appConfig;

const { TextArea } = Input;
const { Option } = Select;
const { Title, Text } = Typography;

interface TemplateManagementProps {
  embedded?: boolean;
}

export const TemplateManagement = memo(
  ({ embedded = false }: TemplateManagementProps) => {
    // 模拟数据管理 - 在实际项目中应该使用API
    const [templates, setTemplates] = useState<TaskTemplate[]>([]);
    const [loading, setLoading] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState<TaskTemplate | null>(
      null,
    );
    const [form] = Form.useForm();

    // 获取任务状态和产品更新状态选项
    const { statuses, productUpdateStatuses, priorities } = useJobTasksStore();

    // 获取当前用户信息
    const userInfo = useAuthStore((state) => state.userInfo);
    const isSuperuser = userInfo?.is_superuser || false;

    // 初始化模板数据
    useEffect(() => {
      loadTemplates();
    }, []);

    const loadTemplates = async () => {
      setLoading(true);
      try {
        const templates = await getJobTaskTemplates();
        setTemplates(templates);
      } catch (error) {
        console.error("加载模板失败:", error);
        message.error("加载模板失败");
      } finally {
        setLoading(false);
      }
    };

    // 恢复默认模板
    const handleRestoreDefaults = async () => {
      setLoading(true);
      try {
        await resetToDefaultTemplates();
        await loadTemplates();
        message.success("已恢复默认模板");
      } catch (error) {
        console.error("恢复默认模板失败:", error);
        message.error("恢复默认模板失败");
      } finally {
        setLoading(false);
      }
    };

    const handleCreate = () => {
      setEditingTemplate(null);
      form.resetFields();
      setIsModalVisible(true);
    };

    const handleEdit = (template: TaskTemplate) => {
      setEditingTemplate(template);
      // 设置表单值，包括模板数据
      form.setFieldsValue({
        ...template,
        ...template.template_data,
      });
      setIsModalVisible(true);
    };

    const handleDelete = async (id: string) => {
      setLoading(true);
      try {
        if (rendererConfig.requireAuth) {
          await deleteTaskTemplate(id);
        }
        await loadTemplates();
        message.success("模板删除成功");
      } catch (error: any) {
        console.error("删除模板失败:", error);

        if (error.response?.status === 403) {
          message.error(error.response?.data?.detail || "没有权限删除此模板");
        } else if (error.response?.status === 404) {
          message.error("模板不存在");
        } else {
          message.error("删除模板失败");
        }
      } finally {
        setLoading(false);
      }
    };

    const handleCopy = async (template: TaskTemplate) => {
      setLoading(true);
      try {
        if (rendererConfig.requireAuth) {
          await copyTaskTemplate(template.id, `${template.name} - 副本`);
        }
        await loadTemplates();
        message.success("模板复制成功");
      } catch (error: any) {
        console.error("复制模板失败:", error);

        if (error.response?.status === 400) {
          message.error("模板名称冲突或数据无效");
        } else if (error.response?.status === 404) {
          message.error("源模板不存在");
        } else {
          message.error("复制模板失败");
        }
      } finally {
        setLoading(false);
      }
    };

    const handleSubmit = async (values: any) => {
      setLoading(true);
      try {
        const { name, description, category, ...templateData } = values;

        const templatePayload = {
          name,
          description,
          category,
          module_type: MODULE_TYPES.JOB_TASK,
          template_data: templateData,
        };

        if (editingTemplate) {
          // 更新模板
          if (rendererConfig.requireAuth) {
            await updateTaskTemplate(editingTemplate.id, templatePayload);
          }
          message.success("模板更新成功");
        } else {
          // 创建新模板
          if (rendererConfig.requireAuth) {
            await createTaskTemplate(templatePayload);
          }
          message.success("模板创建成功");
        }

        await loadTemplates();
        setIsModalVisible(false);
        form.resetFields();
      } catch (error: any) {
        console.error("保存模板失败:", error);

        // 处理具体的错误类型
        if (error.response?.status === 403) {
          message.error(error.response?.data?.detail || "没有权限操作此模板");
        } else if (error.response?.status === 400) {
          message.error(
            error.response?.data?.detail || "模板名称已存在或数据无效",
          );
        } else {
          message.error("保存模板失败");
        }
      } finally {
        setLoading(false);
      }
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

    const columns: ColumnsType<TaskTemplate> = [
      {
        title: "模板名称",
        dataIndex: "name",
        key: "name",
        width: 160,
        render: (name: string, record: TaskTemplate) => (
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
        dataIndex: ["template_data", "title"],
        key: "title",
        width: 140,
        ellipsis: true,
        render: (title: string, record: TaskTemplate) => (
          <span style={{ fontSize: "13px" }} title={title}>
            {record.template_data?.title || "-"}
          </span>
        ),
      },
      {
        title: "优先级",
        dataIndex: ["template_data", "priority"],
        key: "priority",
        width: 80,
        render: (_, record: TaskTemplate) => {
          const priorityValue = record.template_data?.priority;
          if (!priorityValue) return <span style={{ color: "#999" }}>-</span>;
          const color =
            priorityValue === "urgent"
              ? "red"
              : priorityValue === "high"
                ? "orange"
                : priorityValue === "medium"
                  ? "blue"
                  : "default";
          return (
            <Tag color={color} style={{ fontSize: "12px" }}>
              {getPriorityText(priorityValue)}
            </Tag>
          );
        },
      },
      {
        title: "状态",
        dataIndex: ["template_data", "status"],
        key: "status",
        width: 90,
        render: (_, record: TaskTemplate) => {
          const statusValue = record.template_data?.status;
          if (!statusValue) return <span style={{ color: "#999" }}>-</span>;
          const color =
            statusValue === "completed"
              ? "success"
              : statusValue === "in_progress"
                ? "processing"
                : "warning";
          return (
            <Tag color={color} style={{ fontSize: "12px" }}>
              {getStatusText(statusValue)}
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
        render: (_, record: TaskTemplate) => {
          // 判断是否可以编辑：非系统模板 或 是系统模板但用户是超级管理员
          const canEdit =
            !record.is_system || (record.is_system && isSuperuser);
          // 判断是否可以删除：非系统模板 或 是系统模板但用户是超级管理员
          const canDelete =
            !record.is_system || (record.is_system && isSuperuser);

          return (
            <Space size={2}>
              {canEdit ? (
                <Button
                  type="link"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                  style={{ padding: "4px 8px", fontSize: "12px" }}
                >
                  编辑
                </Button>
              ) : (
                <Tooltip title="只有超级管理员可以编辑系统模板">
                  <Button
                    type="link"
                    size="small"
                    icon={<EditOutlined />}
                    disabled
                    style={{ padding: "4px 8px", fontSize: "12px" }}
                  >
                    编辑
                  </Button>
                </Tooltip>
              )}
              <Button
                type="link"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => handleCopy(record)}
                style={{ padding: "4px 8px", fontSize: "12px" }}
              >
                复制
              </Button>
              {canDelete ? (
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
              ) : (
                <Tooltip title="只有超级管理员可以删除系统模板">
                  <Button
                    type="link"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled
                    style={{ padding: "4px 8px", fontSize: "12px" }}
                  >
                    删除
                  </Button>
                </Tooltip>
              )}
            </Space>
          );
        },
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
          <Space>
            <Button
              type="default"
              onClick={handleRestoreDefaults}
              style={{
                borderRadius: "6px",
                fontWeight: "500",
              }}
            >
              恢复默认
            </Button>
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
          </Space>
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
