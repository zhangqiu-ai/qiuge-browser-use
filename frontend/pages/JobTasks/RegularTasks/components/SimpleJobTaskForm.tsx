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
  Checkbox,
  Card,
  Typography,
} from "antd";
import {
  DeleteOutlined,
  AppstoreOutlined,
  FileTextOutlined,
  BranchesOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { JobTask } from "../../../../api/slice/job-task/types";
import { ImageListUploader } from "../../../../components/ImageListUploader";
import { TemplateSelector } from "./TemplateSelector";
import { CompletionTimeInput } from "./CompletionTimeInput";
import {
  TaskTemplate,
  TEMPLATE_CATEGORIES,
} from "../../../../api/slice/task-template/types";
import { getJobTaskTemplates } from "../utils/templateInitializer";
import {
  getStatusText,
  getProductUpdateStatusText,
  getTaskTypeText,
} from "../utils/statusHelpers";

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
  taskTypes: Record<string, string>;
  users: any[]; // 用户列表
  onDelete?: (id: string) => void;
  onSwitchToDetailed?: () => void; // 切换到详细模式的回调
  availableParentTasks?: JobTask[]; // 可选的父任务列表
  onBatchCreate?: (mainTask: any, subTasks: TaskTemplate[]) => Promise<void>; // 批量创建回调
  onRefreshUsers?: () => void;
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
    taskTypes,
    users,
    onDelete,
    onSwitchToDetailed,
    availableParentTasks = [],
    onBatchCreate,
    onRefreshUsers,
  }: SimpleJobTaskFormProps) => {
    const [selectedTemplate, setSelectedTemplate] =
      useState<TaskTemplate | null>(null);
    const [subTaskTemplates, setSubTaskTemplates] = useState<TaskTemplate[]>(
      [],
    );
    const [selectedSubTasks, setSelectedSubTasks] = useState<string[]>([]);
    const [moldNumber, setMoldNumber] = useState<string>("");
    useEffect(() => {
      if (visible && editingRecord) {
        const formData = {
          title: editingRecord.title,
          task_content: editingRecord.task_content,
          task_type: editingRecord.task_type || "other",
          accepted_at: editingRecord.accepted_at
            ? dayjs(editingRecord.accepted_at)
            : null,
          status: editingRecord.status,
          product_update_status: editingRecord.product_update_status,
          assigned_to_id: editingRecord.assigned_to_id || null,
          images: editingRecord.images || [],
          parent_task_id: editingRecord.parent_task_id || null,
        };
        form.setFieldsValue(formData);
        setSelectedTemplate(null);
        setSubTaskTemplates([]);
        setSelectedSubTasks([]);
        setMoldNumber("");
      } else if (visible && !editingRecord) {
        // 新建任务时重置所有状态和表单
        form.resetFields();
        // 设置预设值
        const defaultValues = {
          accepted_at: dayjs(), // 当前时间
          status: "pending", // 等待中
          product_update_status: "pending", // 待更新
          task_type: "other", // 默认类型为其它
          parent_task_id: null,
        };
        form.setFieldsValue(defaultValues);
        // 清除所有状态
        setSelectedTemplate(null);
        setSubTaskTemplates([]);
        setSelectedSubTasks([]);
        setMoldNumber("");
      } else if (!visible) {
        // 表单关闭时清除所有状态
        setSelectedTemplate(null);
        setSubTaskTemplates([]);
        setSelectedSubTasks([]);
        setMoldNumber("");
      }
    }, [visible, editingRecord, form]);

    // 当模板选择变化时，加载子任务模板
    useEffect(() => {
      const loadSubTaskTemplates = async () => {
        if (selectedTemplate?.name === "新模设计") {
          try {
            const templates = await getJobTaskTemplates();
            // 筛选出模具设计类的模板（排除"新模设计"本身）
            const moldDesignTemplates = templates.filter(
              (t) =>
                t.category === TEMPLATE_CATEGORIES.MOLD_DESIGN &&
                t.name !== "新模设计",
            );
            setSubTaskTemplates(moldDesignTemplates);
          } catch (error) {
            console.error("加载子任务模板失败:", error);
          }
        } else {
          setSubTaskTemplates([]);
          setSelectedSubTasks([]);
        }
      };
      loadSubTaskTemplates();
    }, [selectedTemplate]);

    // 根据模板获取对应的任务类型
    const getTaskTypeFromTemplate = (template: TaskTemplate): string => {
      const templateName = template.name;
      const templateCategory = template.category;

      // 改模相关模板 → mold_modification
      if (templateName.includes("改模")) {
        return "mold_modification";
      }

      // 产品设计类模板 → product
      if (templateCategory === TEMPLATE_CATEGORIES.PRODUCT_DESIGN) {
        return "product";
      }

      // 模具设计类模板（新模设计等） → new_mold
      if (templateCategory === TEMPLATE_CATEGORIES.MOLD_DESIGN) {
        return "new_mold";
      }

      // 默认为其它
      return "other";
    };

    const handleTemplateSelected = (template: TaskTemplate | null) => {
      setSelectedTemplate(template);

      // 自动设置任务类型
      if (template) {
        const taskType = getTaskTypeFromTemplate(template);
        form.setFieldsValue({ task_type: taskType });
      }
    };

    const handleDelete = () => {
      if (editingRecord && onDelete) {
        onDelete(editingRecord.id);
      }
    };

    const handleFormFinish = async (values: any) => {
      // 添加模具编号前缀到标题
      const titleWithPrefix = moldNumber.trim()
        ? `[${moldNumber.trim()}] ${values.title}`
        : values.title;

      // 为简单模式设置默认值
      const simpleValues = {
        ...values,
        title: titleWithPrefix,
        priority: values.priority || "medium",
        drawing_upload_status: values.drawing_upload_status || "pending",
        images: values.images || [],
        moldNumber: moldNumber.trim(), // 传递模具编号给批量创建使用
      };

      // 如果选择了子任务且有批量创建回调
      if (selectedSubTasks.length > 0 && onBatchCreate) {
        const subTemplates = subTaskTemplates.filter((t) =>
          selectedSubTasks.includes(t.id),
        );
        await onBatchCreate(simpleValues, subTemplates);
      } else {
        // 普通单个任务创建
        onFinish(simpleValues);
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
        <Form layout="vertical" form={form} onFinish={handleFormFinish}>
          <TemplateSelector
            form={form}
            editingRecord={editingRecord}
            simpleMode={true}
            visible={visible}
            onTemplateSelected={handleTemplateSelected}
          />

          <div style={{ marginBottom: "8px" }}>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  label="模具编号"
                  tooltip="选填，输入后将自动添加到任务标题前缀（包括子任务）"
                  style={{ marginBottom: "16px" }}
                >
                  <Input
                    placeholder="如：A1234"
                    size="middle"
                    value={moldNumber}
                    onChange={(e) => setMoldNumber(e.target.value)}
                    prefix={
                      <span style={{ color: "#1890ff", fontWeight: "bold" }}>
                        #
                      </span>
                    }
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="task_type"
                  label="任务类型"
                  style={{ marginBottom: "16px" }}
                >
                  <Select
                    placeholder="选择任务类型"
                    defaultValue="other"
                    size="middle"
                  >
                    {Object.values(taskTypes).map((type) => (
                      <Option key={type} value={type}>
                        {getTaskTypeText(type)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="title"
                  label={
                    <span>
                      任务标题
                      {moldNumber.trim() && (
                        <Text
                          type="secondary"
                          style={{ fontSize: "12px", marginLeft: "8px" }}
                        >
                          （将自动添加前缀：[{moldNumber.trim()}]）
                        </Text>
                      )}
                    </span>
                  }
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
                <CompletionTimeInput form={form} simpleMode={true} />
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
              <Col span={12}>
                <Form.Item
                  name="assigned_to_id"
                  label="负责人"
                  style={{ marginBottom: "16px" }}
                >
                  <Select
                    placeholder="选择负责人（可选）"
                    allowClear
                    showSearch
                    optionFilterProp="children"
                    size="middle"
                    onDropdownVisibleChange={(open) => {
                      if (open && onRefreshUsers) {
                        onRefreshUsers();
                      }
                    }}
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

            {/* 子任务选项 - 仅在选择"新模设计"模板时显示 */}
            {!editingRecord && subTaskTemplates.length > 0 && (
              <Card
                size="small"
                style={{
                  marginBottom: 16,
                  backgroundColor: "#f0f9ff",
                  border: "1px solid #bae7ff",
                  borderRadius: "8px",
                }}
              >
                <div style={{ marginBottom: 12 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <BranchesOutlined
                        style={{ color: "#1890ff", fontSize: "16px" }}
                      />
                      <Text
                        strong
                        style={{ fontSize: "14px", color: "#2c3e50" }}
                      >
                        子任务选项
                      </Text>
                      <Text type="secondary" style={{ fontSize: "12px" }}>
                        （可选择多个子任务一次性创建）
                      </Text>
                    </div>
                    <Space size="small">
                      <Button
                        size="small"
                        type="link"
                        onClick={() => {
                          const allIds = subTaskTemplates.map((t) => t.id);
                          setSelectedSubTasks(allIds);
                        }}
                      >
                        全选
                      </Button>
                      <Button
                        size="small"
                        type="link"
                        onClick={() => setSelectedSubTasks([])}
                      >
                        反选
                      </Button>
                    </Space>
                  </div>
                </div>
                <Checkbox.Group
                  value={selectedSubTasks}
                  onChange={(values) => setSelectedSubTasks(values as string[])}
                  style={{ width: "100%" }}
                >
                  <Row gutter={[8, 8]}>
                    {subTaskTemplates.map((template) => (
                      <Col span={12} key={template.id}>
                        <Checkbox
                          value={template.id}
                          style={{ lineHeight: "32px" }}
                        >
                          {template.name}
                        </Checkbox>
                      </Col>
                    ))}
                  </Row>
                </Checkbox.Group>
                {selectedSubTasks.length > 0 && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: "1px dashed #91d5ff",
                    }}
                  >
                    <Text type="secondary" style={{ fontSize: "12px" }}>
                      已选择 {selectedSubTasks.length} 个子任务
                    </Text>
                  </div>
                )}
              </Card>
            )}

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
