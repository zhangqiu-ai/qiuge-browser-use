import { memo, useEffect, useCallback } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Switch,
  InputNumber,
  Row,
  Col,
  Divider,
  Space,
  Button,
} from "antd";
import type { FormInstance } from "antd";
import dayjs from "dayjs";
import {
  RecurrencePatternPicker,
  type RecurrencePattern,
} from "./RecurrencePatternPicker";
import type {
  RecurringTask,
  CreateRecurringTaskRequest,
} from "../../../../api/slice/recurring-task/types";
import {
  useMoldsStore,
  useProductsStore,
  useUsersStore,
} from "../../../../stores";

const { TextArea } = Input;

// 优先级中文标签映射
const PRIORITY_LABELS: Record<string, string> = {
  low: "低",
  LOW: "低",
  medium: "中",
  MEDIUM: "中",
  high: "高",
  HIGH: "高",
  urgent: "紧急",
  URGENT: "紧急",
};

// 任务类型中文标签映射
const TASK_TYPE_LABELS: Record<string, string> = {
  mold_modification: "改模",
  MOLD_MODIFICATION: "改模",
  new_mold: "新模",
  NEW_MOLD: "新模",
  product: "产品",
  PRODUCT: "产品",
  other: "其他",
  OTHER: "其他",
};

interface RecurringTaskFormProps {
  visible: boolean;
  editingRecord: RecurringTask | null;
  form: FormInstance;
  onClose: () => void;
  onFinish: (values: CreateRecurringTaskRequest) => Promise<void>;
  onDelete?: (id: string) => void;
  taskTypes: Record<string, string>;
  priorities: Record<string, string>;
}

export const RecurringTaskForm = memo(
  ({
    visible,
    editingRecord,
    form,
    onClose,
    onFinish,
    onDelete,
    taskTypes,
    priorities,
  }: RecurringTaskFormProps) => {
    const { molds } = useMoldsStore();
    const { products } = useProductsStore();
    const { users } = useUsersStore();

    // 初始化表单
    useEffect(() => {
      if (visible) {
        if (editingRecord) {
          // 编辑模式：填充表单
          const pattern: RecurrencePattern = {
            recurrence_type: editingRecord.recurrence_type,
            recurrence_interval: editingRecord.recurrence_interval,
            recurrence_days: editingRecord.recurrence_days || [],
            recurrence_day_of_month: editingRecord.recurrence_day_of_month,
            recurrence_month: editingRecord.recurrence_month,
            countdown_seconds: editingRecord.countdown_seconds,
            time_of_day: editingRecord.time_of_day || "09:00",
            start_date: dayjs(editingRecord.start_date),
            end_type: editingRecord.end_date
              ? "date"
              : editingRecord.max_occurrences
                ? "count"
                : "never",
            end_date: editingRecord.end_date
              ? dayjs(editingRecord.end_date)
              : undefined,
            max_occurrences: editingRecord.max_occurrences,
          };

          form.setFieldsValue({
            title: editingRecord.title,
            description: editingRecord.description,
            task_content: editingRecord.task_content,
            recurrence_pattern: pattern,
            enable_popup_reminder: editingRecord.enable_popup_reminder,
            reminder_before_minutes: editingRecord.reminder_before_minutes,
            task_type: editingRecord.task_type,
            priority: editingRecord.priority,
            mold_id: editingRecord.mold_id,
            product_id: editingRecord.product_id,
            assigned_to_id: editingRecord.assigned_to_id,
            handover_user_id: editingRecord.handover_user_id,
            estimated_duration: editingRecord.estimated_duration,
            notes: editingRecord.notes,
          });
        } else {
          // 新建模式：重置表单
          form.resetFields();
          form.setFieldsValue({
            recurrence_pattern: {
              recurrence_type: "daily",
              recurrence_interval: 1,
              recurrence_days: [],
              time_of_day: "09:00",
              start_date: dayjs(),
              end_type: "never",
            },
            enable_popup_reminder: false,
            reminder_before_minutes: 0,
            task_type: "other",
            priority: "medium",
          });
        }
      }
    }, [visible, editingRecord, form]);

    const handleSubmit = useCallback(async () => {
      try {
        const values = await form.validateFields();
        const pattern = values.recurrence_pattern as RecurrencePattern;

        const requestData: CreateRecurringTaskRequest = {
          title: values.title,
          description: values.description,
          task_content: values.task_content,

          recurrence_type: pattern.recurrence_type,
          recurrence_interval: pattern.recurrence_interval,
          recurrence_days: pattern.recurrence_days,
          recurrence_day_of_month: pattern.recurrence_day_of_month,
          recurrence_month: pattern.recurrence_month,
          countdown_seconds: pattern.countdown_seconds,
          time_of_day: pattern.time_of_day,
          start_date: pattern.start_date.toISOString(),
          end_date:
            pattern.end_type === "date" && pattern.end_date
              ? pattern.end_date.toISOString()
              : undefined,
          max_occurrences:
            pattern.end_type === "count" ? pattern.max_occurrences : undefined,

          enable_popup_reminder: values.enable_popup_reminder,
          reminder_before_minutes: values.reminder_before_minutes,

          task_type: values.task_type,
          priority: values.priority,
          mold_id: values.mold_id,
          product_id: values.product_id,
          assigned_to_id: values.assigned_to_id,
          handover_user_id: values.handover_user_id,
          estimated_duration: values.estimated_duration,
          notes: values.notes,
        };

        await onFinish(requestData);
      } catch (error) {
        console.error("Form validation failed:", error);
      }
    }, [form, onFinish]);

    const handleDelete = useCallback(() => {
      if (editingRecord && onDelete) {
        Modal.confirm({
          title: "确认删除",
          content: "确定要删除这个循环任务吗？此操作无法撤销。",
          okText: "删除",
          okType: "danger",
          cancelText: "取消",
          onOk: () => onDelete(editingRecord.id),
        });
      }
    }, [editingRecord, onDelete]);

    return (
      <Modal
        title={editingRecord ? "编辑循环任务" : "新建循环任务"}
        open={visible}
        onCancel={onClose}
        width={720}
        footer={
          <Space>
            {editingRecord && onDelete && (
              <Button danger onClick={handleDelete}>
                删除
              </Button>
            )}
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" onClick={handleSubmit}>
              {editingRecord ? "保存" : "创建"}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" autoComplete="off">
          {/* 基础信息 */}
          <Divider orientation="left" plain>
            基础信息
          </Divider>

          <Form.Item
            name="title"
            label="任务标题"
            rules={[{ required: true, message: "请输入任务标题" }]}
          >
            <Input placeholder="请输入任务标题" maxLength={100} />
          </Form.Item>

          <Form.Item name="description" label="任务描述">
            <TextArea
              placeholder="请输入任务描述"
              rows={2}
              maxLength={500}
              showCount
            />
          </Form.Item>

          <Form.Item
            name="task_content"
            label="任务内容"
            rules={[{ required: true, message: "请输入任务内容" }]}
          >
            <TextArea
              placeholder="请输入详细的任务内容"
              rows={3}
              maxLength={2000}
              showCount
            />
          </Form.Item>

          {/* 循环规则 */}
          <Divider orientation="left" plain>
            循环规则
          </Divider>

          <Form.Item name="recurrence_pattern" noStyle>
            <RecurrencePatternPicker />
          </Form.Item>

          {/* 提醒设置 */}
          <Divider orientation="left" plain style={{ marginTop: 24 }}>
            提醒设置
          </Divider>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="enable_popup_reminder"
                label="弹窗提醒"
                valuePropName="checked"
              >
                <Switch checkedChildren="开" unCheckedChildren="关" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="reminder_before_minutes" label="提前提醒(分钟)">
                <InputNumber
                  min={0}
                  max={1440}
                  placeholder="0"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* 任务设置 */}
          <Divider orientation="left" plain>
            任务设置
          </Divider>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="task_type" label="任务类型">
                <Select
                  placeholder="选择任务类型"
                  options={Object.entries(taskTypes).map(([, value]) => ({
                    value,
                    label: TASK_TYPE_LABELS[value] || value,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="priority" label="优先级">
                <Select
                  placeholder="选择优先级"
                  options={Object.entries(priorities).map(([, value]) => ({
                    value,
                    label: PRIORITY_LABELS[value] || value,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="mold_id" label="关联模具">
                <Select
                  placeholder="选择模具"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={molds.map((m) => ({
                    value: m.id,
                    label: `${m.mold_number} - ${m.mold_name}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="product_id" label="关联产品">
                <Select
                  placeholder="选择产品"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={products.map((p) => ({
                    value: p.id,
                    label: `${p.product_number} - ${p.product_name}`,
                  }))}
                />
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
                  optionFilterProp="label"
                  options={users.map((u) => ({
                    value: u.id,
                    label: u.nickname || u.username || u.email,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="handover_user_id" label="交接人">
                <Select
                  placeholder="选择交接人"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={users.map((u) => ({
                    value: u.id,
                    label: u.nickname || u.username || u.email,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="estimated_duration" label="预估时长(分钟)">
                <InputNumber
                  min={1}
                  max={9999}
                  placeholder="分钟"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="auto_accept"
                label="自动接受"
                valuePropName="checked"
              >
                <Switch checkedChildren="是" unCheckedChildren="否" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="auto_create_job_task"
                label="自动创建任务"
                valuePropName="checked"
              >
                <Switch checkedChildren="是" unCheckedChildren="否" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="备注">
            <TextArea placeholder="备注信息" rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    );
  },
);

RecurringTaskForm.displayName = "RecurringTaskForm";
