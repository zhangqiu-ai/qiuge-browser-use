import { useState, useCallback, useMemo, memo } from "react";
import { Table, Tag, Menu, Image, Avatar, Button, Space } from "antd";
import { userService } from "../../../api/slice/user";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import type { TableProps } from "antd";
import dayjs from "dayjs";
import { JobTask } from "../../../api/slice/job-task/types";

interface JobTaskTableProps {
  JobTasks: JobTask[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  isTreeView?: boolean; // 新增：是否为树形视图
  onTableChange: (pagination: any) => void;
  onShowTaskInfo: (record: JobTask) => void;
  onEdit: (record: JobTask) => void;
  onDelete: (id: string) => void;
  molds: any[];
  products: any[];
  users: any[];
  currentUserId?: string;
  onAccept: (id: string) => void;
  onComplete: (id: string) => void;
  onArchive: (id: string) => void;
}

export const JobTaskTable = memo(
  ({
    JobTasks,
    count,
    isLoading,
    queryParams,
    isTreeView = false,
    onTableChange,
    onShowTaskInfo,
    onEdit,
    onDelete,
    molds,
    products,
    users,
    currentUserId,
    onAccept,
    onComplete,
    onArchive,
  }: JobTaskTableProps) => {
    const [contextMenu, setContextMenu] = useState<{
      visible: boolean;
      x: number;
      y: number;
      record: JobTask | null;
    }>({
      visible: false,
      x: 0,
      y: 0,
      record: null,
    });

    // 状态中文映射
    const getStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        in_progress: "进行中",
        pending: "等待中",
        paused: "暂停中",
        completed: "完成",
        archived: "已归档",
        discarded: "废弃",
        other: "其它",
      };
      return statusMap[status] || status;
    };

    // 状态颜色映射
    const getStatusColor = (status: string): string => {
      const colorMap: Record<string, string> = {
        in_progress: "processing",
        pending: "warning",
        paused: "error",
        completed: "success",
        archived: "default",
        discarded: "default",
        other: "purple",
      };
      return colorMap[status] || "default";
    };

    // 产品更新状态中文映射
    const getProductUpdateStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        updated: "已更新",
        not_required: "无需更新",
        pending: "待更新",
      };
      return statusMap[status] || status;
    };

    // 产品更新状态颜色映射
    const getProductUpdateStatusColor = (status: string): string => {
      const colorMap: Record<string, string> = {
        updated: "success",
        not_required: "default",
        pending: "warning",
      };
      return colorMap[status] || "default";
    };

    // 图纸上传状态中文映射
    const getDrawingUploadStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        pending: "待上传",
        uploaded: "已上传",
      };
      return statusMap[status] || status;
    };

    // 图纸上传状态颜色映射
    const getDrawingUploadStatusColor = (status: string): string => {
      const colorMap: Record<string, string> = {
        pending: "warning",
        uploaded: "success",
      };
      return colorMap[status] || "default";
    };

    // 优先级中文映射
    const getPriorityText = (priority: string): string => {
      const priorityMap: Record<string, string> = {
        low: "低",
        medium: "中",
        high: "高",
        urgent: "紧急",
      };
      return priorityMap[priority] || priority;
    };

    // 优先级颜色映射
    const getPriorityColor = (priority: string): string => {
      const colorMap: Record<string, string> = {
        low: "default",
        medium: "blue",
        high: "orange",
        urgent: "red",
      };
      return colorMap[priority] || "default";
    };

    const handleRowClick = useCallback(
      (record: JobTask, event: React.MouseEvent) => {
        // 检查是否点击了特定元素，如果是则阻止行点击
        const target = event.target as HTMLElement;

        // 检查是否点击了图片或其容器
        if (
          target.closest(".ant-image") ||
          target.tagName === "IMG" ||
          target.closest("[data-image-container]") ||
          target.closest(".ant-progress") ||
          target.closest(".ant-tag") ||
          target.closest(".ant-btn")
        ) {
          return;
        }

        onShowTaskInfo(record);
      },
      [onShowTaskInfo],
    );

    const handleContextMenu = useCallback(
      (record: JobTask, event: React.MouseEvent) => {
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

    // 将树形数据平铺成可展示的列表，保持层级结构
    const flattenTreeData = useCallback((treeData: JobTask[]): JobTask[] => {
      if (!Array.isArray(treeData)) {
        return [];
      }

      const flattened: JobTask[] = [];

      const flattenNode = (node: JobTask) => {
        if (!node || typeof node !== "object") {
          return;
        }
        flattened.push(node);
        if (
          node.sub_tasks &&
          Array.isArray(node.sub_tasks) &&
          node.sub_tasks.length > 0
        ) {
          node.sub_tasks.forEach(flattenNode);
        }
      };

      treeData.forEach(flattenNode);
      return flattened;
    }, []);

    // 获取要显示的数据
    const displayData = useMemo(() => {
      if (!Array.isArray(JobTasks)) {
        return [];
      }
      return isTreeView ? flattenTreeData(JobTasks) : JobTasks;
    }, [JobTasks, isTreeView, flattenTreeData]);

    const columns: TableProps<JobTask>["columns"] = useMemo(
      () => [
        {
          title: "标题",
          dataIndex: "title",
          key: "title",
          width: 200,
          ellipsis: true,
          render: (title: string, record: JobTask) => {
            const indentLevel = record.task_level || 0;
            const indent = "  ".repeat(indentLevel);
            const prefix = indentLevel > 0 ? "└ " : "";

            return (
              <div style={{ display: "flex", alignItems: "center" }}>
                {indentLevel > 0 && (
                  <span
                    style={{
                      color: "#999",
                      fontFamily: "monospace",
                      marginRight: "4px",
                    }}
                  >
                    {indent}
                    {prefix}
                  </span>
                )}
                <span
                  style={{ fontWeight: indentLevel === 0 ? "600" : "normal" }}
                >
                  {title || ""}
                </span>
              </div>
            );
          },
        },
        {
          title: "优先级",
          dataIndex: "priority",
          key: "priority",
          width: 80,
          render: (priority: string) => (
            <Tag color={getPriorityColor(priority)}>
              {getPriorityText(priority)}
            </Tag>
          ),
        },
        {
          title: "任务内容",
          dataIndex: "task_content",
          key: "task_content",
          width: 150,
          ellipsis: true,
        },
        {
          title: "操作",
          key: "actions",
          fixed: "right",
          width: 180,
          render: (_: any, record: JobTask) => {
            const isAssignee =
              currentUserId && record.assigned_to_id === currentUserId;
            const isCreator =
              currentUserId && record.created_by_id === currentUserId;
            return (
              <Space size={8}>
                {isAssignee && record.status === "pending" && (
                  <Button
                    type="link"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAccept(record.id);
                    }}
                  >
                    接收
                  </Button>
                )}
                {isAssignee && record.status === "in_progress" && (
                  <Button
                    type="link"
                    onClick={(e) => {
                      e.stopPropagation();
                      onComplete(record.id);
                    }}
                  >
                    完成
                  </Button>
                )}
                {isCreator && record.status === "completed" && (
                  <Button
                    type="link"
                    danger
                    onClick={(e) => {
                      e.stopPropagation();
                      onArchive(record.id);
                    }}
                  >
                    归档
                  </Button>
                )}
              </Space>
            );
          },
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
          title: "模具",
          dataIndex: "mold_id",
          key: "mold_id",
          width: 150,
          render: (moldId?: string) => {
            const mold = molds.find((m) => m.id === moldId);
            return mold ? `${mold.mold_name} (${mold.mold_number})` : "-";
          },
        },
        {
          title: <span style={{ whiteSpace: "nowrap" }}>模具图片</span>,
          dataIndex: "mold_id",
          key: "mold_image",
          width: 80,
          render: (moldId?: string) => {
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
          title: "产品",
          dataIndex: "product_id",
          key: "product_id",
          width: 150,
          render: (productId?: string) => {
            const product = products.find((p) => p.id === productId);
            return product
              ? `${product.product_name} (${product.product_number})`
              : "-";
          },
        },
        {
          title: "负责人",
          dataIndex: "assigned_to_id",
          key: "assigned_to_id",
          width: 150,
          render: (assignedToId?: string) => {
            if (!assignedToId)
              return <span style={{ color: "#999" }}>未分配</span>;
            const user = users.find((u) => u.id === assignedToId);
            if (!user) {
              return <span style={{ color: "#999" }}>未找到</span>;
            }

            const displayName =
              user.nickname || user.username || user.full_name;
            const avatarSrc = userService.getUserAvatarUrl(user.id);

            return (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Avatar
                  size={32}
                  src={avatarSrc}
                  style={{ backgroundColor: "#1890ff", flexShrink: 0 }}
                  onError={() => true}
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
          title: "交接人",
          dataIndex: "handover_user_id",
          key: "handover_user_id",
          width: 100,
          render: (handoverUserId?: string) => {
            if (!handoverUserId)
              return <span style={{ color: "#999" }}>无</span>;
            const user = users.find((u) => u.id === handoverUserId);
            return user
              ? user.nickname || user.username || user.full_name
              : "-";
          },
        },
        {
          title: "接手时间",
          dataIndex: "accepted_at",
          key: "accepted_at",
          width: 120,
          render: (date: string) =>
            date ? dayjs(date).format("MM-DD HH:mm") : "-",
        },
        {
          title: "要求完成",
          dataIndex: "required_completion_at",
          key: "required_completion_at",
          width: 100,
          render: (date?: string) => (date ? dayjs(date).format("MM-DD") : "-"),
        },
        {
          title: "产品更新",
          dataIndex: "product_update_status",
          key: "product_update_status",
          width: 100,
          render: (status: string) => (
            <Tag color={getProductUpdateStatusColor(status)}>
              {getProductUpdateStatusText(status)}
            </Tag>
          ),
        },
        {
          title: "图纸上传",
          dataIndex: "drawing_upload_status",
          key: "drawing_upload_status",
          width: 100,
          render: (status: string) => (
            <Tag color={getDrawingUploadStatusColor(status)}>
              {getDrawingUploadStatusText(status)}
            </Tag>
          ),
        },
        {
          title: <span style={{ whiteSpace: "nowrap" }}>任务图片</span>,
          dataIndex: "images",
          key: "images",
          width: 80,
          render: (images?: JobTask["images"]) => {
            if (!images || images.length === 0) {
              return <span style={{ color: "#999" }}>无图片</span>;
            }

            // 检查数据格式
            const firstImage = images[0];

            // 如果没有base64字段，显示文件信息
            if (!firstImage.base64) {
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ color: "#1890ff", fontSize: "12px" }}>📎</span>
                  <span style={{ color: "#666", fontSize: "12px" }}>
                    {images.length}个文件
                  </span>
                </div>
              );
            }

            return (
              <div
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onMouseUp={(e) => e.stopPropagation()}
                data-image-container="true"
                style={{ display: "inline-block", position: "relative" }}
              >
                <Image.PreviewGroup
                  items={images
                    .filter((img) => img.base64)
                    .map((img) => ({
                      src: img.base64,
                      alt: img.name,
                    }))}
                >
                  <Image
                    width={50}
                    height={50}
                    src={firstImage.base64}
                    style={{ objectFit: "cover", borderRadius: 4 }}
                    fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
                  />
                </Image.PreviewGroup>
                {images.length > 1 && (
                  <span
                    style={{
                      position: "absolute",
                      top: 2,
                      right: 2,
                      background: "rgba(0,0,0,0.6)",
                      color: "white",
                      fontSize: "10px",
                      padding: "1px 4px",
                      borderRadius: 2,
                    }}
                  >
                    +{images.length - 1}
                  </span>
                )}
              </div>
            );
          },
        },
      ],
      [molds, products, users, currentUserId, onAccept, onComplete, onArchive],
    );

    return (
      <>
        <Table
          columns={columns}
          dataSource={displayData}
          rowKey="id"
          loading={isLoading}
          pagination={
            isTreeView
              ? false
              : {
                  current: queryParams.page,
                  pageSize: queryParams.size,
                  total: count,
                  showSizeChanger: true,
                  showQuickJumper: true,
                  showTotal: (total, range) =>
                    `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
                }
          }
          onChange={isTreeView ? undefined : onTableChange}
          onRow={(record) => ({
            onClick: (event) => handleRowClick(record, event),
            onContextMenu: (event) => handleContextMenu(record, event),
            style: {
              cursor: "pointer",
              backgroundColor: record.task_level > 0 ? "#fafafa" : "white",
            },
          })}
          scroll={{ x: 1400 }}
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
  },
);

JobTaskTable.displayName = "JobTaskTable";
