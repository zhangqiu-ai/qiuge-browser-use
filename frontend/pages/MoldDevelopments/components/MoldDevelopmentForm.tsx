import { memo, useEffect } from "react";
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
  InputNumber,
  Modal,
  message,
  Tabs,
} from "antd";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import dayjs from "dayjs";

const { Option } = Select;
const { confirm } = Modal;
const { TabPane } = Tabs;
const { TextArea } = Input;

interface MoldDevelopmentFormProps {
  visible: boolean;
  editingRecord: MoldDevelopment | null;
  molds: any[];
  users: any[];
  developmentStages: Record<string, string>;
  developmentStatuses: Record<string, string>;
  onClose: () => void;
  onSubmit: (values: any) => Promise<void>;
  onDelete?: (id: string) => void;
}

export const MoldDevelopmentForm = memo(
  ({
    visible,
    editingRecord,
    molds,
    users,
    developmentStages,
    developmentStatuses,
    onClose,
    onSubmit,
    onDelete,
  }: MoldDevelopmentFormProps) => {
    const [form] = Form.useForm();

    // 开发阶段中文映射
    const getStageText = (key: string): string => {
      const stageMap: Record<string, string> = {
        design: "设计阶段",
        design_review: "设计评审",
        material_preparation: "材料准备",
        rough_machining: "粗加工",
        fine_machining: "精加工",
        heat_treatment: "热处理",
        assembly: "装配",
        trial_preparation: "试模准备",
        trial: "试模",
        modification: "修改",
        acceptance: "验收",
      };
      return stageMap[key] || key;
    };

    // 状态中文映射
    const getStatusText = (key: string): string => {
      const statusMap: Record<string, string> = {
        not_started: "未开始",
        in_progress: "进行中",
        delayed: "延期",
        blocked: "阻塞",
        completed: "已完成",
      };
      return statusMap[key] || key;
    };

    useEffect(() => {
      if (visible) {
        if (editingRecord) {
          const formData = {
            ...editingRecord,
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
          };
          form.setFieldsValue(formData);
        } else {
          form.resetFields();
        }
      }
    }, [visible, editingRecord, form]);

    const handleClose = () => {
      form.resetFields();
      onClose();
    };

    const onFinish = async (values: any) => {
      try {
        const transformedValues = {
          ...values,
          planned_start_date: values.planned_start_date?.toISOString(),
          planned_end_date: values.planned_end_date?.toISOString(),
          actual_start_date: values.actual_start_date?.toISOString(),
          actual_end_date: values.actual_end_date?.toISOString(),
        };

        await onSubmit(transformedValues);
        handleClose();
        message.success(
          editingRecord ? "开发记录更新成功" : "开发记录创建成功",
        );
      } catch (e) {
        message.error("操作失败，请重试");
      }
    };

    // 删除开发记录
    const handleDelete = () => {
      if (editingRecord && onDelete) {
        confirm({
          title: "确定要删除此开发记录吗？",
          content: "此操作无法撤销。",
          onOk: async () => {
            onDelete(editingRecord.id);
            handleClose();
          },
        });
      }
    };

    return (
      <Drawer
        title={editingRecord ? "编辑开发记录" : "创建开发记录"}
        width={720}
        onClose={handleClose}
        open={visible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={handleClose}>取消</Button>
            {editingRecord && onDelete && (
              <Button danger onClick={handleDelete}>
                删除
              </Button>
            )}
            <Button onClick={() => form.submit()} type="primary">
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Tabs defaultActiveKey="1">
            <TabPane tab="基本信息" key="1">
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item
                    name="mold_id"
                    label="模具"
                    rules={[{ required: true, message: "请选择模具" }]}
                  >
                    <Select
                      placeholder="请选择模具"
                      showSearch
                      optionFilterProp="children"
                      disabled={!!editingRecord}
                    >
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
                    name="stage"
                    label="开发阶段"
                    rules={[{ required: true, message: "请选择开发阶段" }]}
                  >
                    <Select placeholder="选择开发阶段">
                      {Object.entries(developmentStages).map(([key, value]) => (
                        <Option key={key} value={value}>
                          {getStageText(value)}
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
                    <Select placeholder="选择状态">
                      {Object.entries(developmentStatuses).map(
                        ([key, value]) => (
                          <Option key={key} value={value}>
                            {getStatusText(value)}
                          </Option>
                        ),
                      )}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="progress" label="进度百分比">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="0-100"
                      min={0}
                      max={100}
                      addonAfter="%"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="delay_days" label="延期天数">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="延期天数（负数表示提前）"
                      addonAfter="天"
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
            </TabPane>

            <TabPane tab="时间规划" key="2">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="planned_start_date" label="计划开始日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择计划开始日期"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="planned_end_date" label="计划结束日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择计划结束日期"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="actual_start_date" label="实际开始日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择实际开始日期"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="actual_end_date" label="实际结束日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择实际结束日期"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </TabPane>

            <TabPane tab="备注信息" key="3">
              <Form.Item name="notes" label="备注">
                <TextArea rows={6} placeholder="请输入开发过程中的备注信息" />
              </Form.Item>
            </TabPane>
          </Tabs>
        </Form>
      </Drawer>
    );
  },
);

MoldDevelopmentForm.displayName = "MoldDevelopmentForm";
