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
  Typography,
} from "antd";
import {
  DeleteOutlined,
  AppstoreOutlined,
  FileTextOutlined,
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
import {
  getStatusText,
  getProductUpdateStatusText,
  getDrawingUploadStatusText,
  getPriorityText,
  getTaskTypeText,
} from "../utils/statusHelpers";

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
  taskTypes: Record<string, string>;
  onDelete?: (id: string) => void;
  availableParentTasks?: JobTask[]; // 可选的父任务列表
  isSimpleMode?: boolean; // 是否为简单模式
  onModeChange?: (isSimple: boolean) => void; // 模式切换回调
  onRefreshUsers?: () => void;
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
    taskTypes,
    onDelete,
    availableParentTasks = [],
    isSimpleMode = true,
    onModeChange,
    onRefreshUsers,
  }: JobTaskFormProps) => {
    const [currentParentTaskId, setCurrentParentTaskId] = useState<
      string | null
    >(null);
    const [moldNumber, setMoldNumber] = useState<string>("");

    useEffect(() => {
      if (visible && editingRecord) {
        const formData = {
          ...editingRecord,
          task_type: editingRecord.task_type || "other",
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
        setMoldNumber("");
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
        // 新建任务时重置所有状态和表单
        form.resetFields();
        // 确保新建时父任务字段为null
        form.setFieldsValue({ parent_task_id: null });
        setMoldNumber("");
      } else if (!visible) {
        // 表单关闭时清除所有状态
        setMoldNumber("");
      }
    }, [visible, editingRecord, form]);

    const handleDelete = () => {
      if (editingRecord && onDelete) {
        onDelete(editingRecord.id);
      }
    };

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
      // 自动设置任务类型
      if (template) {
        const taskType = getTaskTypeFromTemplate(template);
        form.setFieldsValue({ task_type: taskType });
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
            // 添加模具编号前缀到标题
            const titleWithPrefix = moldNumber.trim()
              ? `[${moldNumber.trim()}] ${values.title}`
              : values.title;
            onFinish({ ...values, title: titleWithPrefix });
          }}
        >
          <TemplateSelector
            form={form}
            editingRecord={editingRecord}
            simpleMode={isSimpleMode}
            visible={visible}
            onTemplateSelected={handleTemplateSelected}
          />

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
                  <Form.Item name="handover_user_id" label="交接人">
                    <Select
                      placeholder="选择交接人"
                      allowClear
                      showSearch
                      optionFilterProp="children"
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
            <Col span={12}>
              <Form.Item
                label="模具编号"
                tooltip="选填，输入后将自动添加到任务标题前缀"
              >
                <Input
                  placeholder="如：A1234"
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
            {!isSimpleMode && (
              <Col span={12}>
                <Form.Item name="task_type" label="任务类型">
                  <Select placeholder="选择任务类型" defaultValue="other">
                    {Object.values(taskTypes).map((type) => (
                      <Option key={type} value={type}>
                        {getTaskTypeText(type)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            )}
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
                <CompletionTimeInput form={form} simpleMode={false} />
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
