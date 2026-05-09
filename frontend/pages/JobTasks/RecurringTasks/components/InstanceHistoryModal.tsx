import { memo, useEffect } from "react";
import { Modal, Table, Tag, Typography, Space, Empty } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import type {
  RecurringTask,
  RecurringTaskInstance,
  RecurringTaskInstanceStatus,
} from "../../../../api/slice/recurring-task/types";
import { INSTANCE_STATUS_LABELS } from "../../../../api/slice/recurring-task/types";
import { useRecurringTasksStore } from "../../../../stores";

const { Text } = Typography;

interface InstanceHistoryModalProps {
  visible: boolean;
  task: RecurringTask | null;
  onClose: () => void;
}

// 状态颜色
const INSTANCE_STATUS_COLORS: Record<RecurringTaskInstanceStatus, string> = {
  pending: "default",
  in_progress: "processing",
  completed: "success",
  skipped: "warning",
  failed: "error",
};

export const InstanceHistoryModal = memo(
  ({ visible, task, onClose }: InstanceHistoryModalProps) => {
    const {
      instances,
      instancesCount,
      instancesLoading,
      fetchInstances,
      clearInstances,
    } = useRecurringTasksStore();

    useEffect(() => {
      if (visible && task) {
        fetchInstances(task.id, { page: 1, size: 20 });
      }
      return () => {
        if (!visible) {
          clearInstances();
        }
      };
    }, [visible, task, fetchInstances, clearInstances]);

    const columns: ColumnsType<RecurringTaskInstance> = [
      {
        title: "计划时间",
        dataIndex: "scheduled_at",
        key: "scheduled_at",
        width: 170,
        render: (value) => dayjs(value).format("YYYY-MM-DD HH:mm:ss"),
      },
      {
        title: "执行时间",
        dataIndex: "executed_at",
        key: "executed_at",
        width: 170,
        render: (value) =>
          value ? (
            dayjs(value).format("YYYY-MM-DD HH:mm:ss")
          ) : (
            <Text type="secondary">-</Text>
          ),
      },
      {
        title: "状态",
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (status: RecurringTaskInstanceStatus) => (
          <Tag color={INSTANCE_STATUS_COLORS[status]}>
            {INSTANCE_STATUS_LABELS[status]}
          </Tag>
        ),
      },
      {
        title: "关联任务",
        dataIndex: "job_task_id",
        key: "job_task_id",
        width: 150,
        render: (value) =>
          value ? (
            <Text copyable={{ text: value }} style={{ fontSize: 12 }}>
              {value.slice(0, 8)}...
            </Text>
          ) : (
            <Text type="secondary">-</Text>
          ),
      },
      {
        title: "错误信息",
        key: "error",
        render: (_, record) => {
          if (record.error_message) {
            return <Text type="danger">{record.error_message}</Text>;
          }
          if (record.skip_reason) {
            return <Text type="warning">{record.skip_reason}</Text>;
          }
          return <Text type="secondary">-</Text>;
        },
      },
    ];

    const handleTableChange = (pagination: any) => {
      if (task) {
        fetchInstances(task.id, {
          page: pagination.current,
          size: pagination.pageSize,
        });
      }
    };

    return (
      <Modal
        title={
          <Space>
            <span>执行记录</span>
            {task && <Text type="secondary">- {task.title}</Text>}
          </Space>
        }
        open={visible}
        onCancel={onClose}
        footer={null}
        width={900}
      >
        {task ? (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={instances}
            loading={instancesLoading}
            pagination={{
              total: instancesCount,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
            onChange={handleTableChange}
            size="small"
          />
        ) : (
          <Empty description="请选择任务" />
        )}
      </Modal>
    );
  },
);

InstanceHistoryModal.displayName = "InstanceHistoryModal";
