import React, {
  useState,
  useCallback,
  useMemo,
  memo,
  useRef,
  useEffect,
} from "react";
import { Table, Tag, Menu, Image, Avatar, Button, Space, Checkbox } from "antd";
import type { TableProps } from "antd";
import { userService } from "../../../../api/slice/user";
import {
  EditOutlined,
  DeleteOutlined,
  DownOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { ColumnFilterDropdown } from "./ColumnFilterDropdown";
import { ResizableColumnHeader } from "./ResizableColumnHeader";
import dayjs from "dayjs";
import { JobTask } from "../../../../api/slice/job-task/types";
import { HighlightText } from "../../../../components/HighlightText";
import {
  JobTaskTableColumnsConfig,
  DEFAULT_JOB_TASK_TABLE_COLUMNS,
  JobTaskRowColorsConfig,
} from "../../../../api/slice/user-setting/types";
import { userSettingApi } from "../../../../api/slice/user-setting";
import {
  getDeadlineStatus,
  getDeadlineStatusClassName,
  getRemainingDaysText,
  DEADLINE_STATUS_CONFIG,
} from "../utils/statusHelpers";
import { getEnvironment } from "../../../../common/utils/slice/getEnvironment";
import { useAuthStore } from "../../../../stores/slice/useAuthStore";
// 暂时移除复杂的表格列拖拽功能，专注于设置页面的拖拽

// 防抖函数
const debounce = <T extends (...args: any[]) => any>(
  func: T,
  delay: number,
) => {
  let timeoutId: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
};

// 添加表格的全局样式
const tableStyles = `
  .modern-task-table .ant-table-thead > tr > th {
    background-color: #fafafa !important;
    border-bottom: 2px solid #f0f0f0;
    font-weight: 600;
    color: #262626;
    padding: 16px 12px;
  }
  
  .modern-task-table .ant-table-tbody > tr > td {
    padding: 12px;
    border-bottom: 1px solid #f5f5f5;
    transition: background-color 0.2s ease, color 0.2s ease;
  }
  
  .modern-task-table .ant-table-tbody > tr:last-child > td {
    border-bottom: none;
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

  /* 防止滚动穿透：当鼠标在表格区域时不向外层页面传递滚动 */
  .modern-task-table,
  .modern-task-table .ant-table,
  .modern-task-table .ant-table-container,
  .modern-task-table .ant-table-body,
  .modern-task-table .ant-table-content {
    overscroll-behavior: contain;
  }
  .table-scroll-container {
    overscroll-behavior: contain;
  }

  /* 行颜色样式 */
  .modern-task-table .ant-table-tbody > tr.row-selected > td {
    background-color: rgba(24, 144, 255, 0.18) !important;
  }

  .modern-task-table .ant-table-tbody > tr.row-selected:hover > td {
    background-color: rgba(24, 144, 255, 0.25) !important;
  }

  .modern-task-table .ant-table-tbody > tr.row-style-selected > td {
    box-shadow: none;
  }

  .modern-task-table .ant-table-tbody > tr.row-style-selected::after {
    content: "";
    position: absolute;
    left: 8px;
    top: 50%;
    transform: translateY(-50%);
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #1890ff;
    box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px rgba(24, 144, 255, 0.35);
  }

  /* 默认悬停效果 */
  .modern-task-table .ant-table-tbody > tr:not(.row-selected):hover > td {
    background-color: #f8f9fa !important;
  }

  /* ==================== 截止日期状态样式 ==================== */
  
  /* 临近截止日期 - 橙色背景 */
  .modern-task-table .ant-table-tbody > tr.deadline-approaching > td {
    background-color: rgba(250, 140, 22, 0.06) !important;
  }
  .modern-task-table .ant-table-tbody > tr.deadline-approaching:hover > td {
    background-color: rgba(250, 140, 22, 0.12) !important;
  }
  .modern-task-table .ant-table-tbody > tr.deadline-approaching > td:first-child {
    border-left: 3px solid #fa8c16 !important;
  }
  
  /* 紧急截止日期 - 深橙色背景 */
  .modern-task-table .ant-table-tbody > tr.deadline-urgent > td {
    background-color: rgba(250, 84, 28, 0.06) !important;
  }
  .modern-task-table .ant-table-tbody > tr.deadline-urgent:hover > td {
    background-color: rgba(250, 84, 28, 0.12) !important;
  }
  .modern-task-table .ant-table-tbody > tr.deadline-urgent > td:first-child {
    border-left: 3px solid #fa541c !important;
  }
  
  /* 已过期 - 红色背景 */
  .modern-task-table .ant-table-tbody > tr.deadline-overdue > td {
    background-color: rgba(245, 34, 45, 0.06) !important;
  }
  .modern-task-table .ant-table-tbody > tr.deadline-overdue:hover > td {
    background-color: rgba(245, 34, 45, 0.12) !important;
  }
  .modern-task-table .ant-table-tbody > tr.deadline-overdue > td:first-child {
    border-left: 3px solid #f5222d !important;
  }

  /* 截止日期单元格样式 */
  .deadline-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .deadline-cell .deadline-date {
    font-size: 13px;
    line-height: 1.4;
  }
  .deadline-cell .deadline-info-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .deadline-cell .deadline-remaining {
    font-size: 12px;
    color: #666;
    white-space: nowrap;
  }
  .deadline-cell .deadline-divider {
    color: #d9d9d9;
    font-size: 12px;
    font-weight: 300;
  }
  .deadline-cell .deadline-tag {
    font-size: 11px;
    padding: 0 5px;
    line-height: 18px;
    height: 18px;
    border-radius: 3px;
    margin: 0;
    flex-shrink: 0;
  }
  
  /* 截止日期状态 - 单元格内文字颜色 */
  .deadline-cell-approaching .deadline-date,
  .deadline-cell-approaching .deadline-divider,
  .deadline-cell-approaching .deadline-remaining {
    color: #fa8c16;
  }
  .deadline-cell-urgent .deadline-date,
  .deadline-cell-urgent .deadline-divider,
  .deadline-cell-urgent .deadline-remaining {
    color: #fa541c;
  }
  .deadline-cell-overdue .deadline-date,
  .deadline-cell-overdue .deadline-divider,
  .deadline-cell-overdue .deadline-remaining {
    color: #f5222d;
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

// 移除旧的SortableColumnHeader，使用新的ColumnFilterDropdown和ResizableColumnHeader

interface JobTaskTableProps {
  JobTasks: JobTask[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  isTreeView?: boolean; // 新增：是否为树形视图
  columnsConfig?: JobTaskTableColumnsConfig; // 新增：列配置
  onColumnsConfigChange?: (config: JobTaskTableColumnsConfig) => void; // 新增：列配置变化回调
  onTableChange?: (pagination: any) => void;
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
  onSortChange?: (column: string, direction: "asc" | "desc" | null) => void;
  // 选择相关
  selectedTaskId?: string | null;
  onSelectTask?: (taskId: string | null) => void;
  searchKeyword?: string; // 搜索关键词，用于高亮显示
  // 新增：持久化筛选和排序
  initialFilters?: Record<string, any[]>;
  initialSort?: { column: string | null; direction: "asc" | "desc" | null };
  onFiltersChange?: (filters: Record<string, any[]>) => void;
  onSortConfigChange?: (sort: {
    column: string | null;
    direction: "asc" | "desc" | null;
  }) => void;
  // 新增：行颜色配置
  rowColors?: JobTaskRowColorsConfig;
  // 行多选（样式模式）
  styleSelectionEnabled?: boolean;
  styleSelectedRowKeys?: string[];
  onStyleSelectionToggle?: (taskId: string) => void;
  // 新增：全部展开/折叠控制
  expandAll?: boolean;
  onExpandAllChange?: (expandAll: boolean) => void;
  // 批量编辑模式
  batchEditEnabled?: boolean;
  batchSelectedIds?: string[];
  onBatchSelectionChange?: (selectedIds: string[]) => void;
}

export const JobTaskTable = memo(
  ({
    JobTasks,
    count,
    isLoading,
    queryParams,
    isTreeView = false,
    columnsConfig = DEFAULT_JOB_TASK_TABLE_COLUMNS,
    onColumnsConfigChange,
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
    onSortChange,
    selectedTaskId,
    onSelectTask,
    searchKeyword = "",
    initialFilters,
    initialSort,
    onFiltersChange,
    onSortConfigChange,
    rowColors = {},
    styleSelectionEnabled = false,
    styleSelectedRowKeys = [],
    onStyleSelectionToggle,
    expandAll = true,
    batchEditEnabled = false,
    batchSelectedIds = [],
    onBatchSelectionChange,
  }: JobTaskTableProps) => {
    const authToken = useAuthStore((state) => state.token);
    const apiBaseUrl = useMemo(() => getEnvironment.getUrl() || "", []);

    const buildImageSrc = useCallback(
      (img: any) => {
        if (!img) return undefined;

        const rawUrl = img.url
          ? img.url.startsWith("http")
            ? img.url
            : `${apiBaseUrl.replace(/\/$/, "")}${img.url}`
          : img.base64;

        if (!rawUrl) return undefined;

        if (img.url && authToken) {
          const separator = rawUrl.includes("?") ? "&" : "?";
          return `${rawUrl}${separator}token=${authToken}`;
        }

        return rawUrl;
      },
      [apiBaseUrl, authToken],
    );

    // 生成安全的 CSS 类名（将特殊字符转换为下划线）
    const getSafeClassName = useCallback((id: string) => {
      return id.replace(/[^a-zA-Z0-9-_]/g, "_");
    }, []);

    // 生成动态行颜色样式
    const rowColorStyles = useMemo(() => {
      const styles: string[] = [];
      Object.entries(rowColors).forEach(([taskId, colorConfig]) => {
        if (colorConfig?.backgroundColor || colorConfig?.textColor) {
          const bgColor = colorConfig.backgroundColor;
          const textColor = colorConfig.textColor;
          const safeId = getSafeClassName(taskId);

          if (bgColor) {
            // 基础背景色
            styles.push(`
              .modern-task-table .ant-table-tbody > tr.row-color-${safeId} > td {
                background-color: ${bgColor} !important;
              }
            `);
            // 悬停时稍微加深
            styles.push(`
              .modern-task-table .ant-table-tbody > tr.row-color-${safeId}:not(.row-selected):hover > td {
                filter: brightness(0.95);
                background-color: ${bgColor} !important;
              }
            `);
          }

          if (textColor) {
            styles.push(`
              .modern-task-table .ant-table-tbody > tr.row-color-${safeId} > td {
                color: ${textColor} !important;
              }
              .modern-task-table .ant-table-tbody > tr.row-color-${safeId} > td span,
              .modern-task-table .ant-table-tbody > tr.row-color-${safeId} > td a,
              .modern-task-table .ant-table-tbody > tr.row-color-${safeId} > td .ant-tag {
                color: ${textColor} !important;
              }
            `);
          }
        }
      });
      return styles.join("\n");
    }, [rowColors, getSafeClassName]);

    // 注入动态样式
    useEffect(() => {
      const styleId = "job-task-row-colors";
      let styleEl = document.getElementById(styleId) as HTMLStyleElement;
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = rowColorStyles;

      return () => {
        // 组件卸载时不移除样式，因为可能会立即重新挂载
      };
    }, [rowColorStyles]);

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

    // 排序状态
    const [sortConfig, setSortConfig] = useState<{
      column: string | null;
      direction: "asc" | "desc" | null;
    }>({
      column: null,
      direction: null,
    });

    // 筛选状态
    const [filters, setFilters] = useState<Record<string, any[]>>({});

    // 用于判断用户是否开始操作（区分初始同步和用户操作）
    const userHasInteractedRef = useRef(false);

    // 用于跟踪上次同步的初始值（避免重复同步相同值）
    const lastSyncedFiltersRef = useRef<string>("");
    const lastSyncedSortRef = useRef<string>("");

    // 当 props 中的筛选初始值变化时同步到内部状态
    useEffect(() => {
      if (initialFilters) {
        const filtersStr = JSON.stringify(initialFilters);
        // 只有当值真正变化且有内容时才同步
        if (
          filtersStr !== lastSyncedFiltersRef.current &&
          Object.keys(initialFilters).length > 0
        ) {
          console.log("Syncing filters from props:", initialFilters);
          setFilters(initialFilters);
          lastSyncedFiltersRef.current = filtersStr;
        }
      }
    }, [initialFilters]);

    // 当 props 中的排序初始值变化时同步到内部状态
    useEffect(() => {
      if (initialSort) {
        const sortStr = JSON.stringify(initialSort);
        // 只有当值真正变化且有排序列时才同步
        if (
          sortStr !== lastSyncedSortRef.current &&
          initialSort.column !== null
        ) {
          console.log("Syncing sort from props:", initialSort);
          setSortConfig(initialSort);
          lastSyncedSortRef.current = sortStr;
        }
      }
    }, [initialSort]);

    // 包装 setSortConfig 以标记用户交互
    const updateSortConfig = useCallback(
      (newSort: {
        column: string | null;
        direction: "asc" | "desc" | null;
      }) => {
        userHasInteractedRef.current = true;
        setSortConfig(newSort);
      },
      [],
    );

    // 当 filters 变化时通知父组件（仅在用户操作后）
    useEffect(() => {
      if (userHasInteractedRef.current && onFiltersChange) {
        onFiltersChange(filters);
      }
    }, [filters, onFiltersChange]);

    // 当 sortConfig 变化时通知父组件（仅在用户操作后）
    useEffect(() => {
      if (userHasInteractedRef.current && onSortConfigChange) {
        onSortConfigChange(sortConfig);
      }
    }, [sortConfig, onSortConfigChange]);

    // 稳定化filter数组引用，避免无限循环
    const stableFilters = useMemo(
      () => ({
        title: filters.title || [],
        priority: filters.priority || [],
        task_content: filters.task_content || [],
        status: filters.status || [],
        task_type: filters.task_type || [],
        assigned_to_id: filters.assigned_to_id || [],
      }),
      [
        filters.title,
        filters.priority,
        filters.task_content,
        filters.status,
        filters.task_type,
        filters.assigned_to_id,
      ],
    );

    // 折叠状态管理 - 初始状态根据 expandAll 决定
    const [collapsedTasks, setCollapsedTasks] = useState<Set<string>>(() => {
      if (expandAll) {
        return new Set(); // 全部展开
      }
      // 全部折叠：收集所有有子任务的任务ID
      const parentIds = new Set<string>();
      const collectParentIds = (tasks: JobTask[]) => {
        tasks.forEach((task) => {
          if (task.sub_tasks && task.sub_tasks.length > 0) {
            parentIds.add(task.id);
            collectParentIds(task.sub_tasks);
          }
        });
      };
      collectParentIds(JobTasks);
      return parentIds;
    });

    // 响应 expandAll 变化
    useEffect(() => {
      if (expandAll) {
        // 全部展开：清空折叠集合
        setCollapsedTasks(new Set());
      } else {
        // 全部折叠：收集所有有子任务的任务ID
        const parentIds = new Set<string>();
        const collectParentIds = (tasks: JobTask[]) => {
          tasks.forEach((task) => {
            if (task.sub_tasks && task.sub_tasks.length > 0) {
              parentIds.add(task.id);
              collectParentIds(task.sub_tasks);
            }
          });
        };
        collectParentIds(JobTasks);
        setCollapsedTasks(parentIds);
      }
    }, [expandAll, JobTasks]);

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

    // 任务类型中文映射
    const getTaskTypeText = (taskType: string): string => {
      const typeMap: Record<string, string> = {
        mold_modification: "改模",
        new_mold: "新模",
        product: "产品",
        other: "其它",
      };
      return typeMap[taskType] || taskType;
    };

    // 任务类型颜色映射（用于视觉一致的胶囊）
    const getTaskTypeColor = (taskType: string): string => {
      const colorMap: Record<string, string> = {
        mold_modification: "purple",
        new_mold: "geekblue",
        product: "cyan",
        other: "default",
      };
      return colorMap[taskType] || "default";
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

    // 负责人显示名称（用于筛选下拉框）
    const getAssignedToText = useCallback(
      (userId: string | null): string => {
        if (!userId) return "未分配";
        const user = users.find((u) => u.id === userId);
        if (!user) return "未找到";
        return user.nickname || user.username || user.full_name || "未知";
      },
      [users],
    );

    // 备注颜色映射
    const getNotesColor = (notes: string): string => {
      const colorMap: Record<string, string> = {
        notes: "default",
      };
      return colorMap[notes] || "default";
    };

    const handleRowDoubleClick = useCallback(
      (record: JobTask, event: React.MouseEvent) => {
        // 仅处理鼠标左键双击
        if ((event as React.MouseEvent).button !== 0) return;

        // 检查是否点击了特定元素，如果是则阻止
        const target = event.target as HTMLElement;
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
    // 重要：递归计算正确的 task_level
    const flattenTreeData = useCallback((treeData: JobTask[]): JobTask[] => {
      if (!Array.isArray(treeData)) {
        return [];
      }

      const flattened: JobTask[] = [];

      const flattenNode = (node: JobTask, level: number = 0) => {
        if (!node || typeof node !== "object") {
          return;
        }

        // 创建新对象，确保 task_level 正确
        const nodeWithLevel = {
          ...node,
          task_level: level,
        };

        flattened.push(nodeWithLevel);

        // 递归处理子任务，层级 +1
        if (
          node.sub_tasks &&
          Array.isArray(node.sub_tasks) &&
          node.sub_tasks.length > 0
        ) {
          node.sub_tasks.forEach((subTask) => flattenNode(subTask, level + 1));
        }
      };

      // 顶级任务从 level 0 开始
      treeData.forEach((task) => flattenNode(task, 0));
      return flattened;
    }, []);

    // 应用筛选逻辑
    const filteredData = useMemo(() => {
      if (!Array.isArray(JobTasks)) {
        return [];
      }

      let filtered = JobTasks;

      // 应用列筛选
      Object.entries(filters).forEach(([columnKey, filterValues]) => {
        if (filterValues && filterValues.length > 0) {
          filtered = filtered.filter((item) => {
            const value = (item as any)[columnKey];
            // 处理 null/undefined 值
            if (value === null || value === undefined) {
              return (
                filterValues.includes(null) || filterValues.includes("(空白)")
              );
            }
            // 检查原始值和字符串值
            return (
              filterValues.includes(value) ||
              filterValues.includes(String(value))
            );
          });
        }
      });

      return filtered;
    }, [JobTasks, filters]);

    // 排序比较函数
    const sortData = useCallback(
      (data: JobTask[]): JobTask[] => {
        if (!sortConfig.column || !sortConfig.direction) {
          return data;
        }

        const { column, direction } = sortConfig;

        return [...data].sort((a, b) => {
          const aValue = (a as any)[column];
          const bValue = (b as any)[column];

          // 处理 null/undefined 值
          if (aValue === null || aValue === undefined) {
            return direction === "asc" ? 1 : -1;
          }
          if (bValue === null || bValue === undefined) {
            return direction === "asc" ? -1 : 1;
          }

          // 日期类型比较
          if (column.includes("_at") || column.includes("date")) {
            const dateA = new Date(aValue).getTime();
            const dateB = new Date(bValue).getTime();
            return direction === "asc" ? dateA - dateB : dateB - dateA;
          }

          // 优先级排序（特殊处理）
          if (column === "priority") {
            const priorityOrder: Record<string, number> = {
              urgent: 4,
              high: 3,
              medium: 2,
              low: 1,
            };
            const orderA = priorityOrder[aValue] || 0;
            const orderB = priorityOrder[bValue] || 0;
            return direction === "asc" ? orderA - orderB : orderB - orderA;
          }

          // 负责人排序（按用户显示名称排序）
          if (column === "assigned_to_id") {
            const userA = users.find((u) => u.id === aValue);
            const userB = users.find((u) => u.id === bValue);
            const nameA =
              userA?.nickname || userA?.username || userA?.full_name || "";
            const nameB =
              userB?.nickname || userB?.username || userB?.full_name || "";
            const comparison = nameA.localeCompare(nameB, "zh-CN");
            return direction === "asc" ? comparison : -comparison;
          }

          // 字符串比较
          if (typeof aValue === "string" && typeof bValue === "string") {
            const comparison = aValue.localeCompare(bValue, "zh-CN");
            return direction === "asc" ? comparison : -comparison;
          }

          // 数字比较
          if (typeof aValue === "number" && typeof bValue === "number") {
            return direction === "asc" ? aValue - bValue : bValue - aValue;
          }

          // 默认比较
          const strA = String(aValue);
          const strB = String(bValue);
          const comparison = strA.localeCompare(strB, "zh-CN");
          return direction === "asc" ? comparison : -comparison;
        });
      },
      [sortConfig, users],
    );

    // 递归排序树形数据（保持父子关系）
    const sortTreeData = useCallback(
      (treeData: JobTask[]): JobTask[] => {
        if (!sortConfig.column || !sortConfig.direction) {
          return treeData;
        }

        // 先对当前层级排序
        const sortedData = sortData([...treeData]);

        // 递归排序子任务
        return sortedData.map((task) => {
          if (task.sub_tasks && task.sub_tasks.length > 0) {
            return {
              ...task,
              sub_tasks: sortTreeData(task.sub_tasks),
            };
          }
          return task;
        });
      },
      [sortConfig, sortData],
    );

    // 获取要显示的数据
    const displayData = useMemo(() => {
      if (!Array.isArray(filteredData)) {
        return [];
      }

      let result: JobTask[];

      if (isTreeView) {
        // 树形视图：先对树形数据进行递归排序，保持层级关系
        const sortedTreeData = sortTreeData(filteredData);
        // 然后扁平化，保持层级信息，并应用折叠逻辑
        const allTasks = flattenTreeData(sortedTreeData);
        result = allTasks.filter((task) => shouldShowSubTask(task, allTasks));
      } else {
        // 平铺视图：所有任务都以相同级别显示，不显示层级结构
        const flatData = flattenTreeData(filteredData);
        const flatResult = flatData.map((task) => ({ ...task, task_level: 0 }));
        // 平铺视图可以全局排序
        result = sortData(flatResult);
      }

      return result;
    }, [
      filteredData,
      isTreeView,
      flattenTreeData,
      shouldShowSubTask,
      sortData,
      sortTreeData,
    ]);

    // 检查任务是否有子任务
    const hasSubTasks = useCallback((task: JobTask) => {
      return (
        task.sub_tasks &&
        Array.isArray(task.sub_tasks) &&
        task.sub_tasks.length > 0
      );
    }, []);

    // 处理列排序
    const handleSort = useCallback(
      (columnKey: string, direction: "asc" | "desc" | null) => {
        updateSortConfig({
          column: direction ? columnKey : null,
          direction,
        });

        if (onSortChange) {
          onSortChange(columnKey, direction);
        }
      },
      [onSortChange, updateSortConfig],
    );

    // 处理列筛选
    const handleFilter = useCallback((columnKey: string, values: any[]) => {
      userHasInteractedRef.current = true;
      setFilters((prev) => ({
        ...prev,
        [columnKey]: values,
      }));
    }, []);

    // 清除筛选
    const handleClearFilter = useCallback((columnKey: string) => {
      userHasInteractedRef.current = true;
      setFilters((prev) => {
        const newFilters = { ...prev };
        delete newFilters[columnKey];
        return newFilters;
      });
    }, []);

    // 处理列宽度变化 - 使用防抖优化性能
    const handleColumnWidthChange = useCallback(
      (columnKey: string, width: number) => {
        // 立即更新本地配置以提供流畅的视觉反馈
        const newConfig = {
          ...columnsConfig,
          [columnKey]: {
            ...columnsConfig[columnKey],
            width,
          },
        };

        // 立即更新UI
        if (onColumnsConfigChange) {
          onColumnsConfigChange(newConfig);
        }
      },
      [columnsConfig, onColumnsConfigChange],
    );

    // 防抖保存到后端
    const debouncedSaveWidth = useMemo(
      () =>
        debounce(async (columnKey: string, width: number) => {
          try {
            const newConfig = {
              ...columnsConfig,
              [columnKey]: {
                ...columnsConfig[columnKey],
                width,
              },
            };
            await userSettingApi.updateJobTaskTableColumns(newConfig);
          } catch (error) {
            console.error("Failed to save column width:", error);
          }
        }, 500), // 500ms防抖
      [columnsConfig],
    );

    // 包装函数，同时处理即时更新和防抖保存
    const handleColumnWidthChangeWithDebounce = useCallback(
      (columnKey: string, width: number) => {
        handleColumnWidthChange(columnKey, width);
        debouncedSaveWidth(columnKey, width);
      },
      [handleColumnWidthChange, debouncedSaveWidth],
    );

    // 批量选择处理
    const handleBatchSelectAll = useCallback(
      (checked: boolean) => {
        if (!onBatchSelectionChange) return;
        if (checked) {
          // 选中所有可见的任务
          const allIds = displayData.map((task) => task.id);
          onBatchSelectionChange(allIds);
        } else {
          onBatchSelectionChange([]);
        }
      },
      [displayData, onBatchSelectionChange],
    );

    const handleBatchSelectOne = useCallback(
      (taskId: string, checked: boolean) => {
        if (!onBatchSelectionChange) return;
        if (checked) {
          onBatchSelectionChange([...batchSelectedIds, taskId]);
        } else {
          onBatchSelectionChange(
            batchSelectedIds.filter((id) => id !== taskId),
          );
        }
      },
      [batchSelectedIds, onBatchSelectionChange],
    );

    const isAllSelected = useMemo(() => {
      if (displayData.length === 0) return false;
      return displayData.every((task) => batchSelectedIds.includes(task.id));
    }, [displayData, batchSelectedIds]);

    const isIndeterminate = useMemo(() => {
      if (displayData.length === 0) return false;
      const selectedCount = displayData.filter((task) =>
        batchSelectedIds.includes(task.id),
      ).length;
      return selectedCount > 0 && selectedCount < displayData.length;
    }, [displayData, batchSelectedIds]);

    // 根据配置过滤和排序列
    const columns: TableProps<JobTask>["columns"] = useMemo(() => {
      // 批量选择列
      const batchSelectColumn = batchEditEnabled
        ? [
            {
              title: (
                <Checkbox
                  checked={isAllSelected}
                  indeterminate={isIndeterminate}
                  onChange={(e) => handleBatchSelectAll(e.target.checked)}
                />
              ),
              dataIndex: "batch_select",
              key: "batch_select",
              width: 48,
              fixed: "left" as const,
              render: (_: any, record: JobTask) => (
                <Checkbox
                  checked={batchSelectedIds.includes(record.id)}
                  onChange={(e) =>
                    handleBatchSelectOne(record.id, e.target.checked)
                  }
                  onClick={(e) => e.stopPropagation()}
                />
              ),
            },
          ]
        : [];

      const allColumns = [
        ...batchSelectColumn,
        {
          title: (
            <ResizableColumnHeader
              title={
                <ColumnFilterDropdown
                  column={{
                    title: "标题",
                    dataIndex: "title",
                    key: "title",
                    filterable: columnsConfig.title?.filterable,
                    sortable: columnsConfig.title?.sortable,
                  }}
                  data={JobTasks}
                  onFilter={handleFilter}
                  onSort={handleSort}
                  onClearFilter={handleClearFilter}
                  currentFilter={stableFilters.title}
                  currentSort={sortConfig}
                >
                  <span>标题</span>
                </ColumnFilterDropdown>
              }
              width={columnsConfig.title?.width || 20}
              minWidth={columnsConfig.title?.minWidth || 20}
              maxWidth={columnsConfig.title?.maxWidth || 400}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("title", width)
              }
            />
          ),
          dataIndex: "title",
          key: "title",
          width: columnsConfig.title?.width || 20,
          ellipsis: true,
          render: (title: string, record: JobTask) => {
            // 使用 task_level，如果为 undefined 则根据 parent_task_id 推断
            let indentLevel = isTreeView ? (record.task_level ?? 0) : 0;

            // 如果 task_level 为 0 但有 parent_task_id，说明数据可能有问题，至少应该是 1
            if (indentLevel === 0 && record.parent_task_id && isTreeView) {
              indentLevel = 1; // 至少是一级子任务
            }

            const isSubTask = indentLevel > 0;
            const hasChildren = hasSubTasks(record);
            const isCollapsed = isTaskCollapsed(record.id);

            // 调试：打印前几个任务的信息
            // if (
            //   [
            //     "测试",
            //     "胶厚处理",
            //     "层级3",
            //     "外观定义",
            //     "改模",
            //     "配件订购",
            //   ].includes(record.title || "")
            // ) {
            //   console.log(`📊 [${record.title}]`, {
            //     task_level: record.task_level,
            //     indentLevel,
            //     isSubTask,
            //     parent_task_id: record.parent_task_id,
            //     hasChildren,
            //     sub_tasks_count: record.sub_tasks?.length || 0,
            //   });
            // }

            // 根据层级获取字体样式
            const getTitleStyle = (level: number) => {
              const styles = [
                { fontWeight: "600", fontSize: "14px", color: "#262626" }, // 顶级任务 (level 0)
                { fontWeight: "500", fontSize: "13.5px", color: "#434343" }, // L1 (level 1)
                { fontWeight: "500", fontSize: "13px", color: "#595959" }, // L2 (level 2)
                { fontWeight: "400", fontSize: "12.5px", color: "#8c8c8c" }, // L3+ (level 3+)
              ];
              return styles[Math.min(level, styles.length - 1)];
            };

            const titleStyle = getTitleStyle(indentLevel);

            // 缩进宽度：每级 16px
            const INDENT_WIDTH = 16;
            // 计算当前任务的缩进
            const indentPadding = isTreeView ? indentLevel * INDENT_WIDTH : 0;

            return (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  position: "relative",
                  // 根据层级计算左边距
                  marginLeft: `${indentPadding}px`,
                }}
                onClick={() => {
                  console.log("🔍 Task clicked:", {
                    id: record.id,
                    title: record.title,
                    task_level: record.task_level,
                    indentLevel,
                    indentPadding,
                    parent_task_id: record.parent_task_id,
                    sub_tasks: record.sub_tasks?.length || 0,
                  });
                }}
              >
                {/* 折叠图标或占位符 */}
                {isTreeView && (
                  <>
                    {hasChildren ? (
                      <span
                        className={`collapse-icon ${isCollapsed ? "collapsed" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCollapse(record.id);
                        }}
                        title={isCollapsed ? "展开子任务" : "折叠子任务"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "24px",
                          height: "24px",
                          marginRight: "8px",
                          cursor: "pointer",
                          borderRadius: "4px",
                          transition: "all 0.2s",
                          backgroundColor: isCollapsed ? "#f5f5f5" : "#e6f7ff",
                          color: isCollapsed ? "#8c8c8c" : "#1890ff",
                          flexShrink: 0,
                        }}
                      >
                        {isCollapsed ? <RightOutlined /> : <DownOutlined />}
                      </span>
                    ) : (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "24px",
                          height: "24px",
                          marginRight: "8px",
                          flexShrink: 0,
                          color: isSubTask ? "#1890ff" : "#d9d9d9",
                          fontSize: isSubTask ? "16px" : "14px",
                          fontWeight: isSubTask ? "bold" : "normal",
                        }}
                      >
                        {isSubTask ? "└" : "●"}
                      </span>
                    )}
                  </>
                )}

                {/* 任务标题 */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      fontWeight: titleStyle.fontWeight,
                      fontSize: titleStyle.fontSize,
                      color: titleStyle.color,
                      lineHeight: "22px",
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <HighlightText text={title || ""} keyword={searchKeyword} />
                  </span>
                  {/* 子任务数量标识 */}
                  {isTreeView && hasChildren && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "0 8px",
                        height: "20px",
                        borderRadius: "10px",
                        backgroundColor:
                          indentLevel === 0 ? "#e6f7ff" : "#f0f0f0",
                        color: indentLevel === 0 ? "#1890ff" : "#595959",
                        fontSize: "11px",
                        fontWeight: "600",
                        flexShrink: 0,
                        border:
                          indentLevel === 0 ? "1px solid #91d5ff" : "none",
                      }}
                      title={`包含 ${record.sub_tasks?.length || 0} 个子任务`}
                    >
                      {record.sub_tasks?.length || 0}
                    </span>
                  )}
                </div>
              </div>
            );
          },
        },
        {
          title: (
            <ResizableColumnHeader
              title={
                <ColumnFilterDropdown
                  column={{
                    title: "优先级",
                    dataIndex: "priority",
                    key: "priority",
                    filterable: columnsConfig.priority?.filterable,
                    sortable: columnsConfig.priority?.sortable,
                  }}
                  data={JobTasks}
                  onFilter={handleFilter}
                  onSort={handleSort}
                  onClearFilter={handleClearFilter}
                  currentFilter={stableFilters.priority}
                  currentSort={sortConfig}
                  valueFormatter={getPriorityText}
                >
                  <span>优先级</span>
                </ColumnFilterDropdown>
              }
              width={columnsConfig.priority?.width || 20}
              minWidth={columnsConfig.priority?.minWidth || 20}
              maxWidth={columnsConfig.priority?.maxWidth || 200}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("priority", width)
              }
            />
          ),
          dataIndex: "priority",
          key: "priority",
          width: columnsConfig.priority?.width || 20,
          render: (priority: string) => (
            <Tag color={getPriorityColor(priority)}>
              {getPriorityText(priority)}
            </Tag>
          ),
        },
        {
          title: (
            <ResizableColumnHeader
              title={
                <ColumnFilterDropdown
                  column={{
                    title: "任务内容",
                    dataIndex: "task_content",
                    key: "task_content",
                    filterable: columnsConfig.task_content?.filterable,
                    sortable: columnsConfig.task_content?.sortable,
                  }}
                  data={JobTasks}
                  onFilter={handleFilter}
                  onSort={handleSort}
                  onClearFilter={handleClearFilter}
                  currentFilter={stableFilters.task_content}
                  currentSort={sortConfig}
                >
                  <span>任务内容</span>
                </ColumnFilterDropdown>
              }
              width={columnsConfig.task_content?.width || 20}
              minWidth={columnsConfig.task_content?.minWidth || 20}
              maxWidth={columnsConfig.task_content?.maxWidth || 300}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("task_content", width)
              }
            />
          ),
          dataIndex: "task_content",
          key: "task_content",
          width: columnsConfig.task_content?.width || 20,
          ellipsis: true,
          render: (task_content: string) => {
            return (
              <HighlightText
                text={task_content || ""}
                keyword={searchKeyword}
              />
            );
          },
        },
        {
          title: (
            <ResizableColumnHeader
              title="任务图片"
              width={columnsConfig.images?.width || 20}
              minWidth={columnsConfig.images?.minWidth || 20}
              maxWidth={columnsConfig.images?.maxWidth || 150}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("images", width)
              }
            />
          ),
          dataIndex: "images",
          key: "images",
          width: columnsConfig.images?.width || 20,
          render: (images?: JobTask["images"]) => {
            if (!images || images.length === 0) {
              return <span style={{ color: "#999" }}>无图片</span>;
            }

            const previewItems = images
              .map((img) => {
                const src = buildImageSrc(img);
                if (!src) return null;
                return { src, alt: img?.name || "image" };
              })
              .filter(Boolean) as { src: string; alt: string }[];

            if (previewItems.length === 0) {
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ color: "#1890ff", fontSize: "12px" }}>📎</span>
                  <span style={{ color: "#666", fontSize: "12px" }}>
                    {images.length}个文件
                  </span>
                </div>
              );
            }

            const firstImageSrc = previewItems[0]?.src;

            return firstImageSrc ? (
              <div
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onMouseUp={(e) => e.stopPropagation()}
                data-image-container="true"
                style={{ display: "inline-block", position: "relative" }}
              >
                <Image.PreviewGroup items={previewItems}>
                  <Image
                    width={50}
                    height={50}
                    src={firstImageSrc}
                    style={{ objectFit: "cover", borderRadius: 4 }}
                    fallback="data:image/png;base64,aaaa=="
                    placeholder={
                      <div
                        style={{
                          width: 50,
                          height: 50,
                          background: "#f0f0f0",
                        }}
                      />
                    }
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
            ) : (
              <span style={{ color: "#999" }}>无图片</span>
            );
          },
        },
        {
          title: (
            <ResizableColumnHeader
              title={
                <ColumnFilterDropdown
                  column={{
                    title: "状态",
                    dataIndex: "status",
                    key: "status",
                    filterable: columnsConfig.status?.filterable,
                    sortable: columnsConfig.status?.sortable,
                  }}
                  data={JobTasks}
                  onFilter={handleFilter}
                  onSort={handleSort}
                  onClearFilter={handleClearFilter}
                  currentFilter={stableFilters.status}
                  currentSort={sortConfig}
                  valueFormatter={getStatusText}
                >
                  <span>状态</span>
                </ColumnFilterDropdown>
              }
              width={columnsConfig.status?.width || 20}
              minWidth={columnsConfig.status?.minWidth || 20}
              maxWidth={columnsConfig.status?.maxWidth || 150}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("status", width)
              }
            />
          ),
          dataIndex: "status",
          key: "status",
          width: columnsConfig.status?.width || 20,
          render: (status: string) => (
            <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
          ),
        },
        {
          title: (
            <ResizableColumnHeader
              title={
                <ColumnFilterDropdown
                  column={{
                    title: "任务类型",
                    dataIndex: "task_type",
                    key: "task_type",
                    filterable: columnsConfig.task_type?.filterable !== false,
                    sortable: columnsConfig.task_type?.sortable !== false,
                  }}
                  data={JobTasks}
                  onFilter={handleFilter}
                  onSort={handleSort}
                  onClearFilter={handleClearFilter}
                  currentFilter={stableFilters.task_type}
                  currentSort={sortConfig}
                  valueFormatter={getTaskTypeText}
                >
                  <span>任务类型</span>
                </ColumnFilterDropdown>
              }
              width={columnsConfig.task_type?.width || 20}
              minWidth={columnsConfig.task_type?.minWidth || 20}
              maxWidth={columnsConfig.task_type?.maxWidth || 200}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("task_type", width)
              }
            />
          ),
          dataIndex: "task_type",
          key: "task_type",
          align: "center" as const,
          width: columnsConfig.task_type?.width || 20,
          onCell: () => ({
            style: {
              whiteSpace: "nowrap",
            },
          }),
          render: (taskType: string) => (
            <Tag
              color={getTaskTypeColor(taskType)}
              style={{
                display: "inline-block",
                minWidth: 56,
                textAlign: "center",
                whiteSpace: "nowrap",
              }}
            >
              {getTaskTypeText(taskType)}
            </Tag>
          ),
        },
        {
          title: (
            <ResizableColumnHeader
              title="操作"
              width={columnsConfig.actions?.width || 20}
              minWidth={columnsConfig.actions?.minWidth}
              maxWidth={columnsConfig.actions?.maxWidth}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("actions", width)
              }
            />
          ),
          key: "actions",
          width: columnsConfig.actions?.width,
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
          title: (
            <ResizableColumnHeader
              title="模具"
              width={columnsConfig.mold_id?.width || 20}
              minWidth={columnsConfig.mold_id?.minWidth || 20}
              maxWidth={columnsConfig.mold_id?.maxWidth || 350}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("mold_id", width)
              }
            />
          ),
          dataIndex: "mold_id",
          key: "mold_id",
          width: columnsConfig.mold_id?.width || 20,
          render: (moldId?: string) => {
            const mold = molds.find((m) => m.id === moldId);
            if (!mold) return "-";

            return (
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: "500",
                      color: "#262626",
                    }}
                  >
                    {mold.mold_name}
                  </div>
                  <div style={{ fontSize: "12px", color: "#666" }}>
                    {mold.mold_number}
                  </div>
                </div>
                {mold.image_data && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onMouseUp={(e) => e.stopPropagation()}
                    data-image-container="true"
                    style={{ display: "inline-block", flexShrink: 0 }}
                  >
                    <Image
                      width={40}
                      height={40}
                      src={`data:image/jpeg;base64,${mold.image_data}`}
                      style={{ objectFit: "cover", borderRadius: 4 }}
                      fallback="data:image/png;base64,iVBORw=="
                    />
                  </div>
                )}
              </div>
            );
          },
        },
        {
          title: (
            <ResizableColumnHeader
              title="产品"
              width={columnsConfig.product_id?.width || 20}
              minWidth={columnsConfig.product_id?.minWidth || 20}
              maxWidth={columnsConfig.product_id?.maxWidth || 250}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("product_id", width)
              }
            />
          ),
          dataIndex: "product_id",
          key: "product_id",
          width: columnsConfig.product_id?.width || 20,
          render: (productId?: string) => {
            const product = products.find((p) => p.id === productId);
            return product
              ? `${product.product_name} (${product.product_number})`
              : "-";
          },
        },
        {
          title: (
            <ResizableColumnHeader
              title={
                <ColumnFilterDropdown
                  column={{
                    title: "负责人",
                    dataIndex: "assigned_to_id",
                    key: "assigned_to_id",
                    filterable:
                      columnsConfig.assigned_to_id?.filterable !== false,
                    sortable: columnsConfig.assigned_to_id?.sortable !== false,
                  }}
                  data={JobTasks}
                  onFilter={handleFilter}
                  onSort={handleSort}
                  onClearFilter={handleClearFilter}
                  currentFilter={stableFilters.assigned_to_id}
                  currentSort={sortConfig}
                  valueFormatter={getAssignedToText}
                >
                  <span>负责人</span>
                </ColumnFilterDropdown>
              }
              width={columnsConfig.assigned_to_id?.width || 20}
              minWidth={columnsConfig.assigned_to_id?.minWidth || 20}
              maxWidth={columnsConfig.assigned_to_id?.maxWidth || 200}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("assigned_to_id", width)
              }
            />
          ),
          dataIndex: "assigned_to_id",
          key: "assigned_to_id",
          width: columnsConfig.assigned_to_id?.width || 20,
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
          title: (
            <ResizableColumnHeader
              title="接手时间"
              width={columnsConfig.accepted_at?.width || 20}
              minWidth={columnsConfig.accepted_at?.minWidth || 20}
              maxWidth={columnsConfig.accepted_at?.maxWidth || 180}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("accepted_at", width)
              }
            />
          ),
          dataIndex: "accepted_at",
          key: "accepted_at",
          width: columnsConfig.accepted_at?.width || 20,
          render: (date: string) =>
            date ? dayjs(date).format("MM-DD HH:mm") : "-",
        },
        {
          title: (
            <ResizableColumnHeader
              title="要求完成"
              width={columnsConfig.required_completion_at?.width || 20}
              minWidth={columnsConfig.required_completion_at?.minWidth || 20}
              maxWidth={columnsConfig.required_completion_at?.maxWidth || 150}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce(
                  "required_completion_at",
                  width,
                )
              }
            />
          ),
          dataIndex: "required_completion_at",
          key: "required_completion_at",
          width: columnsConfig.required_completion_at?.width || 20,
          render: (date: string | undefined, record: JobTask) => {
            if (!date) return "-";

            const deadlineStatus = getDeadlineStatus(date, record.status);
            const statusConfig = DEADLINE_STATUS_CONFIG[deadlineStatus];
            const remainingText = getRemainingDaysText(date);
            const isWarning = deadlineStatus !== "normal";

            return (
              <div
                className={`deadline-cell ${isWarning ? `deadline-cell-${deadlineStatus}` : ""}`}
              >
                {/* 第一行：日期 */}
                <div className="deadline-date">
                  {dayjs(date).format("MM-DD")}
                </div>
                {/* 第二行：剩余天数 | 标签 */}
                {(remainingText || isWarning) && (
                  <div className="deadline-info-row">
                    {remainingText && (
                      <span className="deadline-remaining">
                        {remainingText}
                      </span>
                    )}
                    {remainingText && isWarning && (
                      <span className="deadline-divider">|</span>
                    )}
                    {isWarning && (
                      <Tag
                        color={statusConfig.tagColor}
                        className="deadline-tag"
                      >
                        {statusConfig.label}
                      </Tag>
                    )}
                  </div>
                )}
              </div>
            );
          },
        },
        {
          title: (
            <ResizableColumnHeader
              title="产品更新"
              width={columnsConfig.product_update_status?.width || 20}
              minWidth={columnsConfig.product_update_status?.minWidth || 20}
              maxWidth={columnsConfig.product_update_status?.maxWidth || 150}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce(
                  "product_update_status",
                  width,
                )
              }
            />
          ),
          dataIndex: "product_update_status",
          key: "product_update_status",
          width: columnsConfig.product_update_status?.width || 20,
          render: (status: string) => (
            <Tag color={getProductUpdateStatusColor(status)}>
              {getProductUpdateStatusText(status)}
            </Tag>
          ),
        },
        {
          title: (
            <ResizableColumnHeader
              title="图纸上传"
              width={columnsConfig.drawing_upload_status?.width || 20}
              minWidth={columnsConfig.drawing_upload_status?.minWidth || 20}
              maxWidth={columnsConfig.drawing_upload_status?.maxWidth || 150}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce(
                  "drawing_upload_status",
                  width,
                )
              }
            />
          ),
          dataIndex: "drawing_upload_status",
          key: "drawing_upload_status",
          width: columnsConfig.drawing_upload_status?.width || 20,
          render: (status: string) => (
            <Tag color={getDrawingUploadStatusColor(status)}>
              {getDrawingUploadStatusText(status)}
            </Tag>
          ),
        },
        {
          title: (
            <ResizableColumnHeader
              title="备注"
              width={columnsConfig.notes?.width || 20}
              onWidthChange={(width) =>
                handleColumnWidthChangeWithDebounce("notes", width)
              }
            />
          ),
          dataIndex: "notes",
          key: "notes",
          width: columnsConfig.notes?.width || 20,
          render: (notes: string) => (
            <span style={{ color: getNotesColor(notes) }}>{notes}</span>
          ),
        },
      ];

      // 根据配置过滤和排序列
      return allColumns
        .filter((column) => {
          // 批量选择列始终显示
          if (column.key === "batch_select") return true;
          const config = columnsConfig[column.key as string];
          return config?.visible !== false; // 默认显示，除非明确设置为false
        })
        .sort((a, b) => {
          // 批量选择列始终在最前面
          if (a.key === "batch_select") return -1;
          if (b.key === "batch_select") return 1;
          const orderA = columnsConfig[a.key as string]?.order || 999;
          const orderB = columnsConfig[b.key as string]?.order || 999;
          return orderA - orderB;
        });
    }, [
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
      columnsConfig,
      sortConfig,
      stableFilters,
      handleSort,
      handleFilter,
      handleClearFilter,
      handleColumnWidthChangeWithDebounce,
      getAssignedToText,
      JobTasks,
      searchKeyword,
      batchEditEnabled,
      batchSelectedIds,
      handleBatchSelectAll,
      handleBatchSelectOne,
      isAllSelected,
      isIndeterminate,
      buildImageSrc,
    ]);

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
                  style: {
                    padding: "16px 24px",
                    backgroundColor: "#fafafa",
                    borderTop: "1px solid #f0f0f0",
                  },
                }
          }
          onChange={isTreeView ? undefined : onTableChange}
          rowClassName={(record) => {
            const classes: string[] = [];
            if (selectedTaskId === record.id) {
              classes.push("row-selected");
            }
            if (
              styleSelectionEnabled &&
              styleSelectedRowKeys?.includes(record.id)
            ) {
              classes.push("row-style-selected");
            }
            if (
              rowColors[record.id]?.backgroundColor ||
              rowColors[record.id]?.textColor
            ) {
              classes.push(`row-color-${getSafeClassName(record.id)}`);
            }
            // 添加截止日期状态类名（行高亮）
            const deadlineStatus = getDeadlineStatus(
              record.required_completion_at,
              record.status,
            );
            const deadlineClassName =
              getDeadlineStatusClassName(deadlineStatus);
            if (deadlineClassName) {
              classes.push(deadlineClassName);
            }
            return classes.join(" ");
          }}
          onRow={(record) => {
            const indentLevel = isTreeView ? record.task_level || 0 : 0;
            const isSubTask = indentLevel > 0;

            return {
              onDoubleClick: (event) => handleRowDoubleClick(record, event),
              onContextMenu: (event) => handleContextMenu(record, event),
              onClick: (event) => {
                if (styleSelectionEnabled) {
                  event.preventDefault();
                  event.stopPropagation();
                  onStyleSelectionToggle?.(record.id);
                  return;
                }
                if (onSelectTask) onSelectTask(record.id);
              },
              style: {
                cursor: "pointer",
                borderLeft:
                  selectedTaskId === record.id
                    ? "4px solid #1890ff"
                    : isTreeView && isSubTask
                      ? "3px solid #1890ff"
                      : "none",
                outline:
                  selectedTaskId === record.id ? "1px solid #91caff" : "none",
                boxShadow:
                  selectedTaskId === record.id
                    ? "0 2px 8px rgba(24, 144, 255, 0.15)"
                    : "none",
                borderRadius: isTreeView && isSubTask ? "0 8px 8px 0" : "0",
                transition: "all 0.2s ease",
                position: "relative",
              },
              onMouseEnter: (e: any) => {
                if (isTreeView && isSubTask) {
                  const target = e.currentTarget;
                  target.style.transform = "translateX(2px)";
                  target.style.boxShadow = "0 2px 8px rgba(24, 144, 255, 0.15)";
                }
              },
              onMouseLeave: (e: any) => {
                if (isTreeView && isSubTask) {
                  const target = e.currentTarget;
                  target.style.transform = "translateX(0)";
                  target.style.boxShadow = "none";
                }
              },
            };
          }}
          scroll={{ x: 1400, y: 600 }}
          className="modern-task-table"
          size="middle"
          bordered={false}
          sticky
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
