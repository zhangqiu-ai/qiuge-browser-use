import { useState, useCallback } from "react";
import { Table, Tag, Menu, Image, Avatar } from "antd";
import { userService } from "../../../api/slice/user";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import type { TableProps } from "antd";
import { MoldModification } from "../../../api";
import { Mold } from "../../../api/slice/mold/types";

interface MoldModificationTableProps {
  moldModifications: MoldModification[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  onTableChange: (pagination: any) => void;
  onShowModificationInfo: (record: MoldModification) => void;
  onEdit: (record: MoldModification) => void;
  onDelete: (id: string) => void;
  molds: Mold[];
  users: any[];
}

export const MoldModificationTable = ({
  moldModifications,
  count,
  isLoading,
  queryParams,
  onTableChange,
  onShowModificationInfo,
  onEdit,
  onDelete,
  molds,
  users,
}: MoldModificationTableProps) => {
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    record: MoldModification | null;
  }>({
    visible: false,
    x: 0,
    y: 0,
    record: null,
  });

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

  // 状态颜色映射
  const getStatusColor = (status: string): string => {
    const colorMap: Record<string, string> = {
      pending: "default",
      approved: "processing",
      in_progress: "processing",
      completed: "success",
      cancelled: "error",
      on_hold: "warning",
    };
    return colorMap[status] || "default";
  };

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

  // 优先级颜色映射
  const getPriorityColor = (priority: number): string => {
    const colorMap: Record<number, string> = {
      0: "default",
      1: "processing",
      2: "warning",
      3: "error",
    };
    return colorMap[priority] || "default";
  };

  const handleRowClick = useCallback(
    (record: MoldModification, event: React.MouseEvent) => {
      // 检查是否点击了特定元素，如果是则阻止行点击
      const target = event.target as HTMLElement;

      // 检查是否点击了图片或其容器
      if (
        target.closest(".ant-image") ||
        target.tagName === "IMG" ||
        target.closest("[data-image-container]") ||
        target.closest(".ant-progress") ||
        target.closest(".ant-tag")
      ) {
        return;
      }

      onShowModificationInfo(record);
    },
    [onShowModificationInfo],
  );

  const handleContextMenu = useCallback(
    (record: MoldModification, event: React.MouseEvent) => {
      event.preventDefault();
      setContextMenu({
        visible: true,
        x: event.clientX,
        y: event.clientY,
        record,
      });
    },
    [],
  );

  const handleContextMenuClick = useCallback(
    ({ key }: { key: string }) => {
      if (!contextMenu.record) return;

      switch (key) {
        case "edit":
          onEdit(contextMenu.record);
          break;
        case "delete":
          onDelete(contextMenu.record.id);
          break;
      }
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    },
    [contextMenu.record, onEdit, onDelete],
  );

  const handleOverlayClick = useCallback(() => {
    setContextMenu({ visible: false, x: 0, y: 0, record: null });
  }, []);

  const columns: TableProps<MoldModification>["columns"] = [
    {
      title: "改模编号",
      dataIndex: "modification_number",
      key: "modification_number",
      width: 120,
    },
    {
      title: "模具编号",
      dataIndex: "mold_id",
      key: "mold_number",
      width: 120,
      render: (moldId: string) => {
        const mold = molds.find((m) => m.id === moldId);
        return mold ? mold.mold_number : moldId;
      },
    },
    {
      title: "模具名称",
      dataIndex: "mold_id",
      key: "mold_name",
      width: 150,
      render: (moldId: string) => {
        const mold = molds.find((m) => m.id === moldId);
        return mold ? mold.mold_name : moldId;
      },
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>模具图片</span>,
      dataIndex: "mold_id",
      key: "mold_image",
      width: 80,
      render: (moldId: string) => {
        const mold = molds.find((m) => m.id === moldId);
        return mold && mold.image_data ? (
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            data-image-container="true"
            style={{ display: "inline-block" }}
          >
            <Image
              width={50}
              height={50}
              src={`data:image/jpeg;base64,${mold.image_data}`}
              style={{ objectFit: "cover", borderRadius: 4 }}
              fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            />
          </div>
        ) : (
          <span style={{ color: "#999" }}>无图片</span>
        );
      },
    },
    {
      title: "负责人",
      dataIndex: "assigned_to_id",
      key: "assigned_to",
      width: 150,
      render: (assignedToId: string) => {
        if (!assignedToId) return <span style={{ color: "#999" }}>未分配</span>;
        const user = users.find((u) => u.id === assignedToId);
        if (!user) {
          return <span style={{ color: "#999" }}>未找到</span>;
        }

        const displayName = user.nickname || user.username || user.full_name;
        const avatarSrc = userService.getUserAvatarUrl(user.id);

        return (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Avatar
              size={32}
              src={avatarSrc}
              style={{ backgroundColor: "#1890ff", flexShrink: 0 }}
              onError={() => true} // This will fall back to children when image fails to load
            >
              {displayName.charAt(0).toUpperCase()}
            </Avatar>
            <span
              style={{
                fontSize: "14px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {displayName}
            </span>
          </div>
        );
      },
    },
    {
      title: "改模原因类型",
      dataIndex: "reason_type",
      key: "reason_type",
      width: 120,
      render: (reasonType: string) => (
        <Tag color="blue">{getReasonTypeText(reasonType)}</Tag>
      ),
    },
    {
      title: "改模原因",
      dataIndex: "reason_description",
      key: "reason_description",
      ellipsis: true,
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => (
        <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
      ),
    },
    {
      title: "优先级",
      dataIndex: "priority",
      key: "priority",
      width: 80,
      render: (priority: number) => (
        <Tag color={getPriorityColor(priority)}>
          {getPriorityText(priority)}
        </Tag>
      ),
    },
    {
      title: "计划开始日期",
      dataIndex: "planned_start_date",
      key: "planned_start_date",
      width: 120,
      render: (date: string) =>
        date ? new Date(date).toLocaleDateString() : "-",
    },
    {
      title: "计划结束日期",
      dataIndex: "planned_end_date",
      key: "planned_end_date",
      width: 120,
      render: (date: string) =>
        date ? new Date(date).toLocaleDateString() : "-",
    },
  ];

  return (
    <>
      <Table
        columns={columns}
        dataSource={moldModifications}
        rowKey="id"
        loading={isLoading}
        pagination={{
          current: queryParams.page,
          pageSize: queryParams.size,
          total: count,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total, range) =>
            `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
        }}
        onChange={onTableChange}
        onRow={(record) => ({
          onClick: (event) => handleRowClick(record, event),
          onContextMenu: (event) => handleContextMenu(record, event),
          style: { cursor: "pointer" },
        })}
        scroll={{ x: 1300 }}
      />

      {contextMenu.visible && (
        <>
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 999,
            }}
            onClick={handleOverlayClick}
          />
          <div
            style={{
              position: "fixed",
              top: contextMenu.y,
              left: contextMenu.x,
              zIndex: 1000,
            }}
          >
            <Menu
              onClick={handleContextMenuClick}
              style={{
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                borderRadius: 4,
              }}
              items={[
                {
                  key: "edit",
                  icon: <EditOutlined />,
                  label: "编辑",
                },
                {
                  key: "delete",
                  icon: <DeleteOutlined />,
                  label: "删除",
                  danger: true,
                },
              ]}
            />
          </div>
        </>
      )}
    </>
  );
};
