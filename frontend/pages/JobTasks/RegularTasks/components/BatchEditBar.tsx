import { memo, useState, useCallback } from "react";
import { Button, Select, Space, Tag, Popconfirm, message } from "antd";
import {
  CloseOutlined,
  CheckOutlined,
  UserOutlined,
  FlagOutlined,
  TagOutlined,
} from "@ant-design/icons";
import {
  getStatusText,
  getPriorityText,
  getTaskTypeText,
} from "../utils/statusHelpers";

const { Option } = Select;

interface BatchEditBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  onBatchUpdate: (updates: Record<string, any>) => Promise<void>;
  statuses: Record<string, string>;
  priorities: Record<string, string>;
  taskTypes: Record<string, string>;
  users: any[];
}

export const BatchEditBar = memo(
  ({
    selectedCount,
    onClearSelection,
    onBatchUpdate,
    statuses,
    priorities,
    taskTypes,
    users,
  }: BatchEditBarProps) => {
    const [pendingUpdates, setPendingUpdates] = useState<Record<string, any>>(
      {},
    );
    const [isApplying, setIsApplying] = useState(false);

    const handleFieldChange = useCallback((field: string, value: any) => {
      setPendingUpdates((prev) => {
        if (value === undefined || value === null || value === "") {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { [field]: _removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, [field]: value };
      });
    }, []);

    const handleApply = useCallback(async () => {
      if (Object.keys(pendingUpdates).length === 0) {
        message.warning("请选择要修改的字段");
        return;
      }

      setIsApplying(true);
      try {
        await onBatchUpdate(pendingUpdates);
        setPendingUpdates({});
        message.success(`已成功更新 ${selectedCount} 个任务`);
      } catch (error) {
        console.error("Batch update failed:", error);
      } finally {
        setIsApplying(false);
      }
    }, [pendingUpdates, onBatchUpdate, selectedCount]);

    const handleClear = useCallback(() => {
      setPendingUpdates({});
      onClearSelection();
    }, [onClearSelection]);

    const hasPendingUpdates = Object.keys(pendingUpdates).length > 0;

    if (selectedCount === 0) {
      return null;
    }

    return (
      <div
        style={{
          position: "fixed",
          bottom: 24,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 1000,
          backgroundColor: "#fff",
          borderRadius: 12,
          boxShadow:
            "0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)",
          padding: "12px 20px",
          display: "flex",
          alignItems: "center",
          gap: 16,
          border: "1px solid #f0f0f0",
        }}
      >
        {/* 选中数量 */}
        <Tag
          color="blue"
          style={{
            margin: 0,
            padding: "4px 12px",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          已选择 {selectedCount} 项
        </Tag>

        <div
          style={{
            width: 1,
            height: 24,
            backgroundColor: "#e8e8e8",
          }}
        />

        {/* 批量编辑字段 */}
        <Space size={12}>
          {/* 状态 */}
          <Select
            placeholder="修改状态"
            allowClear
            style={{ width: 120 }}
            size="middle"
            value={pendingUpdates.status}
            onChange={(value) => handleFieldChange("status", value)}
            suffixIcon={<TagOutlined />}
          >
            {Object.values(statuses).map((status) => (
              <Option key={status} value={status}>
                {getStatusText(status)}
              </Option>
            ))}
          </Select>

          {/* 任务类型 */}
          <Select
            placeholder="修改类型"
            allowClear
            style={{ width: 110 }}
            size="middle"
            value={pendingUpdates.task_type}
            onChange={(value) => handleFieldChange("task_type", value)}
            suffixIcon={<TagOutlined />}
          >
            {Object.values(taskTypes).map((taskType) => (
              <Option key={taskType} value={taskType}>
                {getTaskTypeText(taskType)}
              </Option>
            ))}
          </Select>

          {/* 优先级 */}
          <Select
            placeholder="修改优先级"
            allowClear
            style={{ width: 120 }}
            size="middle"
            value={pendingUpdates.priority}
            onChange={(value) => handleFieldChange("priority", value)}
            suffixIcon={<FlagOutlined />}
          >
            {Object.values(priorities).map((priority) => (
              <Option key={priority} value={priority}>
                {getPriorityText(priority)}
              </Option>
            ))}
          </Select>

          {/* 负责人 */}
          <Select
            placeholder="修改负责人"
            allowClear
            showSearch
            optionFilterProp="children"
            style={{ width: 140 }}
            size="middle"
            value={pendingUpdates.assigned_to_id}
            onChange={(value) => handleFieldChange("assigned_to_id", value)}
            suffixIcon={<UserOutlined />}
          >
            {users.map((user) => (
              <Option key={user.id} value={user.id}>
                {user.nickname || user.username || user.full_name}
              </Option>
            ))}
          </Select>
        </Space>

        <div
          style={{
            width: 1,
            height: 24,
            backgroundColor: "#e8e8e8",
          }}
        />

        {/* 操作按钮 */}
        <Space size={8}>
          {hasPendingUpdates && (
            <Tag color="orange" style={{ margin: 0 }}>
              {Object.keys(pendingUpdates).length} 项待修改
            </Tag>
          )}

          <Popconfirm
            title="确认应用修改"
            description={`将对 ${selectedCount} 个任务应用选中的修改`}
            onConfirm={handleApply}
            okText="确认"
            cancelText="取消"
            disabled={!hasPendingUpdates}
          >
            <Button
              type="primary"
              icon={<CheckOutlined />}
              loading={isApplying}
              disabled={!hasPendingUpdates}
              size="middle"
            >
              应用
            </Button>
          </Popconfirm>

          <Button icon={<CloseOutlined />} onClick={handleClear} size="middle">
            取消
          </Button>
        </Space>
      </div>
    );
  },
);

BatchEditBar.displayName = "BatchEditBar";
