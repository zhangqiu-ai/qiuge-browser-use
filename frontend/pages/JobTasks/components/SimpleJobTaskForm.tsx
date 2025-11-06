import { useEffect, memo } from "react";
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
} from "antd";
import {
  DeleteOutlined,
  AppstoreOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { JobTask } from "../../../api/slice/job-task/types";
import { ImageListUploader } from "../../../components/ImageListUploader";
import { TemplateSelector } from "./TemplateSelector";
import { CompletionTimeInput } from "./CompletionTimeInput";
import {
  getStatusText,
  getProductUpdateStatusText,
  getTaskTypeText,
} from "../utils/statusHelpers";

const { Option } = Select;
const { TextArea } = Input;

interface SimpleJobTaskFormProps {
  visible: boolean;
  editingRecord: JobTask | null;
  form: any;
  onClose: () => void;
  onFinish: (values: any) => void;
  statuses: Record<string, string>;
  productUpdateStatuses: Record<string, string>;
  taskTypes: Record<string, string>;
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
    taskTypes,
    onDelete,
    onSwitchToDetailed,
    availableParentTasks = [],
  }: SimpleJobTaskFormProps) => {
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
          task_type: "other", // 默认类型为其它
          parent_task_id: null,
        };
        form.setFieldsValue(defaultValues);
      }
    }, [visible, editingRecord, form]);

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
          <TemplateSelector
            form={form}
            editingRecord={editingRecord}
            simpleMode={true}
            visible={visible}
          />

          <div style={{ marginBottom: "8px" }}>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="title"
                  label="任务标题"
                  rules={[{ required: true, message: "请输入任务标题" }]}
                  style={{ marginBottom: "16px" }}
                >
                  <Input placeholder="请输入任务标题" size="middle" />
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
