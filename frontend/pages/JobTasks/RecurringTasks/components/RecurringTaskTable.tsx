import { memo, useCallback, useMemo } from "react";
import {
  Table,
  Tag,
  Space,
  Button,
  Tooltip,
  Dropdown,
  Typography,
  Badge,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  MoreOutlined,
  ThunderboltOutlined,
  HistoryOutlined,
  CloseCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type {
  RecurringTask,
  RecurringTaskStatus,
} from "../../../../api/slice/recurring-task/types";
import {
  RECURRENCE_TYPE_LABELS,
  RECURRING_TASK_STATUS_LABELS,
  WEEKDAY_LABELS,
} from "../../../../api/slice/recurring-task/types";

const { Text } = Typography;

interface RecurringTaskTableProps {
  dataSource: RecurringTask[];
  loading: boolean;
  pagination: {
    current: number;
    pageSize: number;
    total: number;
  };
  onTableChange: (pagination: any) => void;
  onEdit: (record: RecurringTask) => void;
  onDelete: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onTrigger: (id: string) => void;
  onViewHistory: (record: RecurringTask) => void;
  searchKeyword?: string;
}

// 状态颜色
const STATUS_COLORS: Record<RecurringTaskStatus, string> = {
  active: "success",
  paused: "warning",
  completed: "default",
  cancelled: "error",
};

// 高亮搜索关键字
const highlightText = (
  text: string | undefined | null,
  keyword: string | undefined,
): React.ReactNode => {
  if (!text) return null;
  if (!keyword || !keyword.trim()) return text;

  const trimmedKeyword = keyword.trim().toLowerCase();
  const lowerText = text.toLowerCase();
  const index = lowerText.indexOf(trimmedKeyword);

  if (index === -1) return text;

  const beforeMatch = text.slice(0, index);
  const match = text.slice(index, index + trimmedKeyword.length);
  const afterMatch = text.slice(index + trimmedKeyword.length);

  return (
    <>
      {beforeMatch}
      <span
        style={{
          backgroundColor: "#ffe58f",
          padding: "0 2px",
          borderRadius: 2,
        }}
      >
        {match}
      </span>
      {afterMatch}
    </>
  );
};

// 格式化循环规则描述
const formatRecurrenceDescription = (task: RecurringTask): string => {
  const {
    recurrence_type,
    recurrence_interval,
    recurrence_days,
    recurrence_day_of_month,
    time_of_day,
  } = task;

  switch (recurrence_type) {
    case "minute":
      return `每 ${recurrence_interval} 分钟`;
    case "hourly":
      return `每 ${recurrence_interval} 小时`;
    case "daily":
      return recurrence_interval === 1
        ? `每天 ${time_of_day}`
        : `每 ${recurrence_interval} 天 ${time_of_day}`;
    case "weekly": {
      const days = (recurrence_days || [])
        .map((d) => WEEKDAY_LABELS[d])
        .join("、");
      return recurrence_interval === 1
        ? `每周${days} ${time_of_day}`
        : `每 ${recurrence_interval} 周 ${days} ${time_of_day}`;
    }
    case "monthly":
      return recurrence_interval === 1
        ? `每月 ${recurrence_day_of_month} 日 ${time_of_day}`
        : `每 ${recurrence_interval} 月 ${recurrence_day_of_month} 日 ${time_of_day}`;
    case "yearly":
      return `每年 ${task.recurrence_month}月${recurrence_day_of_month}日 ${time_of_day}`;
    case "countdown":
      return `每 ${task.countdown_seconds} 秒`;
    default:
      return RECURRENCE_TYPE_LABELS[recurrence_type] || "自定义";
  }
};

export const RecurringTaskTable = memo(
  ({
    dataSource,
    loading,
    pagination,
    onTableChange,
    onEdit,
    onDelete,
    onPause,
    onResume,
    onCancel,
    onTrigger,
    onViewHistory,
    searchKeyword,
  }: RecurringTaskTableProps) => {
    const getActionItems = useCallback(
      (record: RecurringTask) => {
        const items = [];

        if (record.status === "active") {
          items.push({
            key: "pause",
            icon: <PauseCircleOutlined />,
            label: "暂停",
            onClick: () => onPause(record.id),
          });
          items.push({
            key: "trigger",
            icon: <ThunderboltOutlined />,
            label: "立即执行",
            onClick: () => onTrigger(record.id),
          });
        }

        if (record.status === "paused") {
          items.push({
            key: "resume",
            icon: <PlayCircleOutlined />,
            label: "恢复",
            onClick: () => onResume(record.id),
          });
        }

        if (record.status === "active" || record.status === "paused") {
          items.push({
            key: "cancel",
            icon: <CloseCircleOutlined />,
            label: "取消",
            danger: true,
            onClick: () => onCancel(record.id),
          });
        }

        items.push({
          key: "history",
          icon: <HistoryOutlined />,
          label: "执行记录",
          onClick: () => onViewHistory(record),
        });

        items.push({ type: "divider" as const });

        items.push({
          key: "delete",
          icon: <DeleteOutlined />,
          label: "删除",
          danger: true,
          onClick: () => onDelete(record.id),
        });

        return items;
      },
      [onPause, onResume, onCancel, onTrigger, onViewHistory, onDelete],
    );

    const columns: ColumnsType<RecurringTask> = useMemo(
      () => [
        {
          title: "任务标题",
          dataIndex: "title",
          key: "title",
          width: 180,
          ellipsis: true,
          render: (text, record) => (
            <Tooltip title={record.description || text}>
              <Text
                strong
                style={{ cursor: "pointer" }}
                onClick={() => onEdit(record)}
              >
                {highlightText(text, searchKeyword)}
              </Text>
            </Tooltip>
          ),
        },
        {
          title: "任务内容",
          dataIndex: "task_content",
          key: "task_content",
          width: 200,
          ellipsis: true,
          render: (text) => (
            <Tooltip title={text}>
              <Text type="secondary" style={{ fontSize: 13 }}>
                {highlightText(text, searchKeyword)}
              </Text>
            </Tooltip>
          ),
        },
        {
          title: "循环规则",
          key: "recurrence",
          width: 160,
          render: (_, record) => (
            <Space direction="vertical" size={0}>
              <Tag color="blue">
                {RECURRENCE_TYPE_LABELS[record.recurrence_type]}
              </Tag>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {formatRecurrenceDescription(record)}
              </Text>
            </Space>
          ),
        },
        {
          title: "下次执行",
          dataIndex: "next_run_at",
          key: "next_run_at",
          width: 140,
          render: (value) =>
            value ? (
              <Tooltip title={dayjs(value).format("YYYY-MM-DD HH:mm:ss")}>
                <Text>{dayjs(value).format("MM-DD HH:mm")}</Text>
              </Tooltip>
            ) : (
              <Text type="secondary">-</Text>
            ),
        },
        {
          title: "已执行",
          key: "occurrences",
          width: 90,
          align: "center",
          render: (_, record) => (
            <Space size={2}>
              <Text>{record.occurrences_count}</Text>
              {record.max_occurrences && (
                <Text type="secondary">/ {record.max_occurrences}</Text>
              )}
            </Space>
          ),
        },
        {
          title: "提醒",
          key: "reminder",
          width: 55,
          align: "center",
          render: (_, record) =>
            record.enable_popup_reminder ? (
              <Badge status="success" text="开" />
            ) : (
              <Badge status="default" text="关" />
            ),
        },
        {
          title: "状态",
          dataIndex: "status",
          key: "status",
          width: 80,
          render: (status: RecurringTaskStatus) => (
            <Tag color={STATUS_COLORS[status]}>
              {RECURRING_TASK_STATUS_LABELS[status]}
            </Tag>
          ),
        },
        {
          title: "操作",
          key: "action",
          width: 100,
          fixed: "right",
          render: (_, record) => (
            <Space size="small">
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => onEdit(record)}
                />
              </Tooltip>
              <Dropdown
                menu={{ items: getActionItems(record) }}
                trigger={["click"]}
              >
                <Button type="text" size="small" icon={<MoreOutlined />} />
              </Dropdown>
            </Space>
          ),
        },
      ],
      [onEdit, getActionItems, searchKeyword],
    );

    return (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={dataSource}
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total) => `共 ${total} 条`,
          size: "small",
        }}
        onChange={onTableChange}
        scroll={{ x: 1100 }}
        size="small"
      />
    );
  },
);

RecurringTaskTable.displayName = "RecurringTaskTable";
