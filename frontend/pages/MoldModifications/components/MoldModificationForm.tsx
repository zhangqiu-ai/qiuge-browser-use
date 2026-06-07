import { memo, useEffect, useMemo } from "react";
import {
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Switch,
  Tabs,
  Timeline,
  Typography,
} from "@/components/ui/antCompat";
import { MinusCircleOutlined, PlusOutlined } from "@/components/ui/antIconsCompat";
import dayjs from "dayjs";
import type { MoldModification } from "../../../api";
import type { Mold } from "../../../api/slice/mold/types";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import type { Position } from "../../../api/slice/position/types";
import { developmentStatusLabels } from "../../../common/constants/moldDevelopment";
import {
  modificationHistoryActionLabels,
  modificationPriorityLabels,
  modificationReasonLabels,
  modificationStatusLabels,
} from "../../../common/constants/moldModification";

const { TextArea } = Input;

interface MoldModificationFormProps {
  visible: boolean;
  editingRecord: MoldModification | null;
  form?: any;
  variant?: "drawer" | "embedded";
  molds: Mold[];
  developments: MoldDevelopment[];
  users: any[];
  positions: Position[];
  statusOptions: Record<string, string>;
  reasonTypeOptions: Record<string, string>;
  onSubmit: (values: any) => Promise<void>;
}

export const MoldModificationForm = memo(
  ({
    visible,
    editingRecord,
    form: providedForm,
    variant = "embedded",
    molds,
    developments,
    users,
    positions,
    statusOptions,
    reasonTypeOptions,
    onSubmit,
  }: MoldModificationFormProps) => {
    const [innerForm] = Form.useForm();
    const form = providedForm || innerForm;
    const isEmbedded = variant === "embedded";

    useEffect(() => {
      if (!visible) return;
      if (editingRecord) {
        form.setFieldsValue({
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
          modification_details: editingRecord.modification_details || [],
          attachments: editingRecord.attachments || [],
          assignees: editingRecord.assignees || [],
          verification_result: editingRecord.verification_result?.summary || "",
        });
      } else {
        form.resetFields();
        form.setFieldsValue({
          status: "pending",
          priority: 1,
          modification_details: [],
          attachments: [],
          assignees: [],
        });
      }
    }, [visible, editingRecord, form]);

    const historyItems = useMemo(
      () =>
        (editingRecord?.history || []).map((item) => ({
          key: item.id,
          children: (
            <div style={{ display: "grid", gap: 4 }}>
              <Typography.Text strong>
                {modificationHistoryActionLabels[item.action] || item.summary}
              </Typography.Text>
              <Typography.Text style={{ color: "var(--text-secondary)" }}>
                {item.summary}
              </Typography.Text>
              <Typography.Text
                style={{ color: "var(--text-muted)", fontSize: 12 }}
              >
                {dayjs(item.created_at).format("YYYY-MM-DD HH:mm")}
              </Typography.Text>
            </div>
          ),
        })),
      [editingRecord?.history],
    );

    const handleSubmit = async (values: any) => {
      const payload = {
        ...values,
        development_id: values.development_id || null,
        assigned_to_id: values.assigned_to_id || null,
        planned_start_date: values.planned_start_date
          ? values.planned_start_date.toISOString()
          : null,
        planned_end_date: values.planned_end_date
          ? values.planned_end_date.toISOString()
          : null,
        actual_start_date: values.actual_start_date
          ? values.actual_start_date.toISOString()
          : null,
        actual_end_date: values.actual_end_date
          ? values.actual_end_date.toISOString()
          : null,
        modification_details: values.modification_details || [],
        attachments: values.attachments || [],
        verification_result: values.verification_result
          ? { summary: values.verification_result }
          : null,
        assignees: values.assignees || [],
      };

      await onSubmit(payload);
    };

    const formContent = (
      <Form layout="vertical" form={form} onFinish={handleSubmit}>
        <Tabs
          defaultActiveKey="basic"
          items={[
            {
              key: "basic",
              label: "基本信息",
              children: (
                <div style={{ display: "grid", gap: 12 }}>
                  {editingRecord?.modification_number ? (
                    <Typography.Text type="secondary">
                      改模单号：{editingRecord.modification_number}
                    </Typography.Text>
                  ) : null}
                  <Row gutter={12}>
                    <Col span={12}>
                      <Form.Item
                        name="mold_id"
                        label="模具"
                        rules={[{ required: true, message: "请选择模具" }]}
                      >
                        <Select
                          placeholder="选择模具"
                          showSearch
                          optionFilterProp="label"
                          options={molds.map((mold) => ({
                            value: mold.id,
                            label: `${mold.mold_number} ${mold.mold_name}`,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item name="development_id" label="关联开发单">
                        <Select
                          allowClear
                          placeholder="可选关联开发单"
                          showSearch
                          optionFilterProp="label"
                          options={developments.map((item) => ({
                            value: item.id,
                            label: `${item.development_number} ${
                              developmentStatusLabels[item.status] ||
                              item.status
                            }`,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col span={8}>
                      <Form.Item
                        name="reason_type"
                        label="修模原因"
                        rules={[{ required: true, message: "请选择修模原因" }]}
                      >
                        <Select
                          options={Object.entries(reasonTypeOptions).map(
                            ([, value]) => ({
                              value,
                              label: modificationReasonLabels[value] || value,
                            }),
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item
                        name="status"
                        label="状态"
                        rules={[{ required: true, message: "请选择状态" }]}
                      >
                        <Select
                          options={Object.entries(statusOptions).map(
                            ([, value]) => ({
                              value,
                              label: modificationStatusLabels[value] || value,
                            }),
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item name="priority" label="优先级">
                        <Select
                          options={Object.entries(
                            modificationPriorityLabels,
                          ).map(([value, label]) => ({
                            value: Number(value),
                            label,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col span={12}>
                      <Form.Item name="assigned_to_id" label="负责人">
                        <Select
                          allowClear
                          placeholder="选择负责人"
                          showSearch
                          optionFilterProp="label"
                          options={users.map((user) => ({
                            value: user.id,
                            label:
                              user.nickname || user.username || user.full_name,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item name="estimated_cost" label="预估成本">
                        <InputNumber
                          min={0}
                          precision={2}
                          style={{ width: "100%" }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item name="actual_cost" label="实际成本">
                        <InputNumber
                          min={0}
                          precision={2}
                          style={{ width: "100%" }}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col span={12}>
                      <Form.Item name="planned_start_date" label="计划开始时间">
                        <DatePicker
                          showTime
                          style={{ width: "100%" }}
                          format="YYYY-MM-DD HH:mm"
                        />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item name="planned_end_date" label="计划完成时间">
                        <DatePicker
                          showTime
                          style={{ width: "100%" }}
                          format="YYYY-MM-DD HH:mm"
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col span={12}>
                      <Form.Item name="actual_start_date" label="实际开始时间">
                        <DatePicker
                          showTime
                          style={{ width: "100%" }}
                          format="YYYY-MM-DD HH:mm"
                        />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item name="actual_end_date" label="实际完成时间">
                        <DatePicker
                          showTime
                          style={{ width: "100%" }}
                          format="YYYY-MM-DD HH:mm"
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Form.Item
                    name="reason_description"
                    label="原因说明"
                    rules={[{ required: true, message: "请输入原因说明" }]}
                  >
                    <TextArea rows={3} placeholder="说明修模背景和触发原因" />
                  </Form.Item>
                  <Form.Item name="notes" label="备注">
                    <TextArea rows={3} placeholder="补充备注" />
                  </Form.Item>
                </div>
              ),
            },
            {
              key: "proposal",
              label: "修模方案",
              children: (
                <div style={{ display: "grid", gap: 16 }}>
                  <Form.List name="modification_details">
                    {(fields, { add, remove }) => (
                      <div style={{ display: "grid", gap: 12 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
                          <Typography.Text strong>修模内容</Typography.Text>
                          <Button
                            icon={<PlusOutlined />}
                            onClick={() => add({ title: "", description: "" })}
                          >
                            添加内容
                          </Button>
                        </div>
                        {fields.map((field) => (
                          <div
                            key={field.key}
                            style={{
                              padding: 12,
                              borderRadius: 16,
                              border: "1px solid var(--border-default)",
                              background: "var(--surface-2)",
                            }}
                          >
                            <Row gutter={12}>
                              <Col span={10}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "title"]}
                                  label="标题"
                                  rules={[
                                    { required: true, message: "请输入标题" },
                                  ]}
                                >
                                  <Input placeholder="例如：重新开排气槽" />
                                </Form.Item>
                              </Col>
                              <Col span={10}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "owner"]}
                                  label="执行角色"
                                >
                                  <Input placeholder="例如：钳工" />
                                </Form.Item>
                              </Col>
                              <Col
                                span={4}
                                style={{
                                  display: "flex",
                                  alignItems: "flex-end",
                                  justifyContent: "flex-end",
                                }}
                              >
                                <Button
                                  danger
                                  icon={<MinusCircleOutlined />}
                                  onClick={() => remove(field.name)}
                                />
                              </Col>
                            </Row>
                            <Form.Item
                              {...field}
                              name={[field.name, "description"]}
                              label="描述"
                              rules={[
                                { required: true, message: "请输入内容描述" },
                              ]}
                              style={{ marginBottom: 0 }}
                            >
                              <TextArea
                                rows={3}
                                placeholder="记录修模动作和期望结果"
                              />
                            </Form.Item>
                          </div>
                        ))}
                      </div>
                    )}
                  </Form.List>
                  <Form.Item name="technical_requirements" label="技术要求">
                    <TextArea rows={3} placeholder="技术要求" />
                  </Form.Item>
                  <Form.Item name="quality_standards" label="质量标准">
                    <TextArea rows={3} placeholder="质量标准" />
                  </Form.Item>
                </div>
              ),
            },
            {
              key: "execution",
              label: "执行与验证",
              children: (
                <div style={{ display: "grid", gap: 16 }}>
                  <Form.Item name="verification_method" label="验证方式">
                    <Input placeholder="例如：试模 / 尺寸复测" />
                  </Form.Item>
                  <Form.Item name="verification_result" label="验证结果">
                    <TextArea rows={3} placeholder="验证结果摘要" />
                  </Form.Item>
                  <Form.List name="attachments">
                    {(fields, { add, remove }) => (
                      <div style={{ display: "grid", gap: 12 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
                          <Typography.Text strong>附件</Typography.Text>
                          <Button
                            icon={<PlusOutlined />}
                            onClick={() => add({ name: "", url: "" })}
                          >
                            添加附件
                          </Button>
                        </div>
                        {fields.map((field) => (
                          <Row key={field.key} gutter={12} align="bottom">
                            <Col span={8}>
                              <Form.Item
                                {...field}
                                name={[field.name, "name"]}
                                label="名称"
                                rules={[
                                  { required: true, message: "请输入名称" },
                                ]}
                              >
                                <Input placeholder="附件名称" />
                              </Form.Item>
                            </Col>
                            <Col span={10}>
                              <Form.Item
                                {...field}
                                name={[field.name, "url"]}
                                label="链接"
                                rules={[
                                  { required: true, message: "请输入链接" },
                                ]}
                              >
                                <Input placeholder="https://..." />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item
                                {...field}
                                name={[field.name, "type"]}
                                label="类型"
                              >
                                <Input placeholder="图纸/PDF" />
                              </Form.Item>
                            </Col>
                            <Col span={2}>
                              <Button
                                danger
                                icon={<MinusCircleOutlined />}
                                onClick={() => remove(field.name)}
                              />
                            </Col>
                          </Row>
                        ))}
                      </div>
                    )}
                  </Form.List>
                  <Form.List name="assignees">
                    {(fields, { add, remove }) => (
                      <div style={{ display: "grid", gap: 12 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
                          <Typography.Text strong>协作人</Typography.Text>
                          <Button
                            icon={<PlusOutlined />}
                            onClick={() => add({ is_primary: false })}
                          >
                            添加协作人
                          </Button>
                        </div>
                        {fields.map((field) => (
                          <div
                            key={field.key}
                            style={{
                              padding: 12,
                              borderRadius: 16,
                              border: "1px solid var(--border-default)",
                              background: "var(--surface-2)",
                            }}
                          >
                            <Row gutter={12}>
                              <Col span={9}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "user_id"]}
                                  label="人员"
                                  rules={[
                                    { required: true, message: "请选择人员" },
                                  ]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    options={users.map((user) => ({
                                      value: user.id,
                                      label:
                                        user.nickname ||
                                        user.username ||
                                        user.full_name,
                                    }))}
                                  />
                                </Form.Item>
                              </Col>
                              <Col span={7}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "position_id"]}
                                  label="岗位"
                                  rules={[
                                    { required: true, message: "请选择岗位" },
                                  ]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    options={positions.map((position) => ({
                                      value: position.id,
                                      label: position.name,
                                    }))}
                                  />
                                </Form.Item>
                              </Col>
                              <Col span={4}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "is_primary"]}
                                  label="主协作人"
                                  valuePropName="checked"
                                >
                                  <Switch />
                                </Form.Item>
                              </Col>
                              <Col
                                span={4}
                                style={{
                                  display: "flex",
                                  alignItems: "flex-end",
                                  justifyContent: "flex-end",
                                }}
                              >
                                <Button
                                  danger
                                  icon={<MinusCircleOutlined />}
                                  onClick={() => remove(field.name)}
                                />
                              </Col>
                            </Row>
                            <Form.Item
                              {...field}
                              name={[field.name, "notes"]}
                              label="备注"
                              style={{ marginBottom: 0 }}
                            >
                              <Input placeholder="协作说明" />
                            </Form.Item>
                          </div>
                        ))}
                      </div>
                    )}
                  </Form.List>
                </div>
              ),
            },
            {
              key: "history",
              label: "流程历史",
              children: editingRecord ? (
                historyItems.length ? (
                  <Timeline items={historyItems} />
                ) : (
                  <Typography.Text style={{ color: "var(--text-muted)" }}>
                    暂无流程历史
                  </Typography.Text>
                )
              ) : (
                <Typography.Text style={{ color: "var(--text-muted)" }}>
                  创建后可查看流程历史
                </Typography.Text>
              ),
            },
          ]}
        />
      </Form>
    );

    if (isEmbedded) {
      return formContent;
    }

    return formContent;
  },
);

MoldModificationForm.displayName = "MoldModificationForm";
