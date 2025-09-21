import { useEffect, memo, useState } from "react";
import {
  Drawer,
  Form,
  Input,
  Select,
  Row,
  Col,
  Button,
  Space,
  DatePicker,
  Switch,
  Card,
  Typography,
  message,
} from "antd";
import {
  DeleteOutlined,
  AppstoreOutlined,
  FileTextOutlined,
  SnippetsOutlined,
  ClearOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { JobTask } from "../../../api/slice/job-task/types";
import { TaskTemplate } from "../../../api/slice/task-template/types";
import { ImageListUploader } from "../../../components/ImageListUploader";
import { getJobTaskTemplates } from "../utils/templateInitializer";

const { Option } = Select;
const { TextArea } = Input;
const { Text } = Typography;

interface SimpleJobTaskFormProps {
  visible: boolean;
  editingRecord: JobTask | null;
  form: any;
  onClose: () => void;
  onFinish: (values: any) => void;
  statuses: Record<string, string>;
  productUpdateStatuses: Record<string, string>;
  onDelete?: (id: string) => void;
  onSwitchToDetailed?: () => void; // 切换到详细模式的回调
  availableParentTasks?: JobTask[]; // 可选的父任务列表
}

export const SimpleJobTaskForm = memo(
  ({
    visible,
    editingRecord,
    form,
    onClose,
    onFinish,
    statuses,
    productUpdateStatuses,
    onDelete,
    onSwitchToDetailed,
    availableParentTasks = [],
  }: SimpleJobTaskFormProps) => {
    const [selectedTemplate, setSelectedTemplate] =
      useState<TaskTemplate | null>(null);
    const [templates, setTemplates] = useState<TaskTemplate[]>([]);
    const [isUpdatingTime, setIsUpdatingTime] = useState(false);

    // 加载模板数据
    useEffect(() => {
      const loadTemplates = async () => {
        try {
          const templates = await getJobTaskTemplates();
          setTemplates(templates);
        } catch (error) {
          console.error("加载模板失败:", error);
        }
      };
      loadTemplates();
    }, []);

    // 应用模板到表单
    const applyTemplate = (template: TaskTemplate) => {
      const templateData: any = {};
      const data = template.template_data || {};

      // 只应用模板中非空的字段
      if (data.title) templateData.title = data.title;
      if (data.task_content) templateData.task_content = data.task_content;
      if (data.status) templateData.status = data.status;
      if (data.product_update_status)
        templateData.product_update_status = data.product_update_status;
      if (data.priority) templateData.priority = data.priority;
      if (data.notes) templateData.notes = data.notes;
      if (data.drawing_upload_status)
        templateData.drawing_upload_status = data.drawing_upload_status;

      // 设置默认的接手时间
      templateData.accepted_at = dayjs();

      form.setFieldsValue(templateData);
      setSelectedTemplate(template);
      message.success(`已应用模板：${template.name}`);
    };

    // 清除模板
    const clearTemplate = () => {
      setSelectedTemplate(null);
      message.info("已清除模板");
    };

    useEffect(() => {
      if (visible && editingRecord) {
        const formData = {
          title: editingRecord.title,
          task_content: editingRecord.task_content,
          accepted_at: editingRecord.accepted_at
            ? dayjs(editingRecord.accepted_at)
            : null,
          status: editingRecord.status,
          product_update_status: editingRecord.product_update_status,
          images: editingRecord.images || [],
          parent_task_id: editingRecord.parent_task_id || null,
        };
        form.setFieldsValue(formData);
      } else if (visible && !editingRecord) {
        // 新建任务时设置预设值
        const defaultValues = {
          accepted_at: dayjs(), // 当前时间
          status: "pending", // 等待中
          product_update_status: "pending", // 待更新
          parent_task_id: null,
        };
        form.setFieldsValue(defaultValues);
      }
    }, [visible, editingRecord, form]);

    // 状态中文映射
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

    // 产品更新状态中文映射
    const getProductUpdateStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        updated: "已更新",
        not_required: "无需更新",
        pending: "待更新",
      };
      return statusMap[status] || status;
    };

    const handleDelete = () => {
      if (editingRecord && onDelete) {
        onDelete(editingRecord.id);
      }
    };

    return (
      <Drawer
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span>{editingRecord ? "编辑任务" : "新建任务"}</span>
            {!editingRecord && onSwitchToDetailed && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Switch
                  checked={false}
                  onChange={() => onSwitchToDetailed()}
                  checkedChildren={<FileTextOutlined />}
                  unCheckedChildren={<AppstoreOutlined />}
                  size="small"
                />
              </div>
            )}
          </div>
        }
        width={480}
        onClose={onClose}
        open={visible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            {editingRecord && onDelete && (
              <Button danger icon={<DeleteOutlined />} onClick={handleDelete}>
                删除
              </Button>
            )}
            <Button onClick={onClose}>取消</Button>
            <Button
              onClick={() => {
                form.submit();
              }}
              type="primary"
            >
              提交
            </Button>
          </Space>
        }
      >
        <Form
          layout="vertical"
          form={form}
          onFinish={(values) => {
            // 为简单模式设置默认值
            const simpleValues = {
              ...values,
              priority: values.priority || "medium",
              drawing_upload_status: values.drawing_upload_status || "pending",
              images: values.images || [],
            };
            onFinish(simpleValues);
          }}
        >
          {/* 模板选择区域 - 仅在新建任务时显示 */}
          {!editingRecord && (
            <Card
              size="small"
              style={{
                marginBottom: 20,
                backgroundColor: "#f8f9fa",
                border: "1px solid #e3e6f0",
                borderRadius: "8px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
              }}
            >
              <div style={{ marginBottom: 12 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <SnippetsOutlined
                    style={{ color: "#1890ff", fontSize: "16px" }}
                  />
                  <Text strong style={{ fontSize: "14px", color: "#2c3e50" }}>
                    选择任务模板
                  </Text>
                  <Text type="secondary" style={{ fontSize: "12px" }}>
                    （可选，快速填充任务信息）
                  </Text>
                </div>
              </div>

              <Row gutter={12}>
                <Col span={selectedTemplate ? 16 : 24}>
                  <Select
                    placeholder="选择模板快速填充任务信息"
                    style={{ width: "100%" }}
                    allowClear
                    value={selectedTemplate?.id}
                    onChange={(templateId) => {
                      if (templateId) {
                        const template = templates.find(
                          (t) => t.id === templateId,
                        );
                        if (template) {
                          applyTemplate(template);
                        }
                      }
                    }}
                    size="middle"
                    dropdownStyle={{
                      minWidth: "400px",
                      maxWidth: "500px",
                    }}
                    optionLabelProp="label"
                  >
                    {templates.map((template) => (
                      <Option
                        key={template.id}
                        value={template.id}
                        label={template.name}
                      >
                        <div style={{ padding: "6px 0", lineHeight: "1.4" }}>
                          <div
                            style={{
                              fontWeight: 500,
                              fontSize: "13px",
                              marginBottom: "4px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {template.name}
                          </div>
                          <div
                            style={{
                              fontSize: "11px",
                              color: "#666",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              maxWidth: "100%",
                            }}
                          >
                            <span
                              style={{
                                display: "inline-block",
                                backgroundColor: "#f0f2f5",
                                padding: "2px 6px",
                                borderRadius: "3px",
                                marginRight: "6px",
                                fontSize: "10px",
                              }}
                            >
                              {template.category}
                            </span>
                            {template.description && (
                              <span title={template.description}>
                                {template.description}
                              </span>
                            )}
                          </div>
                        </div>
                      </Option>
                    ))}
                  </Select>
                </Col>

                {selectedTemplate && (
                  <Col span={8}>
                    <div
                      style={{
                        padding: "10px 12px",
                        backgroundColor: "#e6f7ff",
                        borderRadius: "6px",
                        border: "1px solid #91d5ff",
                        position: "relative",
                      }}
                    >
                      <div style={{ paddingRight: "24px" }}>
                        <div
                          style={{
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "#1890ff",
                            marginBottom: "2px",
                            lineHeight: "1.3",
                          }}
                        >
                          {selectedTemplate.name}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#666",
                            lineHeight: "1.2",
                          }}
                        >
                          {selectedTemplate.category}
                        </div>
                      </div>
                      <Button
                        type="text"
                        size="small"
                        icon={<ClearOutlined />}
                        onClick={clearTemplate}
                        title="清除模板"
                        style={{
                          position: "absolute",
                          top: "6px",
                          right: "6px",
                          width: "20px",
                          height: "20px",
                          padding: 0,
                          minWidth: "20px",
                        }}
                      />
                    </div>
                  </Col>
                )}
              </Row>
            </Card>
          )}

          <div style={{ marginBottom: "8px" }}>
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="title"
                  label="任务标题"
                  rules={[{ required: true, message: "请输入任务标题" }]}
                  style={{ marginBottom: "16px" }}
                >
                  <Input placeholder="请输入任务标题" size="middle" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="task_content"
                  label="任务内容"
                  rules={[{ required: true, message: "请输入任务内容" }]}
                  style={{ marginBottom: "16px" }}
                >
                  <TextArea rows={4} placeholder="请详细描述任务内容" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="accepted_at"
                  label="接手时间"
                  rules={[{ required: true, message: "请选择接手时间" }]}
                  style={{ marginBottom: "16px" }}
                >
                  <DatePicker
                    showTime
                    style={{ width: "100%" }}
                    placeholder="选择接手时间"
                    size="middle"
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  label="要求完成时间"
                  style={{ marginBottom: "16px" }}
                >
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 6 }}
                  >
                    <Form.Item name="required_completion_at" noStyle>
                      <DatePicker
                        style={{ width: "100%" }}
                        placeholder="选择要求完成时间"
                        size="middle"
                        onChange={(date) => {
                          if (!isUpdatingTime && date) {
                            setIsUpdatingTime(true);
                            const now = dayjs();
                            const diffHours = Math.round(
                              date.diff(now, "hours", true),
                            );
                            const diffDays = Math.round(
                              date.diff(now, "days", true),
                            );

                            form.setFieldsValue({
                              required_completion_hours:
                                diffHours > 0 ? diffHours : null,
                              required_completion_days:
                                diffDays > 0 ? diffDays : null,
                            });
                            setTimeout(() => setIsUpdatingTime(false), 100);
                          }
                        }}
                      />
                    </Form.Item>
                    <div
                      style={{ display: "flex", gap: 6, alignItems: "center" }}
                    >
                      <span style={{ fontSize: "12px", color: "#666" }}>
                        或者:
                      </span>
                      <div
                        style={{
                          display: "flex",
                          gap: 4,
                          alignItems: "center",
                        }}
                      >
                        <Form.Item name="required_completion_hours" noStyle>
                          <Input
                            type="number"
                            placeholder="小时"
                            min={0}
                            max={8760}
                            style={{ width: 55 }}
                            size="small"
                            onChange={(e) => {
                              if (!isUpdatingTime && e.target.value) {
                                setIsUpdatingTime(true);
                                const hours = parseInt(e.target.value);
                                if (hours > 0) {
                                  const targetDate = dayjs().add(
                                    hours,
                                    "hours",
                                  );
                                  const days = Math.round(hours / 24);
                                  form.setFieldsValue({
                                    required_completion_at: targetDate,
                                    required_completion_days:
                                      days > 0 ? days : null,
                                  });
                                }
                                setTimeout(() => setIsUpdatingTime(false), 100);
                              }
                            }}
                          />
                        </Form.Item>
                        <span style={{ fontSize: "11px", color: "#666" }}>
                          小时
                        </span>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 4,
                          alignItems: "center",
                        }}
                      >
                        <Form.Item name="required_completion_days" noStyle>
                          <Input
                            type="number"
                            placeholder="天"
                            min={0}
                            max={365}
                            style={{ width: 50 }}
                            size="small"
                            onChange={(e) => {
                              if (!isUpdatingTime && e.target.value) {
                                setIsUpdatingTime(true);
                                const days = parseInt(e.target.value);
                                if (days > 0) {
                                  const targetDate = dayjs().add(days, "days");
                                  const hours = days * 24;
                                  form.setFieldsValue({
                                    required_completion_at: targetDate,
                                    required_completion_hours: hours,
                                  });
                                }
                                setTimeout(() => setIsUpdatingTime(false), 100);
                              }
                            }}
                          />
                        </Form.Item>
                        <span style={{ fontSize: "11px", color: "#666" }}>
                          天
                        </span>
                      </div>
                    </div>
                  </div>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="status"
                  label="状态"
                  rules={[{ required: true, message: "请选择状态" }]}
                  style={{ marginBottom: "16px" }}
                >
                  <Select placeholder="选择状态" size="middle">
                    {Object.values(statuses).map((status) => (
                      <Option key={status} value={status}>
                        {getStatusText(status)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="product_update_status"
                  label="是否更新产品"
                  rules={[{ required: true, message: "请选择是否更新产品" }]}
                  style={{ marginBottom: "16px" }}
                >
                  <Select placeholder="选择更新状态" size="middle">
                    {Object.values(productUpdateStatuses).map((status) => (
                      <Option key={status} value={status}>
                        {getProductUpdateStatusText(status)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="parent_task_id"
                  label="父任务"
                  style={{ marginBottom: "16px" }}
                >
                  <Select
                    placeholder="选择父任务（可选）"
                    allowClear
                    showSearch
                    optionFilterProp="children"
                    size="middle"
                  >
                    {availableParentTasks
                      .filter(
                        (task) =>
                          !editingRecord || task.id !== editingRecord.id,
                      )
                      .map((task) => (
                        <Option key={task.id} value={task.id}>
                          {task.task_level > 0
                            ? "  ".repeat(task.task_level) + "└ "
                            : ""}
                          {task.title}
                          {task.task_level > 0 && ` (层级${task.task_level})`}
                        </Option>
                      ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="images"
                  label="图片列表"
                  style={{ marginBottom: "8px" }}
                >
                  <ImageListUploader max={10} />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </Form>
      </Drawer>
    );
  },
);

SimpleJobTaskForm.displayName = "SimpleJobTaskForm";
