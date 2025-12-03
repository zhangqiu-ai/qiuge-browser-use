import { useState, useEffect, useCallback, memo } from "react";
import {
  Modal,
  Form,
  Button,
  Space,
  message,
  Typography,
  Card,
  Row,
  Col,
  InputNumber,
} from "antd";
import {
  SettingOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  DragOutlined,
} from "@ant-design/icons";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { userSettingApi } from "../../../../api/slice/user-setting";
import {
  JobTaskTableColumnsConfig,
  DEFAULT_JOB_TASK_TABLE_COLUMNS,
} from "../../../../api/slice/user-setting/types";

const { Text } = Typography;

// 添加拖拽样式
const dragStyles = `
  .sortable-helper {
    z-index: 9999 !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
    transform: rotate(2deg) !important;
  }
  .sortable-ghost {
    opacity: 0.3 !important;
  }
`;

// 在组件挂载时添加样式
if (
  typeof document !== "undefined" &&
  !document.getElementById("sortable-styles")
) {
  const styleElement = document.createElement("style");
  styleElement.id = "sortable-styles";
  styleElement.textContent = dragStyles;
  document.head.appendChild(styleElement);
}

// 可拖拽的列项组件
const SortableColumnItem = memo(
  ({
    column,
    isVisible,
    order,
    width,
    onVisibilityChange,
    onWidthChange,
  }: {
    column: { key: string; label: string; required: boolean };
    isVisible: boolean;
    order: number;
    width: number;
    onVisibilityChange: (key: string, visible: boolean) => void;
    onWidthChange: (key: string, width: number) => void;
  }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: column.key });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
    };

    return (
      <Col span={24} ref={setNodeRef} style={style}>
        <Card
          size="small"
          style={{
            border: isVisible ? "1px solid #d9d9d9" : "1px solid #f0f0f0",
            backgroundColor: isVisible ? "#fff" : "#fafafa",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                {...attributes}
                {...listeners}
                style={{
                  cursor: "move",
                  color: "#999",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <DragOutlined />
              </div>
              <Text
                style={{
                  fontWeight: 500,
                  color: isVisible ? "#262626" : "#999",
                }}
              >
                {column.label}
              </Text>
              {column.required && (
                <Text type="danger" style={{ fontSize: "12px" }}>
                  必填
                </Text>
              )}
            </div>

            <Space>
              <Text type="secondary" style={{ fontSize: "12px" }}>
                顺序: {order}
              </Text>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Text type="secondary" style={{ fontSize: "12px" }}>
                  宽度:
                </Text>
                <InputNumber
                  size="small"
                  min={50}
                  max={500}
                  value={width}
                  onChange={(value) => onWidthChange(column.key, value || 100)}
                  style={{ width: 80 }}
                />
              </div>
              <Button
                type="text"
                size="small"
                icon={isVisible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                onClick={() => onVisibilityChange(column.key, !isVisible)}
                disabled={column.required}
                style={{
                  color: isVisible ? "#1890ff" : "#999",
                }}
              >
                {isVisible ? "显示" : "隐藏"}
              </Button>
            </Space>
          </div>
        </Card>
      </Col>
    );
  },
);

SortableColumnItem.displayName = "SortableColumnItem";

interface TableColumnSettingsProps {
  visible?: boolean;
  onClose?: () => void;
  embedded?: boolean; // 是否嵌入在其他组件中
  onSettingsSaved?: () => void; // 设置保存后的回调
}

// 列配置定义
const COLUMN_DEFINITIONS = [
  { key: "title", label: "标题", required: true },
  { key: "priority", label: "优先级", required: false },
  { key: "task_type", label: "任务类型", required: false },
  { key: "task_content", label: "任务内容", required: false },
  { key: "images", label: "任务图片", required: false },
  { key: "status", label: "状态", required: true },
  { key: "actions", label: "操作", required: true },
  { key: "mold_id", label: "模具", required: false },
  { key: "product_id", label: "产品", required: false },
  { key: "assigned_to_id", label: "负责人", required: false },
  { key: "accepted_at", label: "接手时间", required: false },
  { key: "required_completion_at", label: "要求完成", required: false },
  { key: "product_update_status", label: "产品更新", required: false },
  { key: "drawing_upload_status", label: "图纸上传", required: false },
  { key: "notes", label: "备注", required: false },
];

export const TableColumnSettings = memo(
  ({
    visible = true,
    onClose,
    embedded = false,
    onSettingsSaved,
  }: TableColumnSettingsProps) => {
    const [form] = Form.useForm();
    const [localConfig, setLocalConfig] = useState<JobTaskTableColumnsConfig>(
      DEFAULT_JOB_TASK_TABLE_COLUMNS,
    );
    const [, setIsLoading] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);

    // 加载配置
    useEffect(() => {
      const loadConfig = async () => {
        if (!visible) return;

        setIsLoading(true);
        try {
          const currentConfig = await userSettingApi.getJobTaskTableColumns();
          setLocalConfig(currentConfig);
          form.setFieldsValue({
            columns: currentConfig,
          });
        } catch (error) {
          console.error("Failed to load column config:", error);
          // 使用默认配置
          setLocalConfig(DEFAULT_JOB_TASK_TABLE_COLUMNS);
          form.setFieldsValue({
            columns: DEFAULT_JOB_TASK_TABLE_COLUMNS,
          });
        } finally {
          setIsLoading(false);
        }
      };

      loadConfig();
    }, [visible, form]);

    // 处理列可见性变化
    const handleColumnVisibilityChange = useCallback(
      (columnKey: string, visible: boolean) => {
        const newConfig = {
          ...localConfig,
          [columnKey]: {
            ...localConfig[columnKey],
            visible,
          },
        };
        setLocalConfig(newConfig);
        form.setFieldsValue({
          columns: newConfig,
        });
      },
      [localConfig, form],
    );

    // 处理列宽度变化
    const handleColumnWidthChange = useCallback(
      (columnKey: string, width: number) => {
        const newConfig = {
          ...localConfig,
          [columnKey]: {
            ...localConfig[columnKey],
            width,
          },
        };
        setLocalConfig(newConfig);
        form.setFieldsValue({
          columns: newConfig,
        });
      },
      [localConfig, form],
    );

    // 按顺序排序列
    const sortedColumns = COLUMN_DEFINITIONS.sort((a, b) => {
      const orderA = localConfig[a.key]?.order || 999;
      const orderB = localConfig[b.key]?.order || 999;
      return orderA - orderB;
    });

    // 处理拖拽排序
    const handleDragEnd = useCallback(
      (event: DragEndEvent) => {
        const { active, over } = event;

        if (active.id !== over?.id) {
          const oldIndex = sortedColumns.findIndex(
            (column) => column.key === active.id,
          );
          const newIndex = sortedColumns.findIndex(
            (column) => column.key === over?.id,
          );

          if (oldIndex !== -1 && newIndex !== -1) {
            // 获取当前排序后的列定义
            const newSortedColumns = arrayMove(
              sortedColumns,
              oldIndex,
              newIndex,
            );

            // 更新配置中的顺序
            const newConfig = { ...localConfig };
            newSortedColumns.forEach((column, index) => {
              if (newConfig[column.key]) {
                newConfig[column.key] = {
                  ...newConfig[column.key],
                  order: index + 1,
                };
              }
            });

            setLocalConfig(newConfig);
            form.setFieldsValue({
              columns: newConfig,
            });
          }
        }
      },
      [localConfig, form, sortedColumns],
    );

    // 重置为默认配置
    const handleReset = useCallback(() => {
      setLocalConfig(DEFAULT_JOB_TASK_TABLE_COLUMNS);
      form.setFieldsValue({
        columns: DEFAULT_JOB_TASK_TABLE_COLUMNS,
      });
    }, [form]);

    // 保存配置
    const handleSave = useCallback(async () => {
      setIsUpdating(true);
      try {
        await userSettingApi.updateJobTaskTableColumns(localConfig);
        message.success("表格列配置已保存");

        // 通知父组件设置已保存，需要刷新列配置
        if (onSettingsSaved) {
          onSettingsSaved();
        }

        if (onClose) {
          onClose();
        }
      } catch (error) {
        console.error("Failed to save column config:", error);
        message.error("保存失败，请重试");
      } finally {
        setIsUpdating(false);
      }
    }, [localConfig, onClose, onSettingsSaved]);

    const content = (
      <div style={{ padding: embedded ? "0" : "16px 0" }}>
        {!embedded && (
          <Text type="secondary" style={{ marginBottom: 16, display: "block" }}>
            配置表格中显示的列及其顺序。必填列无法隐藏。
          </Text>
        )}

        <Form form={form} layout="vertical">
          <DndContext
            sensors={useSensors(
              useSensor(PointerSensor),
              useSensor(KeyboardSensor, {
                coordinateGetter: sortableKeyboardCoordinates,
              }),
            )}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sortedColumns.map((column) => column.key)}
              strategy={verticalListSortingStrategy}
            >
              <Row gutter={[16, 16]}>
                {sortedColumns.map((column) => {
                  const config = localConfig[column.key];
                  const isVisible = config?.visible ?? true;
                  const order = config?.order ?? 999;
                  const width = config?.width ?? 100;

                  return (
                    <SortableColumnItem
                      key={column.key}
                      column={column}
                      isVisible={isVisible}
                      order={order}
                      width={width}
                      onVisibilityChange={handleColumnVisibilityChange}
                      onWidthChange={handleColumnWidthChange}
                    />
                  );
                })}
              </Row>
            </SortableContext>
          </DndContext>
        </Form>

        {embedded && (
          <div style={{ marginTop: 16, textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置默认</Button>
              <Button type="primary" loading={isUpdating} onClick={handleSave}>
                保存
              </Button>
            </Space>
          </div>
        )}
      </div>
    );

    if (embedded) {
      return content;
    }

    return (
      <Modal
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SettingOutlined />
            <span>表格列设置</span>
          </div>
        }
        open={visible}
        onCancel={onClose}
        width={800}
        footer={[
          <Button key="reset" onClick={handleReset}>
            重置默认
          </Button>,
          <Button key="cancel" onClick={onClose}>
            取消
          </Button>,
          <Button
            key="save"
            type="primary"
            loading={isUpdating}
            onClick={handleSave}
          >
            保存
          </Button>,
        ]}
      >
        {content}
      </Modal>
    );
  },
);

TableColumnSettings.displayName = "TableColumnSettings";
