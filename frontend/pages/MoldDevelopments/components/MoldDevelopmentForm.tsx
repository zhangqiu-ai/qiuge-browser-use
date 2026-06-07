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
  Tabs,
  Tag,
  Timeline,
  Typography,
} from "@/components/ui/antCompat";
import { MinusCircleOutlined, PlusOutlined } from "@/components/ui/antIconsCompat";
import dayjs from "dayjs";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { Project } from "../../../api/slice/project/types";
import {
  developmentHistoryActionLabels,
  developmentStageLabels,
  developmentStatusLabels,
} from "../../../common/constants/moldDevelopment";

const { TextArea } = Input;

interface MoldDevelopmentFormProps {
  visible: boolean;
  editingRecord: MoldDevelopment | null;
  form?: any;
  variant?: "drawer" | "embedded";
  molds: Mold[];
  projects: Project[];
  users: any[];
  developmentStages: Record<string, string>;
  developmentStatuses: Record<string, string>;
  onSubmit: (values: any) => Promise<void>;
}

const issueSeverityOptions = [
  { value: "low", label: "低" },
  { value: "medium", label: "中" },
  { value: "high", label: "高" },
];

const issueStatusOptions = [
  { value: "open", label: "待处理" },
  { value: "processing", label: "处理中" },
  { value: "resolved", label: "已解决" },
];

export const MoldDevelopmentForm = memo(
  ({
    visible,
    editingRecord,
    form: providedForm,
    variant = "embedded",
    molds,
    projects,
    users,
    developmentStages,
    developmentStatuses,
    onSubmit,
  }: MoldDevelopmentFormProps) => {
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
          issues: editingRecord.issues || [],
          attachments: editingRecord.attachments || [],
        });
      } else {
        form.resetFields();
        form.setFieldsValue({
          status: developmentStatuses.NOT_STARTED || "not_started",
          progress: 0,
          delay_days: 0,
          issues: [],
          attachments: [],
        });
      }
    }, [visible, editingRecord, form, developmentStatuses]);

    const handleSubmit = async (values: any) => {
      const payload = {
        ...values,
        project_id: values.project_id || null,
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
        issues: values.issues || [],
        attachments: values.attachments || [],
      };

      await onSubmit(payload);
    };

    const historyItems = useMemo(
      () =>
        (editingRecord?.history || []).map((item) => ({
          key: item.id,
          children: (
            <div style={{ display: "grid", gap: 4 }}>
              <Typography.Text strong>
                {developmentHistoryActionLabels[item.action] || item.summary}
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
      [editingRecord],
    );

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
                  {editingRecord?.development_number ? (
                    <div
                      style={{ display: "flex", gap: 8, alignItems: "center" }}
                    >
                      <Typography.Text type="secondary">
                        开发单号
                      </Typography.Text>
                      <Tag color="blue">{editingRecord.development_number}</Tag>
                    </div>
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
                      <Form.Item name="project_id" label="项目">
                        <Select
                          allowClear
                          placeholder="可选关联项目"
                          showSearch
                          optionFilterProp="label"
                          options={projects.map((project) => ({
                            value: project.id,
                            label: `${project.project_number} ${project.name}`,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col span={8}>
                      <Form.Item
                        name="stage"
                        label="开发阶段"
                        rules={[{ required: true, message: "请选择开发阶段" }]}
                      >
                        <Select
                          placeholder="选择阶段"
                          options={Object.values(developmentStages).map(
                            (value) => ({
                              value,
                              label: developmentStageLabels[value] || value,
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
                          placeholder="选择状态"
                          options={Object.values(developmentStatuses).map(
                            (value) => ({
                              value,
                              label: developmentStatusLabels[value] || value,
                            }),
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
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
                  </Row>
                  <Row gutter={12}>
                    <Col span={8}>
                      <Form.Item name="progress" label="进度">
                        <InputNumber
                          min={0}
                          max={100}
                          addonAfter="%"
                          style={{ width: "100%" }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item name="delay_days" label="延期天数">
                        <InputNumber style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item name="notes" label="说明">
                        <Input placeholder="补充说明" />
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
                </div>
              ),
            },
            {
              key: "process",
              label: "过程记录",
              children: (
                <div style={{ display: "grid", gap: 16 }}>
                  <Form.List name="issues">
                    {(fields, { add, remove }) => (
                      <div style={{ display: "grid", gap: 12 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Typography.Text strong>问题记录</Typography.Text>
                          <Button
                            icon={<PlusOutlined />}
                            onClick={() =>
                              add({ severity: "medium", status: "open" })
                            }
                          >
                            添加问题
                          </Button>
                        </div>
                        {fields.length === 0 ? (
                          <Typography.Text
                            style={{ color: "var(--text-muted)" }}
                          >
                            暂无问题记录
                          </Typography.Text>
                        ) : null}
                        {fields.map((field) => (
                          <div
                            key={field.key}
                            style={{
                              padding: 12,
                              border: "1px solid var(--border-default)",
                              borderRadius: 16,
                              background: "var(--surface-2)",
                            }}
                          >
                            <Row gutter={12}>
                              <Col span={10}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "description"]}
                                  label="问题描述"
                                  rules={[
                                    {
                                      required: true,
                                      message: "请输入问题描述",
                                    },
                                  ]}
                                >
                                  <Input placeholder="例如：试模尺寸偏差" />
                                </Form.Item>
                              </Col>
                              <Col span={5}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "severity"]}
                                  label="严重度"
                                >
                                  <Select options={issueSeverityOptions} />
                                </Form.Item>
                              </Col>
                              <Col span={5}>
                                <Form.Item
                                  {...field}
                                  name={[field.name, "status"]}
                                  label="处理状态"
                                >
                                  <Select options={issueStatusOptions} />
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
                              name={[field.name, "solution"]}
                              label="解决方案"
                              style={{ marginBottom: 0 }}
                            >
                              <TextArea
                                rows={3}
                                placeholder="记录处理措施和结果"
                              />
                            </Form.Item>
                          </div>
                        ))}
                      </div>
                    )}
                  </Form.List>

                  <Form.List name="attachments">
                    {(fields, { add, remove }) => (
                      <div style={{ display: "grid", gap: 12 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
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
                        {fields.length === 0 ? (
                          <Typography.Text
                            style={{ color: "var(--text-muted)" }}
                          >
                            暂无附件
                          </Typography.Text>
                        ) : null}
                        {fields.map((field) => (
                          <Row key={field.key} gutter={12} align="bottom">
                            <Col span={8}>
                              <Form.Item
                                {...field}
                                name={[field.name, "name"]}
                                label="名称"
                                rules={[
                                  { required: true, message: "请输入附件名称" },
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
                                  { required: true, message: "请输入附件链接" },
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
                </div>
              ),
            },
            {
              key: "history",
              label: "流程历史",
              children: editingRecord ? (
                historyItems.length > 0 ? (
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

MoldDevelopmentForm.displayName = "MoldDevelopmentForm";
