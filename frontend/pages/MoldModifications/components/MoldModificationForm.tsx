import { useEffect } from "react";
import {
  Drawer,
  Form,
  Select,
  Row,
  Col,
  DatePicker,
  Input,
  InputNumber,
  Button,
  Space,
} from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { MoldModification } from "../../../api";
import { Mold } from "../../../api/slice/mold/types";
import dayjs from "dayjs";

const { Option } = Select;
const { TextArea } = Input;

interface MoldModificationFormProps {
  visible: boolean;
  editingRecord: MoldModification | null;
  form: any;
  onClose: () => void;
  onFinish: (values: any) => void;
  molds: Mold[];
  users: any[];
  onDelete?: (id: string) => void;
}

export const MoldModificationForm = ({
  visible,
  editingRecord,
  form,
  onClose,
  onFinish,
  molds,
  users,
  onDelete,
}: MoldModificationFormProps) => {
  useEffect(() => {
    if (visible && editingRecord) {
      const formData = {
        ...editingRecord,
        mold_id: editingRecord.mold_id,
        reason_type: editingRecord.reason_type,
        reason_description: editingRecord.reason_description,
        status: editingRecord.status,
        priority: editingRecord.priority,
        planned_start_date: editingRecord.planned_start_date
          ? dayjs(editingRecord.planned_start_date)
          : null,
        planned_end_date: editingRecord.planned_end_date
          ? dayjs(editingRecord.planned_end_date)
          : null,
        actual_start_date: editingRecord.actual_start_date
          ? dayjs(editingRecord.actual_start_date)
          : null,
        actual_end_date: editingRecord.actual_end_date
          ? dayjs(editingRecord.actual_end_date)
          : null,
        modification_cost: editingRecord.estimated_cost,
        assigned_to_id: editingRecord.assigned_to_id || null,
        notes: editingRecord.notes,
      };
      form.setFieldsValue(formData);
    } else if (visible && !editingRecord) {
      form.resetFields();
    }
  }, [visible, editingRecord, form]);

  // 改模原因类型中文映射
  const getReasonTypeText = (reasonType: string): string => {
    const reasonMap: Record<string, string> = {
      design_change: "设计变更",
      quality_issue: "质量问题",
      optimization: "优化改善",
      wear_repair: "磨损修复",
      customer_request: "客户要求",
      other: "其他原因",
    };
    return reasonMap[reasonType] || reasonType;
  };

  // 状态中文映射
  const getStatusText = (status: string): string => {
    const statusMap: Record<string, string> = {
      pending: "待处理",
      approved: "已批准",
      in_progress: "进行中",
      completed: "已完成",
      cancelled: "已取消",
      on_hold: "暂停",
    };
    return statusMap[status] || status;
  };

  // 优先级中文映射
  const getPriorityText = (priority: number): string => {
    const priorityMap: Record<number, string> = {
      0: "低",
      1: "中",
      2: "高",
      3: "紧急",
    };
    return priorityMap[priority] || priority.toString();
  };

  const reasonTypes = [
    "design_change",
    "quality_issue",
    "optimization",
    "wear_repair",
    "customer_request",
    "other",
  ];

  const statuses = [
    "pending",
    "approved",
    "in_progress",
    "completed",
    "cancelled",
    "on_hold",
  ];

  const priorities = [0, 1, 2, 3];

  const handleDelete = () => {
    if (editingRecord && onDelete) {
      onDelete(editingRecord.id);
    }
  };

  return (
    <Drawer
      title={editingRecord ? "编辑改模记录" : "新建改模记录"}
      width={720}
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
          <Button onClick={() => form.submit()} type="primary">
            提交
          </Button>
        </Space>
      }
    >
      <Form layout="vertical" form={form} onFinish={onFinish}>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="mold_id"
              label="模具"
              rules={[{ required: true, message: "请选择模具" }]}
            >
              <Select placeholder="请选择模具">
                {molds.map((mold) => (
                  <Option key={mold.id} value={mold.id}>
                    {mold.mold_name} ({mold.mold_number})
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="reason_type"
              label="改模原因类型"
              rules={[{ required: true, message: "请选择改模原因类型" }]}
            >
              <Select placeholder="请选择改模原因类型">
                {reasonTypes.map((type) => (
                  <Option key={type} value={type}>
                    {getReasonTypeText(type)}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="status"
              label="状态"
              rules={[{ required: true, message: "请选择状态" }]}
            >
              <Select placeholder="请选择状态">
                {statuses.map((status) => (
                  <Option key={status} value={status}>
                    {getStatusText(status)}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="priority"
              label="优先级"
              rules={[{ required: true, message: "请选择优先级" }]}
            >
              <Select placeholder="请选择优先级">
                {priorities.map((priority) => (
                  <Option key={priority} value={priority}>
                    {getPriorityText(priority)}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="modification_cost" label="改模成本">
              <InputNumber
                style={{ width: "100%" }}
                placeholder="请输入改模成本"
                min={0}
                precision={2}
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
          <Col span={12}>
            <Form.Item
              name="planned_start_date"
              label="计划开始日期"
              rules={[{ required: true, message: "请选择计划开始日期" }]}
            >
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="planned_end_date"
              label="计划结束日期"
              rules={[{ required: true, message: "请选择计划结束日期" }]}
            >
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="actual_start_date" label="实际开始日期">
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="actual_end_date" label="实际结束日期">
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={24}>
            <Form.Item
              name="reason_description"
              label="改模原因描述"
              rules={[{ required: true, message: "请输入具体的改模原因" }]}
            >
              <TextArea rows={4} placeholder="请详细描述改模原因" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={24}>
            <Form.Item name="notes" label="备注">
              <TextArea rows={4} placeholder="其他备注信息" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Drawer>
  );
};
