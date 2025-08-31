import { useState, useCallback, useMemo, memo } from "react";
import { Table, Tag, Menu, Image, Avatar, Button, Space } from "antd";
import { userService } from "../../../api/slice/user";
import {
  EditOutlined,
  DeleteOutlined,
  DownOutlined,
  RightOutlined,
} from "@ant-design/icons";
import type { TableProps } from "antd";
import dayjs from "dayjs";
import { JobTask } from "../../../api/slice/job-task/types";

// 添加表格的全局样式
const tableStyles = `
  .modern-task-table .ant-table-thead > tr > th {
    background-color: #fafafa;
    border-bottom: 2px solid #f0f0f0;
    font-weight: 600;
    color: #262626;
    padding: 16px 12px;
  }
  
  .modern-task-table .ant-table-tbody > tr > td {
    padding: 12px;
    border-bottom: 1px solid #f5f5f5;
  }
  
  .modern-task-table .ant-table-tbody > tr:last-child > td {
    border-bottom: none;
  }
  
  .modern-task-table .ant-table-tbody > tr:hover > td {
    background-color: #f8f9fa;
  }
  
  .modern-task-table {
    border-radius: 0;
  }
  
  .collapse-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.2s ease;
    margin-right: 12px;
    color: #666;
    border: 1px solid transparent;
  }
  
  .collapse-icon:hover {
    background-color: #f0f0f0;
    color: #1890ff;
    border-color: #d9d9d9;
  }
  
  .collapse-icon.collapsed {
    transform: rotate(-90deg);
  }
`;

// 在组件挂载时添加样式
if (
  typeof document !== "undefined" &&
  !document.getElementById("modern-task-table-styles")
) {
  const styleElement = document.createElement("style");
  styleElement.id = "modern-task-table-styles";
  styleElement.textContent = tableStyles;
  document.head.appendChild(styleElement);
}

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

    // 折叠状态管理
    const [collapsedTasks, setCollapsedTasks] = useState<Set<string>>(
      new Set(),
    );

    // 切换折叠状态
    const toggleCollapse = useCallback((taskId: string) => {
      setCollapsedTasks((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(taskId)) {
          newSet.delete(taskId);
        } else {
          newSet.add(taskId);
        }
        return newSet;
      });
    }, []);

    // 检查任务是否被折叠
    const isTaskCollapsed = useCallback(
      (taskId: string) => {
        return collapsedTasks.has(taskId);
      },
      [collapsedTasks],
    );

    // 检查子任务是否应该显示（递归检查父任务是否被折叠）
    const shouldShowSubTask = useCallback(
      (task: JobTask, allTasks: JobTask[]) => {
        if (!isTreeView) return true;

        let currentTask = task;
        while (currentTask.parent_task_id) {
          const parentTask = allTasks.find(
            (t) => t.id === currentTask.parent_task_id,
          );
          if (!parentTask) break;

          if (isTaskCollapsed(parentTask.id)) {
            return false;
          }
          currentTask = parentTask;
        }
        return true;
      },
      [isTreeView, isTaskCollapsed],
    );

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
          target.closest(".ant-btn") ||
          target.closest(".collapse-icon")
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

      if (isTreeView) {
        // 树形视图：显示扁平化的树形数据，保持层级信息，并应用折叠逻辑
        const allTasks = flattenTreeData(JobTasks);
        return allTasks.filter((task) => shouldShowSubTask(task, allTasks));
      } else {
        // 平铺视图：所有任务都以相同级别显示，不显示层级结构
        const flatData = flattenTreeData(JobTasks);
        return flatData.map((task) => ({ ...task, task_level: 0 }));
      }
    }, [JobTasks, isTreeView, flattenTreeData, shouldShowSubTask]);

    // 检查任务是否有子任务
    const hasSubTasks = useCallback((task: JobTask) => {
      return (
        task.sub_tasks &&
        Array.isArray(task.sub_tasks) &&
        task.sub_tasks.length > 0
      );
    }, []);

    const columns: TableProps<JobTask>["columns"] = useMemo(
      () => [
        {
          title: "标题",
          dataIndex: "title",
          key: "title",
          width: 200,
          ellipsis: true,
          render: (title: string, record: JobTask) => {
            const indentLevel = isTreeView ? record.task_level || 0 : 0;
            const isSubTask = indentLevel > 0;
            const hasChildren = hasSubTasks(record);
            const isCollapsed = isTaskCollapsed(record.id);

            // 树形视图的缩进和连接线
            const getIndentElements = () => {
              const elements = [];
              for (let i = 0; i < indentLevel; i++) {
                elements.push(
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      width: "20px",
                      height: "20px",
                      borderLeft:
                        i === indentLevel - 1
                          ? "2px solid #d9d9d9"
                          : "2px solid transparent",
                      borderBottom:
                        i === indentLevel - 1 ? "2px solid #d9d9d9" : "none",
                      marginRight: "4px",
                      position: "relative",
                    }}
                  />,
                );
              }
              return elements;
            };

            return (
              <div style={{ display: "flex", alignItems: "center" }}>
                {isTreeView && isSubTask && (
                  <div style={{ display: "flex", alignItems: "center" }}>
                    {getIndentElements()}
                    <span
                      style={{
                        display: "inline-block",
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        backgroundColor: "#1890ff",
                        marginRight: "8px",
                      }}
                    />
                  </div>
                )}

                {/* 折叠图标 */}
                {isTreeView && hasChildren && (
                  <span
                    className={`collapse-icon ${isCollapsed ? "collapsed" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCollapse(record.id);
                    }}
                    title={isCollapsed ? "展开子任务" : "折叠子任务"}
                  >
                    {isCollapsed ? <RightOutlined /> : <DownOutlined />}
                  </span>
                )}

                {/* 占位符，保持对齐 */}
                {isTreeView && !hasChildren && (
                  <span style={{ width: "36px", marginRight: "12px" }} />
                )}

                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  {isTreeView && !isSubTask && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "20px",
                        height: "20px",
                        borderRadius: "4px",
                        backgroundColor: "#1890ff",
                        color: "white",
                        fontSize: "12px",
                        fontWeight: "bold",
                        marginRight: "4px",
                      }}
                    >
                      M
                    </span>
                  )}
                  <span
                    style={{
                      fontWeight: isTreeView && isSubTask ? "400" : "600",
                      fontSize: isTreeView && isSubTask ? "13px" : "14px",
                      color: isTreeView && isSubTask ? "#666" : "#262626",
                    }}
                  >
                    {title || ""}
                  </span>
                  {isTreeView && !isSubTask && (
                    <Tag
                      color="blue"
                      style={{
                        fontSize: "11px",
                        lineHeight: "16px",
                        borderRadius: "4px",
                        fontWeight: "500",
                      }}
                    >
                      主任务
                    </Tag>
                  )}
                  {isTreeView && isSubTask && (
                    <Tag
                      color="default"
                      style={{
                        fontSize: "11px",
                        lineHeight: "16px",
                        borderRadius: "4px",
                        backgroundColor: "#f5f5f5",
                        color: "#666",
                        border: "1px solid #e8e8e8",
                      }}
                    >
                      子任务
                    </Tag>
                  )}
                  {isTreeView && hasChildren && (
                    <Tag
                      color="orange"
                      style={{
                        fontSize: "11px",
                        lineHeight: "16px",
                        borderRadius: "4px",
                        fontWeight: "500",
                      }}
                    >
                      {isCollapsed ? "已折叠" : "已展开"}
                    </Tag>
                  )}
                </div>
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
      [
        molds,
        products,
        users,
        currentUserId,
        onAccept,
        onComplete,
        onArchive,
        isTreeView,
        hasSubTasks,
        isTaskCollapsed,
        toggleCollapse,
      ],
    );

    return (
      <>
        {/* 视图模式指示器 */}
        {displayData.length > 0 && (
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: isTreeView ? "#f0f8ff" : "#f9f9f9",
              borderBottom: "1px solid #f0f0f0",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              color: "#666",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "20px",
                height: "20px",
                borderRadius: "50%",
                backgroundColor: isTreeView ? "#1890ff" : "#52c41a",
                color: "white",
                fontSize: "12px",
                fontWeight: "bold",
              }}
            >
              {isTreeView ? "T" : "F"}
            </span>
            <span>
              {isTreeView
                ? `树形视图 - 显示 ${displayData.filter((d) => (d.task_level || 0) === 0).length} 个主任务和 ${displayData.filter((d) => (d.task_level || 0) > 0).length} 个子任务`
                : `平铺视图 - 显示所有 ${displayData.length} 个任务`}
            </span>
            {isTreeView && (
              <span
                style={{ marginLeft: "auto", fontSize: "12px", color: "#999" }}
              >
                点击主任务前的图标可折叠/展开子任务
              </span>
            )}
          </div>
        )}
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
                  style: {
                    padding: "16px 24px",
                    backgroundColor: "#fafafa",
                    borderTop: "1px solid #f0f0f0",
                  },
                }
          }
          onChange={isTreeView ? undefined : onTableChange}
          onRow={(record) => {
            const indentLevel = isTreeView ? record.task_level || 0 : 0;
            const isSubTask = indentLevel > 0;

            return {
              onClick: (event) => handleRowClick(record, event),
              onContextMenu: (event) => handleContextMenu(record, event),
              style: {
                cursor: "pointer",
                backgroundColor:
                  isTreeView && isSubTask
                    ? "rgba(24, 144, 255, 0.02)"
                    : "white",
                borderLeft:
                  isTreeView && isSubTask ? "3px solid #1890ff" : "none",
                borderRadius: isTreeView && isSubTask ? "0 8px 8px 0" : "0",
                transition: "all 0.2s ease",
                position: "relative",
              },
              onMouseEnter: (e: any) => {
                const target = e.currentTarget;
                if (isTreeView && isSubTask) {
                  target.style.backgroundColor = "rgba(24, 144, 255, 0.08)";
                  target.style.transform = "translateX(2px)";
                  target.style.boxShadow = "0 2px 8px rgba(24, 144, 255, 0.15)";
                } else {
                  target.style.backgroundColor = "#fafafa";
                }
              },
              onMouseLeave: (e: any) => {
                const target = e.currentTarget;
                if (isTreeView && isSubTask) {
                  target.style.backgroundColor = "rgba(24, 144, 255, 0.02)";
                  target.style.transform = "translateX(0)";
                  target.style.boxShadow = "none";
                } else {
                  target.style.backgroundColor = "white";
                }
              },
            };
          }}
          scroll={{ x: 1400 }}
          className="modern-task-table"
          size="middle"
          bordered={false}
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
