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

interface JobTaskFormProps {
  visible: boolean;
  editingRecord: JobTask | null;
  form: any;
  onClose: () => void;
  onFinish: (values: any) => void;
  molds: any[];
  products: any[];
  users: any[];
  statuses: Record<string, string>;
  productUpdateStatuses: Record<string, string>;
  drawingUploadStatuses: Record<string, string>;
  priorities: Record<string, string>;
  onDelete?: (id: string) => void;
  availableParentTasks?: JobTask[]; // 可选的父任务列表
  isSimpleMode?: boolean; // 是否为简单模式
  onModeChange?: (isSimple: boolean) => void; // 模式切换回调
}

export const JobTaskForm = memo(
  ({
    visible,
    editingRecord,
    form,
    onClose,
    onFinish,
    molds,
    products,
    users,
    statuses,
    productUpdateStatuses,
    drawingUploadStatuses,
    priorities,
    onDelete,
    availableParentTasks = [],
    isSimpleMode = true,
    onModeChange,
  }: JobTaskFormProps) => {
    const [currentParentTaskId, setCurrentParentTaskId] = useState<
      string | null
    >(null);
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
      const data = template.template_data || {};
      const templateData: any = {};

      // 只应用模板中非空的字段
      if (data.title) templateData.title = data.title;
      if (data.task_content) templateData.task_content = data.task_content;
      if (data.priority) templateData.priority = data.priority;
      if (data.notes) templateData.notes = data.notes;
      if (data.status) templateData.status = data.status;
      if (data.product_update_status)
        templateData.product_update_status = data.product_update_status;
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
          ...editingRecord,
          accepted_at: editingRecord.accepted_at
            ? dayjs(editingRecord.accepted_at)
            : null,
          required_completion_at: editingRecord.required_completion_at
            ? dayjs(editingRecord.required_completion_at)
            : null,
          planned_completion_at: editingRecord.planned_completion_at
            ? dayjs(editingRecord.planned_completion_at)
            : null,
          actual_completion_at: editingRecord.actual_completion_at
            ? dayjs(editingRecord.actual_completion_at)
            : null,
          parent_task_id: editingRecord.parent_task_id || null, // 确保父任务ID被正确设置
        };
        console.log("📝 Setting form data:", formData);
        console.log(
          "📝 Parent task ID in editing record:",
          editingRecord.parent_task_id,
        );
        form.setFieldsValue(formData);
        setCurrentParentTaskId(editingRecord.parent_task_id || null);
        // 验证表单值是否正确设置
        setTimeout(() => {
          const currentValue = form.getFieldValue("parent_task_id");
          console.log("📝 Form value after setFieldsValue:", currentValue);
          // 强制更新 Select 组件的显示
          if (currentValue) {
            form.setFieldsValue({ parent_task_id: currentValue });
          }
        }, 100);
      } else if (visible && !editingRecord) {
        form.resetFields();
        // 确保新建时父任务字段为null
        form.setFieldsValue({ parent_task_id: null });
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

    // 图纸上传状态中文映射
    const getDrawingUploadStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        pending: "待上传",
        uploaded: "已上传",
      };
      return statusMap[status] || status;
    };

    // 优先级中文映射
    const getPriorityText = (priority: string): string => {
      const priorityMap: Record<string, string> = {
        low: "低",
        medium: "中",
        high: "高",
        urgent: "紧急",
      };
      return priorityMap[priority] || priority;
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
            {!editingRecord && onModeChange && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Switch
                  checked={isSimpleMode}
                  onChange={onModeChange}
                  checkedChildren={<AppstoreOutlined />}
                  unCheckedChildren={<FileTextOutlined />}
                  size="small"
                />
              </div>
            )}
          </div>
        }
        width={isSimpleMode ? 480 : 720}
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
                console.log("🔘 Submit button clicked");
                console.log("🔘 Current form values:", form.getFieldsValue());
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
            console.log("🎯 Form onFinish called with values:", values);
            console.log(
              "🎯 Parent task ID in onFinish:",
              values.parent_task_id,
            );
            onFinish(values);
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

              <Row gutter={16}>
                <Col span={selectedTemplate ? 14 : 24}>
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
                      minWidth: "450px",
                      maxWidth: "550px",
                    }}
                    optionLabelProp="label"
                    dropdownRender={(menu) => (
                      <div>
                        {menu}
                        <div
                          style={{
                            padding: "8px 12px",
                            borderTop: "1px solid #f0f0f0",
                            backgroundColor: "#fafafa",
                          }}
                        >
                          <Text
                            type="secondary"
                            style={{ fontSize: "12px", lineHeight: "1.4" }}
                          >
                            💡 选择模板将自动填充相关字段，您可以随时修改
                          </Text>
                        </div>
                      </div>
                    )}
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
                  <Col span={10}>
                    <div
                      style={{
                        padding: "12px",
                        backgroundColor: "#e6f7ff",
                        borderRadius: "6px",
                        border: "1px solid #91d5ff",
                        position: "relative",
                      }}
                    >
                      <div style={{ paddingRight: "28px" }}>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#666",
                            marginBottom: "4px",
                          }}
                        >
                          当前模板：
                        </div>
                        <div
                          style={{
                            fontSize: "13px",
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
                          top: "8px",
                          right: "8px",
                          width: "22px",
                          height: "22px",
                          padding: 0,
                          minWidth: "22px",
                        }}
                      />
                    </div>
                  </Col>
                )}
              </Row>
            </Card>
          )}

          {!isSimpleMode && (
            <>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="mold_id" label="模具">
                    <Select
                      placeholder="选择模具"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {molds.map((mold) => (
                        <Option key={mold.id} value={mold.id}>
                          {mold.mold_name} ({mold.mold_number})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="product_id" label="产品">
                    <Select
                      placeholder="选择产品"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {products.map((product) => (
                        <Option key={product.id} value={product.id}>
                          {product.product_name} ({product.product_number})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="assigned_to_id" label="负责人">
                    <Select
                      placeholder="选择负责人"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {users.map((user) => (
                        <Option key={user.id} value={user.id}>
                          {user.nickname || user.username || user.full_name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="handover_user_id" label="交接人">
                    <Select
                      placeholder="选择交接人"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {users.map((user) => (
                        <Option key={user.id} value={user.id}>
                          {user.nickname || user.username || user.full_name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item name="parent_task_id" label="父任务">
                    <Select
                      placeholder="选择父任务（可选）"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                      value={currentParentTaskId}
                      // 编辑时允许修改父任务，但需要防止循环引用
                      onChange={(value) => {
                        console.log("🔍 Parent task selected:", value);
                        setCurrentParentTaskId(value);
                        // 手动更新表单值
                        form.setFieldsValue({ parent_task_id: value });
                        // 验证表单值是否正确设置
                        setTimeout(() => {
                          const currentValue =
                            form.getFieldValue("parent_task_id");
                          console.log(
                            "🔍 Current form value after set:",
                            currentValue,
                          );
                        }, 100);
                      }}
                    >
                      {availableParentTasks
                        .filter(
                          (task) =>
                            !editingRecord || task.id !== editingRecord.id,
                        ) // 防止选择自己作为父任务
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
                    {/* 调试信息：显示可用父任务数量和当前选中值 */}
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#999",
                        marginTop: "4px",
                      }}
                    >
                      可用父任务数量: {availableParentTasks.length} | 当前选中:{" "}
                      {currentParentTaskId ? "有值" : "无"}
                    </div>
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="title"
                label="任务标题"
                rules={[{ required: true, message: "请输入任务标题" }]}
              >
                <Input placeholder="请输入任务标题" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={isSimpleMode ? 24 : 18}>
              <Form.Item
                name="task_content"
                label="任务内容"
                rules={[{ required: true, message: "请输入任务内容" }]}
              >
                <TextArea rows={4} placeholder="请详细描述任务内容" />
              </Form.Item>
            </Col>
            {!isSimpleMode && (
              <Col span={6}>
                <Form.Item name="priority" label="优先级">
                  <Select placeholder="选择优先级" defaultValue="medium">
                    {Object.values(priorities).map((priority) => (
                      <Option key={priority} value={priority}>
                        {getPriorityText(priority)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            )}
          </Row>

          {!isSimpleMode && (
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item name="notes" label="备注">
                  <TextArea rows={3} placeholder="可选择添加备注信息" />
                </Form.Item>
              </Col>
            </Row>
          )}

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="accepted_at"
                label="接手时间"
                rules={[{ required: true, message: "请选择接手时间" }]}
              >
                <DatePicker
                  showTime
                  style={{ width: "100%" }}
                  placeholder="选择接手时间"
                />
              </Form.Item>
            </Col>
            {!isSimpleMode && (
              <Col span={12}>
                <Form.Item label="要求完成时间">
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <Form.Item name="required_completion_at" noStyle>
                      <DatePicker
                        style={{ flex: 1, minWidth: 140 }}
                        placeholder="选择要求完成时间"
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
                    <span style={{ fontSize: "12px", color: "#666" }}>或</span>
                    <div
                      style={{ display: "flex", gap: 4, alignItems: "center" }}
                    >
                      <Form.Item name="required_completion_hours" noStyle>
                        <Input
                          type="number"
                          placeholder="小时"
                          min={0}
                          max={8760}
                          style={{ width: 60 }}
                          size="small"
                          onChange={(e) => {
                            if (!isUpdatingTime && e.target.value) {
                              setIsUpdatingTime(true);
                              const hours = parseInt(e.target.value);
                              if (hours > 0) {
                                const targetDate = dayjs().add(hours, "hours");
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
                      <span style={{ fontSize: "12px", color: "#666" }}>
                        小时
                      </span>
                    </div>
                    <div
                      style={{ display: "flex", gap: 4, alignItems: "center" }}
                    >
                      <Form.Item name="required_completion_days" noStyle>
                        <Input
                          type="number"
                          placeholder="天"
                          min={0}
                          max={365}
                          style={{ width: 60 }}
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
                      <span style={{ fontSize: "12px", color: "#666" }}>
                        天
                      </span>
                    </div>
                  </div>
                </Form.Item>
              </Col>
            )}
          </Row>

          {!isSimpleMode && (
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="planned_completion_at" label="计划完成时间">
                  <DatePicker
                    style={{ width: "100%" }}
                    placeholder="选择计划完成时间"
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="actual_completion_at" label="实际完成时间">
                  <DatePicker
                    style={{ width: "100%" }}
                    placeholder="选择实际完成时间"
                  />
                </Form.Item>
              </Col>
            </Row>
          )}

          <Row gutter={16}>
            <Col span={isSimpleMode ? 12 : 8}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: "请选择状态" }]}
              >
                <Select placeholder="选择状态">
                  {Object.values(statuses).map((status) => (
                    <Option key={status} value={status}>
                      {getStatusText(status)}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={isSimpleMode ? 12 : 8}>
              <Form.Item
                name="product_update_status"
                label="是否更新产品"
                rules={[{ required: true, message: "请选择是否更新产品" }]}
              >
                <Select placeholder="选择更新状态">
                  {Object.values(productUpdateStatuses).map((status) => (
                    <Option key={status} value={status}>
                      {getProductUpdateStatusText(status)}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            {!isSimpleMode && (
              <Col span={8}>
                <Form.Item name="drawing_upload_status" label="是否上传图纸">
                  <Select placeholder="选择上传状态">
                    {Object.values(drawingUploadStatuses).map((status) => (
                      <Option key={status} value={status}>
                        {getDrawingUploadStatusText(status)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            )}
          </Row>

          {!isSimpleMode && (
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item name="images" label="图片列表">
                  <ImageListUploader max={10} />
                </Form.Item>
              </Col>
            </Row>
          )}
        </Form>
      </Drawer>
    );
  },
);

JobTaskForm.displayName = "JobTaskForm";
