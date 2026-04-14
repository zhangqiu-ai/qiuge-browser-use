import { memo, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Row,
  Col,
  Button,
  Space,
  DatePicker,
  Tabs,
  Tag,
  Card,
  Checkbox,
  Typography,
  Image,
} from "antd";
import {
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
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
  getDrawingUploadStatusText,
  getPriorityText,
  getTaskTypeText,
} from "../utils/statusHelpers";
import { getEnvironment } from "../../../../common/utils/slice/getEnvironment";
import { useAuthStore } from "../../../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../../../common/utils";
import {
  constrainedWorkspaceModalRootStyle,
  constrainedWorkspaceModalStyles,
  constrainedWorkspaceScrollAreaStyle,
} from "../../../../components/slice/modalViewport";

const { Option } = Select;
const { TextArea } = Input;
const { Text } = Typography;

export type JobTaskModalMode = "create" | "view" | "edit";

interface JobTaskFormProps {
  open: boolean;
  mode: JobTaskModalMode | null;
  task: JobTask | null;
  form: any;
  onClose: () => void;
  onFinish: (values: any) => Promise<void> | void;
  molds: any[];
  products: any[];
  users: any[];
  statuses: Record<string, string>;
  productUpdateStatuses: Record<string, string>;
  drawingUploadStatuses: Record<string, string>;
  priorities: Record<string, string>;
  taskTypes: Record<string, string>;
  onDelete?: (id: string) => void;
  onBatchCreate?: (mainTask: any, subTasks: TaskTemplate[]) => Promise<void>;
  availableParentTasks?: JobTask[];
  onRefreshUsers?: () => void;
  onRequestEdit?: () => void;
  onCancelEdit?: () => void;
}

const surfaceStyles = {
  backgroundColor: "var(--surface-2, #f8fafc)",
  border: "1px solid var(--border-default, #e5e7eb)",
  borderRadius: 18,
};

const renderEmptyValue = () => (
  <span style={{ color: "var(--text-muted, #94a3b8)" }}>未设置</span>
);

const ReadonlyField = ({
  label,
  value,
  span = 12,
}: {
  label: string;
  value: React.ReactNode;
  span?: number;
}) => (
  <Col xs={24} sm={span}>
    <div
      style={{
        ...surfaceStyles,
        padding: "14px 16px",
        minHeight: 88,
      }}
    >
      <div
        style={{
          color: "var(--text-secondary, #64748b)",
          fontSize: 12,
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <div
        style={{
          color: "var(--text-primary, #0f172a)",
          fontSize: 14,
          lineHeight: 1.6,
          wordBreak: "break-word",
        }}
      >
        {value || renderEmptyValue()}
      </div>
    </div>
  </Col>
);

const getStatusColor = (status: string): string => {
  const colorMap: Record<string, string> = {
    in_progress: "blue",
    pending: "orange",
    paused: "red",
    completed: "green",
    archived: "default",
    discarded: "default",
    other: "purple",
  };
  return colorMap[status] || "default";
};

const getPriorityColor = (priority: string): string => {
  const colorMap: Record<string, string> = {
    low: "default",
    medium: "blue",
    high: "orange",
    urgent: "red",
  };
  return colorMap[priority] || "default";
};

const formatDateTime = (value?: string | null, format = "YYYY-MM-DD HH:mm") =>
  value ? dayjs(value).format(format) : null;

export const JobTaskForm = memo(
  ({
    open,
    mode,
    task,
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
    onBatchCreate,
    availableParentTasks = [],
    onRefreshUsers,
    onRequestEdit,
    onCancelEdit,
  }: JobTaskFormProps) => {
    const [activeTab, setActiveTab] = useState("overview");
    const [selectedTemplate, setSelectedTemplate] =
      useState<TaskTemplate | null>(null);
    const [subTaskTemplates, setSubTaskTemplates] = useState<TaskTemplate[]>(
      [],
    );
    const [selectedSubTasks, setSelectedSubTasks] = useState<string[]>([]);
    const [moldNumber, setMoldNumber] = useState("");

    const tokenFromStore = useAuthStore((state) => state.token);
    const token =
      tokenFromStore ||
      (() => {
        try {
          const raw = localStorage.getItem("auth-storage");
          if (!raw) return "";
          const parsed = JSON.parse(raw);
          return parsed?.state?.token || "";
        } catch {
          return "";
        }
      })();

    const apiBaseUrl = useMemo(() => {
      const axiosBase = myAxios.defaults.baseURL;
      const envBase = getEnvironment.getUrl();
      const winBase =
        typeof window !== "undefined" ? window.location.origin : undefined;
      const base = axiosBase || envBase || winBase || "";
      return base.replace(/\/$/, "");
    }, []);

    const isCreate = mode === "create";
    const isView = mode === "view";
    const isEdit = mode === "edit";
    const isEditable = isCreate || isEdit;

    useEffect(() => {
      if (!open || !mode) {
        return;
      }

      setActiveTab("overview");
      setSelectedTemplate(null);
      setSubTaskTemplates([]);
      setSelectedSubTasks([]);
      setMoldNumber("");

      if (task) {
        form.setFieldsValue({
          ...task,
          task_type: task.task_type || "other",
          priority: task.priority || "medium",
          accepted_at: task.accepted_at ? dayjs(task.accepted_at) : null,
          required_completion_at: task.required_completion_at
            ? dayjs(task.required_completion_at)
            : null,
          planned_completion_at: task.planned_completion_at
            ? dayjs(task.planned_completion_at)
            : null,
          actual_completion_at: task.actual_completion_at
            ? dayjs(task.actual_completion_at)
            : null,
          parent_task_id: task.parent_task_id || null,
          images: task.images || [],
        });
        return;
      }

      form.resetFields();
      form.setFieldsValue({
        accepted_at: dayjs(),
        status: "pending",
        product_update_status: "pending",
        drawing_upload_status: "pending",
        task_type: "other",
        priority: "medium",
        parent_task_id: null,
        images: [],
      });
    }, [open, mode, task, form]);

    useEffect(() => {
      const loadSubTaskTemplates = async () => {
        if (!selectedTemplate || selectedTemplate.name !== "新模设计") {
          setSubTaskTemplates([]);
          setSelectedSubTasks([]);
          return;
        }

        try {
          const templates = await getJobTaskTemplates();
          const moldDesignTemplates = templates.filter(
            (item) =>
              item.category === TEMPLATE_CATEGORIES.MOLD_DESIGN &&
              item.name !== "新模设计",
          );
          setSubTaskTemplates(moldDesignTemplates);
        } catch (error) {
          console.error("加载子任务模板失败:", error);
          setSubTaskTemplates([]);
          setSelectedSubTasks([]);
        }
      };

      loadSubTaskTemplates();
    }, [selectedTemplate]);

    const getTaskTypeFromTemplate = (template: TaskTemplate): string => {
      if (template.name.includes("改模")) {
        return "mold_modification";
      }
      if (template.category === TEMPLATE_CATEGORIES.PRODUCT_DESIGN) {
        return "product";
      }
      if (template.category === TEMPLATE_CATEGORIES.MOLD_DESIGN) {
        return "new_mold";
      }
      return "other";
    };

    const handleTemplateSelected = (template: TaskTemplate | null) => {
      setSelectedTemplate(template);
      if (template) {
        form.setFieldsValue({ task_type: getTaskTypeFromTemplate(template) });
      }
    };

    const handleSubmit = async (values: any) => {
      const titleWithPrefix = moldNumber.trim()
        ? `[${moldNumber.trim()}] ${values.title}`
        : values.title;

      const normalizedValues = {
        ...values,
        title: titleWithPrefix,
        priority: values.priority || "medium",
        drawing_upload_status: values.drawing_upload_status || "pending",
        images: values.images || [],
        moldNumber: moldNumber.trim(),
      };

      if (isCreate && selectedSubTasks.length > 0 && onBatchCreate) {
        const selectedTemplates = subTaskTemplates.filter((item) =>
          selectedSubTasks.includes(item.id),
        );
        await onBatchCreate(normalizedValues, selectedTemplates);
        return;
      }

      await onFinish(normalizedValues);
    };

    const mold = task ? molds.find((item) => item.id === task.mold_id) : null;
    const product = task
      ? products.find((item) => item.id === task.product_id)
      : null;
    const assignedUser = task
      ? users.find((item) => item.id === task.assigned_to_id)
      : null;
    const handoverUser = task
      ? users.find((item) => item.id === task.handover_user_id)
      : null;

    const getImageSrc = (img: any) =>
      buildImageSrc({ img, apiBaseUrl, token: token || undefined });

    const renderImageGallery = (images?: JobTask["images"]) => {
      if (!images || images.length === 0) {
        return (
          <div
            style={{
              ...surfaceStyles,
              padding: "18px 16px",
              color: "var(--text-secondary, #64748b)",
            }}
          >
            暂无附件
          </div>
        );
      }

      const items = images
        .map((img) => {
          const src = getImageSrc(img);
          if (!src) return null;
          return { ...img, src };
        })
        .filter(Boolean) as Array<JobTask["images"][number] & { src: string }>;

      if (items.length === 0) {
        return renderEmptyValue();
      }

      return (
        <Image.PreviewGroup>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: 12,
            }}
          >
            {items.map((img, index) => (
              <div
                key={`${img.name}-${index}`}
                style={{
                  ...surfaceStyles,
                  padding: 10,
                }}
              >
                <Image
                  width="100%"
                  height={112}
                  src={img.src}
                  style={{ objectFit: "cover", borderRadius: 12 }}
                />
                <div
                  style={{
                    marginTop: 10,
                    fontSize: 12,
                    color: "var(--text-secondary, #64748b)",
                    lineHeight: 1.5,
                    wordBreak: "break-all",
                  }}
                >
                  <div>{img.name}</div>
                  <div>{`${(img.size / 1024).toFixed(1)}KB`}</div>
                </div>
              </div>
            ))}
          </div>
        </Image.PreviewGroup>
      );
    };

    const renderOverviewView = () => (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card
          bordered={false}
          bodyStyle={{ padding: 20 }}
          style={{
            ...surfaceStyles,
            backgroundColor: "var(--surface-1, #ffffff)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: "var(--text-primary, #0f172a)",
                  marginBottom: 8,
                }}
              >
                {task?.title || renderEmptyValue()}
              </div>
              <div
                style={{
                  color: "var(--text-secondary, #475569)",
                  lineHeight: 1.7,
                  whiteSpace: "pre-wrap",
                }}
              >
                {task?.task_content || renderEmptyValue()}
              </div>
            </div>
            <Space wrap>
              <Tag color={getStatusColor(task?.status || "")}>
                {getStatusText(task?.status || "")}
              </Tag>
              <Tag color={getPriorityColor(task?.priority || "")}>
                {getPriorityText(task?.priority || "")}
              </Tag>
            </Space>
          </div>
        </Card>

        <Row gutter={[16, 16]}>
          <ReadonlyField
            label="负责人"
            value={assignedUser?.nickname || assignedUser?.username || "未分配"}
          />
          <ReadonlyField
            label="要求完成时间"
            value={formatDateTime(task?.required_completion_at, "YYYY-MM-DD")}
          />
          <ReadonlyField
            label="接手时间"
            value={formatDateTime(task?.accepted_at)}
          />
          <ReadonlyField
            label="附件"
            value={`${task?.images?.length || 0} 个文件`}
          />
        </Row>

        <div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "var(--text-secondary, #64748b)",
              marginBottom: 10,
            }}
          >
            相关文件
          </div>
          {renderImageGallery(task?.images)}
        </div>
      </Space>
    );

    const renderBusinessView = () => (
      <Row gutter={[16, 16]}>
        <ReadonlyField
          label="模具"
          value={mold ? `${mold.mold_name} (${mold.mold_number})` : null}
        />
        <ReadonlyField
          label="产品"
          value={
            product
              ? `${product.product_name} (${product.product_number})`
              : null
          }
        />
        <ReadonlyField
          label="任务类型"
          value={getTaskTypeText(task?.task_type || "")}
        />
        <ReadonlyField
          label="是否更新产品"
          value={getProductUpdateStatusText(task?.product_update_status || "")}
        />
        <ReadonlyField
          label="是否上传图纸"
          value={getDrawingUploadStatusText(task?.drawing_upload_status || "")}
        />
      </Row>
    );

    const renderCollaborationView = () => (
      <Row gutter={[16, 16]}>
        <ReadonlyField
          label="父任务"
          value={
            task?.parent_task_id
              ? availableParentTasks.find(
                  (item) => item.id === task.parent_task_id,
                )?.title || task.parent_task_id
              : null
          }
        />
        <ReadonlyField
          label="交接人"
          value={handoverUser?.nickname || handoverUser?.username || null}
        />
        <ReadonlyField
          label="计划完成时间"
          value={formatDateTime(task?.planned_completion_at, "YYYY-MM-DD")}
        />
        <ReadonlyField
          label="实际完成时间"
          value={formatDateTime(task?.actual_completion_at, "YYYY-MM-DD")}
        />
        <ReadonlyField label="备注" value={task?.notes} span={24} />
      </Row>
    );

    const renderSystemView = () => (
      <Row gutter={[16, 16]}>
        <ReadonlyField
          label="创建时间"
          value={formatDateTime(task?.created_at)}
        />
        <ReadonlyField
          label="更新时间"
          value={formatDateTime(task?.updated_at)}
        />
      </Row>
    );

    const renderCreateOverviewEdit = () => (
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <TemplateSelector
          form={form}
          editingRecord={null}
          simpleMode
          visible={open}
          onTemplateSelected={handleTemplateSelected}
        />

        <Row gutter={[16, 0]}>
          <Col xs={24} md={8}>
            <Form.Item
              label="模具编号"
              tooltip="选填，输入后将自动添加到任务标题前缀"
            >
              <Input
                placeholder="如：A1234"
                value={moldNumber}
                onChange={(event) => setMoldNumber(event.target.value)}
                prefix={
                  <span style={{ color: "var(--accent, #1677ff)" }}>#</span>
                }
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={16}>
            <Form.Item
              name="title"
              label={
                <span>
                  任务标题
                  {moldNumber.trim() && (
                    <Text
                      type="secondary"
                      style={{ fontSize: 12, marginLeft: 8 }}
                    >
                      （保存时追加前缀：[{moldNumber.trim()}]）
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

        <Row gutter={[16, 0]} align="stretch">
          <Col xs={24} lg={15}>
            <Form.Item name="task_content" label="任务内容">
              <TextArea
                rows={8}
                placeholder="请描述任务内容"
                style={{ resize: "none" }}
              />
            </Form.Item>
          </Col>
          <Col xs={24} lg={9}>
            <Form.Item label="附件" style={{ marginBottom: 0 }}>
              <Card
                size="small"
                bodyStyle={{ padding: 14 }}
                style={{
                  ...surfaceStyles,
                  backgroundColor: "var(--surface-1, #ffffff)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <Form.Item
                    noStyle
                    shouldUpdate={(prev, next) => prev.images !== next.images}
                  >
                    {() => (
                      <Text type="secondary">
                        {(form.getFieldValue("images") || []).length || 0}{" "}
                        个文件
                      </Text>
                    )}
                  </Form.Item>
                </div>
                <Form.Item name="images" style={{ marginBottom: 0 }}>
                  <ImageListUploader max={10} />
                </Form.Item>
              </Card>
            </Form.Item>
          </Col>
        </Row>
      </Space>
    );

    const renderOverviewEdit = () => (
      <>
        {isCreate ? (
          renderCreateOverviewEdit()
        ) : (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Row gutter={[16, 0]}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="模具编号"
                  tooltip="选填，输入后将自动添加到任务标题前缀"
                >
                  <Input
                    placeholder="如：A1234"
                    value={moldNumber}
                    onChange={(event) => setMoldNumber(event.target.value)}
                    prefix={
                      <span style={{ color: "var(--accent, #1677ff)" }}>#</span>
                    }
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="task_type" label="任务类型">
                  <Select placeholder="选择任务类型">
                    {Object.values(taskTypes).map((value) => (
                      <Option key={value} value={value}>
                        {getTaskTypeText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              name="title"
              label={
                <span>
                  任务标题
                  {moldNumber.trim() && (
                    <Text
                      type="secondary"
                      style={{ fontSize: 12, marginLeft: 8 }}
                    >
                      （保存时追加前缀：[{moldNumber.trim()}]）
                    </Text>
                  )}
                </span>
              }
              rules={[{ required: true, message: "请输入任务标题" }]}
            >
              <Input placeholder="请输入任务标题" />
            </Form.Item>

            <Row gutter={[16, 0]}>
              <Col xs={24} md={18}>
                <Form.Item name="task_content" label="任务内容">
                  <TextArea rows={5} placeholder="请描述任务内容" />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="priority" label="优先级">
                  <Select placeholder="选择优先级">
                    {Object.values(priorities).map((value) => (
                      <Option key={value} value={value}>
                        {getPriorityText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={[16, 0]}>
              <Col xs={24} sm={12}>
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
              <Col xs={24} sm={12}>
                <CompletionTimeInput form={form} simpleMode={false} />
              </Col>
            </Row>

            <Row gutter={[16, 0]}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="status"
                  label="状态"
                  rules={[{ required: true, message: "请选择状态" }]}
                >
                  <Select placeholder="选择状态">
                    {Object.values(statuses).map((value) => (
                      <Option key={value} value={value}>
                        {getStatusText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="product_update_status"
                  label="是否更新产品"
                  rules={[{ required: true, message: "请选择是否更新产品" }]}
                >
                  <Select placeholder="选择状态">
                    {Object.values(productUpdateStatuses).map((value) => (
                      <Option key={value} value={value}>
                        {getProductUpdateStatusText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Card
              size="small"
              style={{
                ...surfaceStyles,
                backgroundColor: "var(--surface-1, #ffffff)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <Text strong>附件</Text>
                </div>
                <Form.Item
                  noStyle
                  shouldUpdate={(prev, next) => prev.images !== next.images}
                >
                  {() => (
                    <Text type="secondary">
                      {(form.getFieldValue("images") || []).length || 0} 个文件
                    </Text>
                  )}
                </Form.Item>
              </div>
              <Form.Item name="images" style={{ marginBottom: 0 }}>
                <ImageListUploader max={10} />
              </Form.Item>
            </Card>
          </Space>
        )}
      </>
    );

    const renderBusinessEdit = () => (
      <>
        <Row gutter={[16, 0]}>
          {isCreate && (
            <>
              <Col xs={24} sm={12}>
                <Form.Item name="task_type" label="任务类型">
                  <Select placeholder="选择任务类型">
                    {Object.values(taskTypes).map((value) => (
                      <Option key={value} value={value}>
                        {getTaskTypeText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="product_update_status" label="是否更新产品">
                  <Select placeholder="选择状态">
                    {Object.values(productUpdateStatuses).map((value) => (
                      <Option key={value} value={value}>
                        {getProductUpdateStatusText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </>
          )}

          <Col xs={24} sm={12}>
            <Form.Item name="mold_id" label="模具">
              <Select
                placeholder="选择模具"
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {molds.map((item) => (
                  <Option key={item.id} value={item.id}>
                    {item.mold_name} ({item.mold_number})
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="product_id" label="产品">
              <Select
                placeholder="选择产品"
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {products.map((item) => (
                  <Option key={item.id} value={item.id}>
                    {item.product_name} ({item.product_number})
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="drawing_upload_status" label="是否上传图纸">
              <Select placeholder="选择上传状态">
                {Object.values(drawingUploadStatuses).map((value) => (
                  <Option key={value} value={value}>
                    {getDrawingUploadStatusText(value)}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>
      </>
    );

    const renderCollaborationEdit = () => (
      <>
        {isCreate && (
          <>
            <Row gutter={[16, 0]}>
              <Col xs={24} sm={12}>
                <Form.Item name="priority" label="优先级">
                  <Select placeholder="选择优先级">
                    {Object.values(priorities).map((value) => (
                      <Option key={value} value={value}>
                        {getPriorityText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="status" label="状态">
                  <Select placeholder="选择状态">
                    {Object.values(statuses).map((value) => (
                      <Option key={value} value={value}>
                        {getStatusText(value)}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={[16, 0]}>
              <Col xs={24} sm={12}>
                <Form.Item name="accepted_at" label="接手时间">
                  <DatePicker
                    showTime
                    style={{ width: "100%" }}
                    placeholder="选择接手时间"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <CompletionTimeInput form={form} simpleMode={false} />
              </Col>
            </Row>
          </>
        )}

        <Row gutter={[16, 0]}>
          <Col xs={24} sm={12}>
            <Form.Item name="assigned_to_id" label="负责人">
              <Select
                placeholder="选择负责人"
                allowClear
                showSearch
                optionFilterProp="children"
                onDropdownVisibleChange={(visible) => {
                  if (visible && onRefreshUsers) {
                    onRefreshUsers();
                  }
                }}
              >
                {users.map((item) => (
                  <Option key={item.id} value={item.id}>
                    {item.nickname || item.username || item.full_name}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="handover_user_id" label="交接人">
              <Select
                placeholder="选择交接人"
                allowClear
                showSearch
                optionFilterProp="children"
                onDropdownVisibleChange={(visible) => {
                  if (visible && onRefreshUsers) {
                    onRefreshUsers();
                  }
                }}
              >
                {users.map((item) => (
                  <Option key={item.id} value={item.id}>
                    {item.nickname || item.username || item.full_name}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={[16, 0]}>
          <Col xs={24}>
            <Form.Item name="parent_task_id" label="父任务">
              <Select
                placeholder="选择父任务（可选）"
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {availableParentTasks
                  .filter((item) => !task || item.id !== task.id)
                  .map((item) => (
                    <Option key={item.id} value={item.id}>
                      {item.task_level > 0
                        ? `${"  ".repeat(item.task_level)}└ `
                        : ""}
                      {item.title}
                      {item.task_level > 0 ? ` (层级${item.task_level})` : ""}
                    </Option>
                  ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={[16, 0]}>
          <Col xs={24} sm={12}>
            <Form.Item name="planned_completion_at" label="计划完成时间">
              <DatePicker
                style={{ width: "100%" }}
                placeholder="选择计划完成时间"
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="actual_completion_at" label="实际完成时间">
              <DatePicker
                style={{ width: "100%" }}
                placeholder="选择实际完成时间"
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item name="notes" label="备注">
          <TextArea rows={4} placeholder="补充备注信息" />
        </Form.Item>

        {isCreate && subTaskTemplates.length > 0 && (
          <Card
            size="small"
            style={{
              ...surfaceStyles,
              backgroundColor: "var(--surface-1, #ffffff)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                marginBottom: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <BranchesOutlined style={{ color: "var(--accent, #1677ff)" }} />
                <Text strong>子任务选项</Text>
                <Text type="secondary">可一次性创建多个子任务</Text>
              </div>
              <Space size="small">
                <Button
                  size="small"
                  type="link"
                  onClick={() =>
                    setSelectedSubTasks(subTaskTemplates.map((item) => item.id))
                  }
                >
                  全选
                </Button>
                <Button
                  size="small"
                  type="link"
                  onClick={() => setSelectedSubTasks([])}
                >
                  清空
                </Button>
              </Space>
            </div>
            <Checkbox.Group
              value={selectedSubTasks}
              onChange={(values) => setSelectedSubTasks(values as string[])}
              style={{ width: "100%" }}
            >
              <Row gutter={[8, 8]}>
                {subTaskTemplates.map((item) => (
                  <Col xs={24} sm={12} key={item.id}>
                    <Checkbox value={item.id}>{item.name}</Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          </Card>
        )}
      </>
    );

    const renderSystemEdit = () => (
      <Row gutter={[16, 16]}>
        <ReadonlyField
          label="创建时间"
          value={formatDateTime(task?.created_at)}
        />
        <ReadonlyField
          label="更新时间"
          value={formatDateTime(task?.updated_at)}
        />
      </Row>
    );

    const tabItems = [
      {
        key: "overview",
        label: "概览",
        children: isView ? renderOverviewView() : renderOverviewEdit(),
      },
      {
        key: "business",
        label: "业务关联",
        children: isView ? renderBusinessView() : renderBusinessEdit(),
      },
      {
        key: "collaboration",
        label: "协作与计划",
        children: isView
          ? renderCollaborationView()
          : renderCollaborationEdit(),
      },
      ...(!isCreate
        ? [
            {
              key: "system",
              label: "系统信息",
              children: isView ? renderSystemView() : renderSystemEdit(),
            },
          ]
        : []),
    ];

    const titleText = isCreate ? "新建任务" : isEdit ? "编辑任务" : "任务详情";

    const renderHeaderActions = () => {
      if (isView) {
        return (
          <Space>
            <Button icon={<CloseOutlined />} onClick={onClose}>
              关闭
            </Button>
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={onRequestEdit}
            >
              编辑
            </Button>
          </Space>
        );
      }

      return (
        <Space>
          {task && onDelete && (
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={() => onDelete(task.id)}
            >
              删除
            </Button>
          )}
          <Button onClick={task ? onCancelEdit : onClose}>取消</Button>
          <Button type="primary" onClick={() => form.submit()}>
            {isCreate ? "创建" : "保存"}
          </Button>
        </Space>
      );
    };

    return (
      <Modal
        open={open}
        onCancel={onClose}
        footer={null}
        closable={false}
        width={980}
        style={constrainedWorkspaceModalRootStyle}
        styles={constrainedWorkspaceModalStyles}
        title={
          <div
            style={{
              padding: "20px 24px",
              borderBottom: "1px solid var(--border-default)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              background: "var(--surface-1)",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 22,
                  lineHeight: 1.2,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                }}
              >
                {titleText}
              </div>
              {task && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 12,
                    color: "var(--text-secondary)",
                    maxWidth: 420,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {task.title}
                </div>
              )}
            </div>
            {renderHeaderActions()}
          </div>
        }
      >
        <div
          style={{
            ...constrainedWorkspaceScrollAreaStyle,
            padding: "12px 24px 24px",
          }}
        >
          {isEditable ? (
            <Form layout="vertical" form={form} onFinish={handleSubmit}>
              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
                destroyInactiveTabPane={false}
              />
            </Form>
          ) : (
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={tabItems}
              destroyInactiveTabPane={false}
            />
          )}
        </div>
      </Modal>
    );
  },
);

JobTaskForm.displayName = "JobTaskForm";
