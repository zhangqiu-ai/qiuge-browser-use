import { useEffect, useState, useCallback, memo, useRef, useMemo } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import {
  Spin,
  Alert,
  Button,
  Form,
  message,
  Modal,
  Input,
  Select,
  Tooltip,
  Dropdown,
} from "antd";
import type { MenuProps } from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  SettingOutlined,
  NodeExpandOutlined,
  NodeCollapseOutlined,
  ReloadOutlined,
  MoreOutlined,
  BgColorsOutlined,
  TableOutlined,
  AppstoreOutlined,
  CheckSquareOutlined,
} from "@ant-design/icons";
import {
  useJobTasksStore,
  useMoldsStore,
  useProductsStore,
  useUsersStore,
  useCustomersStore,
} from "../../../stores";
import { useAuthStore } from "../../../stores";
import {
  JobTask,
  CreateJobTaskRequest,
} from "../../../api/slice/job-task/types";
import { JobTaskService, moldService } from "../../../api";
import {
  JobTaskTable,
  JobTaskForm,
  JobTaskSettings,
  RegularTaskOverview,
} from "./components";
import { StyleToolbar } from "./components/StyleToolbar";
import { BatchEditBar } from "./components/BatchEditBar";
import { userSettingApi } from "../../../api/slice/user-setting";
import {
  JobTaskTableColumnsConfig,
  DEFAULT_JOB_TASK_TABLE_COLUMNS,
  JobTaskRowColorsConfig,
  JobTaskRowColor,
} from "../../../api/slice/user-setting/types";
import { initializeDefaultTemplates } from "./utils/templateInitializer";
import {
  debounce,
  type DebouncedFunction,
} from "../../../common/utils/debounce";
import { useTranslation } from "react-i18next";
import { i18n } from "../../../i18n";

const { confirm } = Modal;
const { Search } = Input;

const getStatusLabel = (status: string) => {
  const statusMap: Record<string, string> = {
    in_progress: i18n.t("jobTasks.status.inProgress"),
    pending: i18n.t("jobTasks.status.pending"),
    paused: i18n.t("jobTasks.status.paused"),
    completed: i18n.t("jobTasks.status.completed"),
    archived: i18n.t("jobTasks.status.archived"),
    discarded: i18n.t("jobTasks.status.discarded"),
    other: i18n.t("jobTasks.status.other"),
  };
  return statusMap[status] || status;
};

type RegularTaskViewMode = "card" | "table";
const CARD_HIDDEN_STATUSES = new Set(["completed", "archived"]);

const flattenJobTasks = (items: JobTask[]): JobTask[] => {
  const result: JobTask[] = [];

  const walk = (taskList: JobTask[]) => {
    taskList.forEach((task) => {
      result.push(task);
      if (task.sub_tasks?.length) {
        walk(task.sub_tasks);
      }
    });
  };

  walk(items);
  return result;
};

export const RegularTasks = memo(() => {
  const { t } = useTranslation();
  const initialSearchText = useJobTasksStore(
    (state) => state.queryParams.search || "",
  );

  // Store hooks
  const {
    count,
    isLoading,
    error,
    createJobTask,
    updateJobTask,
    deleteJobTask,
    queryParams,
    statuses,
    productUpdateStatuses,
    drawingUploadStatuses,
    priorities,
    taskTypes,
    fetchStatuses,
    fetchProductUpdateStatuses,
    fetchDrawingUploadStatuses,
    fetchPriorities,
    fetchTaskTypes,
    // 树形数据
    jobTasksTree,
    allJobTasksForSelection,
    getAllTasks,
    fetchAllJobTasksForSelection,
    // 状态过滤
    archiveFilter,
    setArchiveFilter,
    fetchJobTasksTreeWithArchived,
  } = useJobTasksStore();

  const { molds, fetchMolds } = useMoldsStore();
  const { products, fetchProducts } = useProductsStore();
  const { users, fetchUsers } = useUsersStore();
  const { customers, fetchCustomers } = useCustomersStore();
  const currentUserId = useAuthStore((s) => s.userInfo?.id);

  // 处理用户刷新
  const handleRefreshUsers = useCallback(() => {
    fetchUsers({ page: 1, size: 999 });
  }, [fetchUsers]);

  // 获取表格列配置
  const [columnsConfig, setColumnsConfig] = useState<JobTaskTableColumnsConfig>(
    DEFAULT_JOB_TASK_TABLE_COLUMNS,
  );

  // 标记是否已加载状态筛选配置（避免初始化时保存）
  const isFilterLoadedRef = useRef(false);

  // 重新加载列配置的函数
  const reloadColumnsConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getJobTaskTableColumns();
      setColumnsConfig(config);
    } catch (error) {
      console.error("Failed to load columns config:", error);
      setColumnsConfig(DEFAULT_JOB_TASK_TABLE_COLUMNS);
    }
  }, []);

  // 加载状态筛选配置
  const loadStatusFilterConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getJobTaskStatusFilter();
      if (config && config.filter !== undefined) {
        setArchiveFilter(config.filter);
      }
    } catch (error) {
      console.error("Failed to load status filter config:", error);
    } finally {
      // 标记已加载完成，后续更改才保存
      isFilterLoadedRef.current = true;
    }
  }, [setArchiveFilter]);

  // 保存状态筛选配置
  const saveStatusFilterConfig = useCallback(
    async (filter: "all" | string[]) => {
      // 只有在加载完成后才保存
      if (!isFilterLoadedRef.current) return;
      try {
        await userSettingApi.updateJobTaskStatusFilter({ filter });
      } catch (error) {
        console.error("Failed to save status filter config:", error);
      }
    },
    [],
  );

  // 表头筛选和排序持久化
  const [tableFilters, setTableFilters] = useState<Record<string, any[]>>({});
  const [tableSort, setTableSort] = useState<{
    column: string | null;
    direction: "asc" | "desc" | null;
  }>({ column: null, direction: null });
  const isTableFilterSortLoadedRef = useRef(false);

  // 加载表头筛选和排序配置
  const loadTableFilterSortConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getJobTaskTableFilterSort();
      console.log("Loaded filter/sort config:", config);
      if (config) {
        if (config.filters && Object.keys(config.filters).length > 0) {
          setTableFilters(config.filters);
        }
        if (config.sort && config.sort.column) {
          setTableSort(config.sort);
        }
      }
    } catch (error) {
      console.error("Failed to load table filter/sort config:", error);
    } finally {
      isTableFilterSortLoadedRef.current = true;
    }
  }, []);

  // 使用 ref 保存最新的筛选和排序状态，避免闭包问题
  const tableFiltersRef = useRef(tableFilters);
  const tableSortRef = useRef(tableSort);

  // 同步 ref 与 state
  useEffect(() => {
    tableFiltersRef.current = tableFilters;
  }, [tableFilters]);

  useEffect(() => {
    tableSortRef.current = tableSort;
  }, [tableSort]);

  // 保存表头筛选和排序配置（防抖）
  const saveTableFilterSortConfigRef = useRef<NodeJS.Timeout | null>(null);
  const saveTableFilterSortConfig = useCallback(() => {
    if (!isTableFilterSortLoadedRef.current) return;

    // 防抖保存
    if (saveTableFilterSortConfigRef.current) {
      clearTimeout(saveTableFilterSortConfigRef.current);
    }
    saveTableFilterSortConfigRef.current = setTimeout(async () => {
      try {
        await userSettingApi.updateJobTaskTableFilterSort({
          filters: tableFiltersRef.current,
          sort: tableSortRef.current,
        });
        console.log("Saved filter/sort config:", {
          filters: tableFiltersRef.current,
          sort: tableSortRef.current,
        });
      } catch (error) {
        console.error("Failed to save table filter/sort config:", error);
      }
    }, 500);
  }, []);

  // 处理表头筛选变化
  const handleTableFiltersChange = useCallback(
    (newFilters: Record<string, any[]>) => {
      setTableFilters(newFilters);
      // 延迟调用保存，确保 ref 已更新
      setTimeout(() => saveTableFilterSortConfig(), 0);
    },
    [saveTableFilterSortConfig],
  );

  // 处理表头排序变化
  const handleTableSortChange = useCallback(
    (newSort: { column: string | null; direction: "asc" | "desc" | null }) => {
      setTableSort(newSort);
      // 延迟调用保存，确保 ref 已更新
      setTimeout(() => saveTableFilterSortConfig(), 0);
    },
    [saveTableFilterSortConfig],
  );

  // State
  const [taskModalMode, setTaskModalMode] = useState<
    "create" | "view" | "edit" | null
  >(null);
  const [activeTask, setActiveTask] = useState<JobTask | null>(null);
  const [searchText, setSearchText] = useState(initialSearchText);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
  const [viewMode, setViewMode] = useState<RegularTaskViewMode>("card");
  const [isCardTaskTrayOpen, setIsCardTaskTrayOpen] = useState(false);
  const [preferredCardBucketTaskId, setPreferredCardBucketTaskId] = useState<
    string | null
  >(null);
  const [isViewToggleHovered, setIsViewToggleHovered] = useState(false);
  const isViewModeLoadedRef = useRef(false);
  const saveViewModeTimerRef = useRef<NodeJS.Timeout | null>(null);
  // 工具栏模式: 操作 或 样式
  const [toolbarMode, setToolbarMode] = useState<"operation" | "style">(
    "operation",
  );
  const [styleSelectionMode, setStyleSelectionMode] = useState(false);
  const [styleSelectedTaskIds, setStyleSelectedTaskIds] = useState<string[]>(
    [],
  );

  // 批量编辑模式
  const [batchEditEnabled, setBatchEditEnabled] = useState(false);
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>([]);
  const hasRefetchedAfterAuthReadyRef = useRef(false);
  const hasRecoveredEmptyCardDataRef = useRef(false);

  const loadJobTaskViewMode = useCallback(async () => {
    try {
      const config = await userSettingApi.getJobTaskViewModeConfig();
      setViewMode(config.viewMode);
    } catch (error) {
      console.error("Failed to load job task view mode:", error);
      setViewMode("card");
    } finally {
      isViewModeLoadedRef.current = true;
    }
  }, []);

  // 处理数据刷新（用于自动刷新和手动刷新）
  const handleRefreshData = useCallback((isSilent = false) => {
    // 避免在搜索时打断用户，只有在非搜索状态下才自动刷新
    // 或者即使在搜索状态下，也只刷新当前列表
    if (!isSearchingRef.current) {
      if (!isSilent) {
        console.log("🔄 Triggering refresh...");
      }
      useJobTasksStore.getState().fetchJobTasksTreeWithArchived(isSilent);
    }
  }, []);

  // 1. 自动轮询 (每60秒)
  useEffect(() => {
    const intervalId = setInterval(() => {
      if (!taskModalMode) {
        handleRefreshData(true); // 静默刷新
      }
    }, 60000); // 60秒刷新一次

    return () => clearInterval(intervalId);
  }, [handleRefreshData, taskModalMode]);

  // 2. 窗口聚焦时刷新
  useEffect(() => {
    const onFocus = () => {
      // 用户回到页面时，立即刷新一次
      // 增加一个小的延迟，确保状态已稳定
      setTimeout(() => {
        if (!taskModalMode) {
          handleRefreshData(true); // 静默刷新
        }
      }, 500);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [handleRefreshData, taskModalMode]);

  const handleStyleSelectionModeChange = useCallback(
    (enabled: boolean) => {
      setStyleSelectionMode(enabled);
      if (!enabled) {
        setStyleSelectedTaskIds([]);
      } else if (styleSelectedTaskIds.length === 0 && selectedTaskId) {
        setStyleSelectedTaskIds([selectedTaskId]);
      }
    },
    [selectedTaskId, styleSelectedTaskIds.length],
  );

  const handleStyleSelectionToggle = useCallback((taskId: string) => {
    setStyleSelectedTaskIds((prev) =>
      prev.includes(taskId)
        ? prev.filter((id) => id !== taskId)
        : [...prev, taskId],
    );
  }, []);

  const handleClearStyleSelection = useCallback(() => {
    setStyleSelectedTaskIds([]);
  }, []);

  // 行颜色配置
  const [rowColors, setRowColors] = useState<JobTaskRowColorsConfig>({});
  const isRowColorsLoadedRef = useRef(false);

  // 加载行颜色配置
  const loadRowColorsConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getJobTaskRowColors();
      if (config && Object.keys(config).length > 0) {
        setRowColors(config);
      }
    } catch (error) {
      console.error("Failed to load row colors config:", error);
    } finally {
      isRowColorsLoadedRef.current = true;
    }
  }, []);

  // 树展开/折叠配置
  const [expandAll, setExpandAll] = useState(true);
  const isExpandConfigLoadedRef = useRef(false);

  // 加载树展开配置
  const loadTreeExpandConfig = useCallback(async () => {
    try {
      const config = await userSettingApi.getJobTaskTreeExpandConfig();
      setExpandAll(config.defaultExpandAll);
    } catch (error) {
      console.error("Failed to load tree expand config:", error);
    } finally {
      isExpandConfigLoadedRef.current = true;
    }
  }, []);

  // 保存树展开配置
  const saveTreeExpandConfig = useCallback(async (value: boolean) => {
    if (!isExpandConfigLoadedRef.current) return;
    try {
      await userSettingApi.updateJobTaskTreeExpandConfig({
        defaultExpandAll: value,
      });
    } catch (error) {
      console.error("Failed to save tree expand config:", error);
    }
  }, []);

  // 处理展开/折叠切换
  const handleExpandAllChange = useCallback(
    (checked: boolean) => {
      setExpandAll(checked);
      saveTreeExpandConfig(checked);
    },
    [saveTreeExpandConfig],
  );

  // 保存行颜色配置（防抖）
  const saveRowColorsConfigRef = useRef<NodeJS.Timeout | null>(null);
  const rowColorsRef = useRef(rowColors);

  useEffect(() => {
    rowColorsRef.current = rowColors;
  }, [rowColors]);

  const saveRowColorsConfig = useCallback(() => {
    if (!isRowColorsLoadedRef.current) return;

    if (saveRowColorsConfigRef.current) {
      clearTimeout(saveRowColorsConfigRef.current);
    }
    saveRowColorsConfigRef.current = setTimeout(async () => {
      try {
        await userSettingApi.updateJobTaskRowColors(rowColorsRef.current);
      } catch (error) {
        console.error("Failed to save row colors config:", error);
      }
    }, 500);
  }, []);

  const updateColorsForTaskIds = useCallback(
    (
      taskIds: string[],
      updater: (previous?: JobTaskRowColor) => JobTaskRowColor | null,
    ) => {
      if (!taskIds.length) return;

      setRowColors((prev) => {
        const next = { ...prev };
        taskIds.forEach((taskId) => {
          const updated = updater(next[taskId]);
          if (!updated || (!updated.backgroundColor && !updated.textColor)) {
            delete next[taskId];
          } else {
            next[taskId] = updated;
          }
        });
        return next;
      });
      setTimeout(() => saveRowColorsConfig(), 0);
    },
    [saveRowColorsConfig],
  );

  const handleSelectionBackgroundColorChange = useCallback(
    (color: string | null) => {
      updateColorsForTaskIds(styleSelectedTaskIds, (previous = {}) => {
        if (color === null) {
          const { textColor } = previous;
          return textColor ? { textColor } : null;
        }
        return {
          ...previous,
          backgroundColor: color,
        };
      });
    },
    [styleSelectedTaskIds, updateColorsForTaskIds],
  );

  const handleSelectionTextColorChange = useCallback(
    (color: string | null) => {
      updateColorsForTaskIds(styleSelectedTaskIds, (previous = {}) => {
        if (color === null) {
          const { backgroundColor } = previous;
          return backgroundColor ? { backgroundColor } : null;
        }
        return {
          ...previous,
          textColor: color,
        };
      });
    },
    [styleSelectedTaskIds, updateColorsForTaskIds],
  );

  const handleApplyPresetTemplate = useCallback(
    (presetColor: JobTaskRowColor) => {
      updateColorsForTaskIds(styleSelectedTaskIds, (previous = {}) => ({
        ...previous,
        ...presetColor,
      }));
    },
    [styleSelectedTaskIds, updateColorsForTaskIds],
  );

  const handleClearSelectionColors = useCallback(() => {
    updateColorsForTaskIds(styleSelectedTaskIds, () => null);
  }, [styleSelectedTaskIds, updateColorsForTaskIds]);

  useEffect(() => {
    if (toolbarMode !== "style") {
      if (styleSelectionMode) {
        setStyleSelectionMode(false);
      }
      if (styleSelectedTaskIds.length) {
        setStyleSelectedTaskIds([]);
      }
      return;
    }

    if (
      styleSelectionMode &&
      styleSelectedTaskIds.length === 0 &&
      selectedTaskId
    ) {
      setStyleSelectedTaskIds([selectedTaskId]);
    }
  }, [
    toolbarMode,
    selectedTaskId,
    styleSelectionMode,
    styleSelectedTaskIds.length,
  ]);

  const handleWorkspaceClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      const clickedInsideTable = target.closest(".modern-task-table");
      const clickedInsideToolbar = target.closest(".job-task-toolbar");
      const clickedInsideColorDropdown = target.closest(
        ".job-task-color-dropdown",
      );

      if (
        !clickedInsideTable &&
        !clickedInsideToolbar &&
        !clickedInsideColorDropdown
      ) {
        setSelectedTaskId(null);
        if (styleSelectionMode || styleSelectedTaskIds.length) {
          setStyleSelectionMode(false);
          setStyleSelectedTaskIds([]);
        }
      }
    },
    [setSelectedTaskId, styleSelectionMode, styleSelectedTaskIds.length],
  );

  // 使用 ref 来跟踪是否正在进行搜索，避免 useEffect 干扰
  const isSearchingRef = useRef(false);

  // Form
  const [form] = Form.useForm();

  // Effects - 初始化数据加载
  useEffect(() => {
    // 初始化默认任务模板（仅在组件首次加载时执行）
    initializeDefaultTemplates();

    // 获取所有任务用于父任务选择（无分页限制）
    fetchAllJobTasksForSelection();

    fetchStatuses();
    fetchProductUpdateStatuses();
    fetchDrawingUploadStatuses();
    fetchPriorities();
    fetchTaskTypes();
    fetchMolds({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
    fetchCustomers({ page: 1, size: 999 });

    // 加载表格列配置
    reloadColumnsConfig();
    // 加载状态筛选配置
    loadStatusFilterConfig();
    // 加载表头筛选和排序配置
    loadTableFilterSortConfig();
    // 加载行颜色配置
    loadRowColorsConfig();
    // 加载树展开配置
    loadTreeExpandConfig();
    // 加载视图模式配置
    loadJobTaskViewMode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 仅在组件挂载时执行一次

  useEffect(() => {
    if (!currentUserId || hasRefetchedAfterAuthReadyRef.current) {
      return;
    }

    hasRefetchedAfterAuthReadyRef.current = true;

    void Promise.allSettled([
      useJobTasksStore.getState().fetchJobTasksTreeWithArchived(true),
      fetchAllJobTasksForSelection(),
    ]);
  }, [currentUserId, fetchAllJobTasksForSelection]);

  // 处理状态过滤变化时的数据获取
  useEffect(() => {
    // 如果正在搜索，跳过此 useEffect，由搜索函数处理数据获取
    if (isSearchingRef.current) {
      return;
    }

    // 获取树形数据（带归档过滤）
    useJobTasksStore.getState().fetchJobTasksTreeWithArchived();
  }, [archiveFilter]); // 只依赖状态过滤

  // 保存状态筛选配置（当 archiveFilter 变化时）
  useEffect(() => {
    saveStatusFilterConfig(archiveFilter);
  }, [archiveFilter, saveStatusFilterConfig]);

  useEffect(() => {
    if (!isViewModeLoadedRef.current) return;
    if (saveViewModeTimerRef.current) {
      clearTimeout(saveViewModeTimerRef.current);
    }

    saveViewModeTimerRef.current = setTimeout(async () => {
      try {
        await userSettingApi.updateJobTaskViewModeConfig({ viewMode });
      } catch (error) {
        console.error("Failed to save job task view mode:", error);
      }
    }, 300);

    return () => {
      if (saveViewModeTimerRef.current) {
        clearTimeout(saveViewModeTimerRef.current);
      }
    };
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === "table") {
      setIsCardTaskTrayOpen(false);
      return;
    }
    if (toolbarMode === "style") {
      setToolbarMode("operation");
    }
    if (styleSelectionMode) {
      setStyleSelectionMode(false);
      setStyleSelectedTaskIds([]);
    }
    if (batchEditEnabled) {
      setBatchEditEnabled(false);
      setBatchSelectedIds([]);
    }
  }, [batchEditEnabled, styleSelectionMode, toolbarMode, viewMode]);

  // 辅助函数：检查模具编号是否存在，不存在则自动创建
  const ensureMoldExists = useCallback(
    async (moldNumber: string): Promise<string | null> => {
      if (!moldNumber || !moldNumber.trim()) {
        return null;
      }

      const trimmedMoldNumber = moldNumber.trim();

      try {
        // 1. 检查模具是否已存在
        const existingMold =
          await moldService.findMoldByNumber(trimmedMoldNumber);

        if (existingMold) {
          console.log(
            `✅ 模具编号 [${trimmedMoldNumber}] 已存在，ID: ${existingMold.id}`,
          );
          return existingMold.id;
        }

        // 2. 模具不存在，需要创建
        // 获取默认客户（使用第一个客户）
        const defaultCustomerId = customers.length > 0 ? customers[0].id : null;

        if (!defaultCustomerId) {
          message.warning(
            "未找到客户数据，无法自动创建模具。请先在系统中创建客户。",
          );
          return null;
        }

        // 3. 创建新模具
        const newMoldData = {
          mold_name: trimmedMoldNumber,
          mold_number: trimmedMoldNumber,
          mold_year: new Date().getFullYear(),
          customer_id: defaultCustomerId,
          status: "new",
          notes: "由任务模块自动创建",
        };

        console.log(
          `🆕 模具编号 [${trimmedMoldNumber}] 不存在，正在自动创建...`,
        );
        const createdMold = await moldService.createMold(newMoldData);
        console.log(`✅ 模具创建成功，ID: ${createdMold.id}`);
        message.success(`模具编号 [${trimmedMoldNumber}] 已自动创建`);

        // 4. 刷新模具列表
        await fetchMolds({ page: 1, size: 999 });

        return createdMold.id;
      } catch (error) {
        console.error("检查/创建模具失败:", error);
        message.error(`模具编号 [${trimmedMoldNumber}] 处理失败`);
        return null;
      }
    },
    [customers, fetchMolds],
  );

  // 防抖搜索函数 - 使用 ref 避免闭包问题
  const debouncedSearchRef = useRef<DebouncedFunction<
    (value: string) => void
  > | null>(null);

  // 初始化防抖函数（仅在组件挂载时创建一次）
  useEffect(() => {
    debouncedSearchRef.current = debounce((searchValue: string) => {
      const trimmedSearch = searchValue.trim();
      isSearchingRef.current = true;

      // 从 store 获取最新的状态，避免闭包问题
      const currentState = useJobTasksStore.getState();

      // 更新 queryParams 中的 search，然后重新获取树形数据
      useJobTasksStore.setState({
        queryParams: {
          ...currentState.queryParams,
          search: trimmedSearch || undefined,
        },
      });
      useJobTasksStore.getState().fetchJobTasksTreeWithArchived();

      // 延迟重置搜索标志，避免与 useEffect 冲突
      setTimeout(() => {
        isSearchingRef.current = false;
      }, 500); // 增加延迟时间，确保搜索完成
    }, 300); // 300ms 防抖延迟

    // 清理函数
    return () => {
      if (debouncedSearchRef.current?.cancel) {
        debouncedSearchRef.current.cancel();
      }
      useJobTasksStore.setState((state) => ({
        queryParams: {
          ...state.queryParams,
          search: undefined,
        },
      }));
    };
  }, []);

  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    if (debouncedSearchRef.current) {
      debouncedSearchRef.current(value);
    }
  }, []);

  const handleShowTaskInfo = useCallback((record: JobTask) => {
    setActiveTask(record);
    setTaskModalMode("view");
  }, []);

  const handleEdit = useCallback((record: JobTask) => {
    setActiveTask(record);
    setTaskModalMode("edit");
  }, []);

  const handleQuickStatusChange = useCallback(
    async (record: JobTask, status: string) => {
      if (record.status === status) return;
      try {
        await updateJobTask({
          id: record.id,
          status,
        });
        message.success(
          i18n.t("jobTasks.taskStatusUpdatedTo", {
            status: getStatusLabel(status),
          }),
        );
      } catch (error) {
        // store handles error message
      }
    },
    [updateJobTask],
  );

  // 选择任务（单击高亮）
  const handleSelectTask = useCallback((taskId: string | null) => {
    setSelectedTaskId(taskId);
  }, []);

  // 键盘快捷键（ESC 取消选中）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedTaskId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleCreate = useCallback(() => {
    setActiveTask(null);
    setTaskModalMode("create");
  }, []);

  const handleTaskModalClose = useCallback(() => {
    setTaskModalMode(null);
    setActiveTask(null);
    form.resetFields();
  }, [form]);

  const handlePreferredCardTaskPlaced = useCallback(() => {
    setPreferredCardBucketTaskId(null);
  }, []);

  const handleRequestEdit = useCallback(() => {
    if (activeTask) {
      setTaskModalMode("edit");
    }
  }, [activeTask]);

  const handleCancelEdit = useCallback(() => {
    handleTaskModalClose();
  }, [handleTaskModalClose]);

  const handleFormSubmit = useCallback(
    async (values: any) => {
      try {
        console.log("📝 Form submission values:", values);
        console.log("🔍 Parent task ID from form:", values.parent_task_id);
        console.log("🔍 Parent task ID type:", typeof values.parent_task_id);
        console.log("🖼️ Images data:", values.images);

        // 检查并自动创建模具（如果填入了模具编号）
        let moldId = values.mold_id || null;
        if (values.moldNumber && values.moldNumber.trim()) {
          const ensuredMoldId = await ensureMoldExists(values.moldNumber);
          if (ensuredMoldId) {
            moldId = ensuredMoldId;
          }
        }

        const transformedValues = {
          // 必填字段
          title: values.title,
          task_content: values.task_content?.trim() || "",
          accepted_at:
            values.accepted_at?.toISOString() || new Date().toISOString(),
          status: values.status || "pending",
          product_update_status: values.product_update_status || "pending",
          // 可选字段
          task_type: values.task_type || "other",
          priority: values.priority || "medium",
          notes: values.notes || null,
          mold_id: moldId,
          product_id: values.product_id || null,
          assigned_to_id: values.assigned_to_id || null,
          handover_user_id: values.handover_user_id || null,
          parent_task_id:
            values.parent_task_id !== undefined ? values.parent_task_id : null, // 修复父任务字段处理
          required_completion_at:
            values.required_completion_at?.toISOString() || null,
          planned_completion_at:
            values.planned_completion_at?.toISOString() || null,
          actual_completion_at:
            values.actual_completion_at?.toISOString() || null,
          drawing_upload_status: values.drawing_upload_status || "pending",
          images: values.images || [],
        };

        console.log("🚀 Sending to backend:", transformedValues);

        if (taskModalMode === "edit" && activeTask) {
          const updateData = {
            ...transformedValues,
            id: activeTask.id,
          };

          await updateJobTask(updateData);
          message.success("任务更新成功");
          const refreshedTask =
            useJobTasksStore
              .getState()
              .getAllTasks()
              .find((item) => item.id === activeTask.id) ||
            ({
              ...activeTask,
              ...transformedValues,
              id: activeTask.id,
              accepted_at: transformedValues.accepted_at,
              required_completion_at: transformedValues.required_completion_at,
              planned_completion_at: transformedValues.planned_completion_at,
              actual_completion_at: transformedValues.actual_completion_at,
              created_at: activeTask.created_at,
              updated_at: new Date().toISOString(),
            } as JobTask);
          setActiveTask(refreshedTask);
          setTaskModalMode("view");
        } else {
          const createdTask = await createJobTask(transformedValues);
          if (viewMode === "card" && createdTask?.id) {
            setPreferredCardBucketTaskId(createdTask.id);
          }
          message.success("任务创建成功");
          handleTaskModalClose();
        }
      } catch (e) {
        // Error is already handled by the store
      }
    },
    [
      activeTask,
      taskModalMode,
      createJobTask,
      viewMode,
      updateJobTask,
      handleTaskModalClose,
      ensureMoldExists,
    ],
  );

  const handleBatchCreate = useCallback(
    async (mainTaskValues: any, subTaskTemplates: any[]) => {
      try {
        console.log("📝 Batch create - main task values:", mainTaskValues);
        console.log("📝 Batch create - sub task templates:", subTaskTemplates);

        // 提取模具编号（如果有）
        const moldNumber = mainTaskValues.moldNumber || "";

        // 检查并自动创建模具（如果填入了模具编号）
        let moldId = mainTaskValues.mold_id || null;
        if (moldNumber.trim()) {
          const ensuredMoldId = await ensureMoldExists(moldNumber);
          if (ensuredMoldId) {
            moldId = ensuredMoldId;
          }
        }

        // 辅助函数：安全地转换日期
        const toISOStringSafe = (value: any) => {
          if (!value) return null;
          if (typeof value === "string") return value;
          if (value.toISOString) return value.toISOString();
          return null;
        };

        // 转换主任务数据
        const mainTaskData = {
          title: mainTaskValues.title,
          task_content: mainTaskValues.task_content?.trim() || "",
          accepted_at:
            toISOStringSafe(mainTaskValues.accepted_at) ||
            new Date().toISOString(),
          status: mainTaskValues.status || "pending",
          product_update_status:
            mainTaskValues.product_update_status || "pending",
          task_type: mainTaskValues.task_type || "other",
          priority: mainTaskValues.priority || "medium",
          notes: mainTaskValues.notes || null,
          mold_id: moldId,
          product_id: mainTaskValues.product_id || null,
          assigned_to_id: mainTaskValues.assigned_to_id || null,
          handover_user_id: mainTaskValues.handover_user_id || null,
          parent_task_id:
            mainTaskValues.parent_task_id !== undefined
              ? mainTaskValues.parent_task_id
              : null,
          required_completion_at: toISOStringSafe(
            mainTaskValues.required_completion_at,
          ),
          planned_completion_at: toISOStringSafe(
            mainTaskValues.planned_completion_at,
          ),
          actual_completion_at: toISOStringSafe(
            mainTaskValues.actual_completion_at,
          ),
          drawing_upload_status:
            mainTaskValues.drawing_upload_status || "pending",
          images: mainTaskValues.images || [],
        };

        // 创建主任务 - 直接调用API服务避免自动刷新
        console.log("🚀 Creating main task:", mainTaskData);
        const createdMainTask: JobTask =
          await JobTaskService.createJobTask(mainTaskData);
        console.log("✅ Main task created:", createdMainTask);
        console.log("✅ Main task ID:", createdMainTask.id);

        if (!createdMainTask.id) {
          console.error("❌ Main task ID is missing!");
          console.error(
            "API response:",
            JSON.stringify(createdMainTask, null, 2),
          );
          message.error("主任务创建失败：无法获取任务ID");
          return;
        }

        message.success(`主任务创建成功 (ID: ${createdMainTask.id})`);

        // 创建子任务
        console.log(
          `📦 Starting to create ${subTaskTemplates.length} sub tasks...`,
        );

        for (let i = 0; i < subTaskTemplates.length; i++) {
          const template = subTaskTemplates[i];
          const templateData = template.template_data || {};

          // 为子任务标题添加模具编号前缀
          const subTaskTitle = templateData.title || template.name;
          const subTaskTitleWithPrefix = moldNumber
            ? `[${moldNumber}] ${subTaskTitle}`
            : subTaskTitle;

          const subTaskData: CreateJobTaskRequest = {
            title: subTaskTitleWithPrefix,
            task_content:
              templateData.task_content?.trim() || `${template.name}相关任务`,
            accepted_at:
              toISOStringSafe(mainTaskValues.accepted_at) ||
              new Date().toISOString(),
            status: templateData.status || "pending",
            product_update_status:
              templateData.product_update_status || "pending",
            task_type: mainTaskValues.task_type || "other",
            priority: templateData.priority || "medium",
            notes: templateData.notes || undefined,
            mold_id: moldId || undefined,
            product_id: mainTaskValues.product_id || undefined,
            assigned_to_id: mainTaskValues.assigned_to_id || undefined,
            handover_user_id: mainTaskValues.handover_user_id || undefined,
            parent_task_id: createdMainTask.id || undefined,
            required_completion_at:
              toISOStringSafe(mainTaskValues.required_completion_at) ||
              undefined,
            planned_completion_at:
              toISOStringSafe(mainTaskValues.planned_completion_at) ||
              undefined,
            actual_completion_at:
              toISOStringSafe(mainTaskValues.actual_completion_at) || undefined,
            drawing_upload_status:
              templateData.drawing_upload_status || "pending",
            images: [],
          };

          console.log(
            `🚀 Creating sub task ${i + 1}/${subTaskTemplates.length}:`,
            {
              title: subTaskData.title,
              parent_task_id: subTaskData.parent_task_id,
            },
          );
          try {
            const createdSubTask: JobTask =
              await JobTaskService.createJobTask(subTaskData);
            console.log(`✅ Sub task ${i + 1} created:`, {
              id: createdSubTask.id,
              title: createdSubTask.title,
              parent_task_id: createdSubTask.parent_task_id,
            });
          } catch (error) {
            console.error(`❌ Failed to create sub task ${i + 1}:`, error);
            message.error(`子任务 ${template.name} 创建失败`);
          }
        }

        console.log("✅ All sub tasks created successfully");
        message.success(`成功创建 ${subTaskTemplates.length} 个子任务`);

        if (viewMode === "card" && createdMainTask.id) {
          setPreferredCardBucketTaskId(createdMainTask.id);
        }

        await Promise.allSettled([
          useJobTasksStore.getState().fetchJobTasksTreeWithArchived(),
          fetchAllJobTasksForSelection(),
        ]);

        handleTaskModalClose();
      } catch (e) {
        // Error is already handled by the store
        console.error("❌ Batch create error:", e);
        message.error("批量创建失败，请查看控制台日志");
      }
    },
    [
      ensureMoldExists,
      fetchAllJobTasksForSelection,
      handleTaskModalClose,
      viewMode,
    ],
  );

  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: t("jobTasks.confirm.deleteTitle"),
        content: t("jobTasks.confirm.deleteContent"),
        okText: t("common.actions.delete"),
        cancelText: t("common.actions.cancel"),
        onOk: async () => {
          try {
            await deleteJobTask(id);
            message.success(t("jobTasks.feedback.deleteSuccess"));
            if (activeTask && activeTask.id === id) {
              handleTaskModalClose();
            }
          } catch (e) {
            // Error is already handled by the store
          }
        },
      });
    },
    [deleteJobTask, activeTask, handleTaskModalClose, t],
  );

  // 批量编辑模式切换
  const handleBatchEditToggle = useCallback(() => {
    setBatchEditEnabled((prev) => {
      if (prev) {
        // 关闭时清空选择
        setBatchSelectedIds([]);
      }
      return !prev;
    });
  }, []);

  // 批量选择变化
  const handleBatchSelectionChange = useCallback((ids: string[]) => {
    setBatchSelectedIds(ids);
  }, []);

  // 清空批量选择
  const handleClearBatchSelection = useCallback(() => {
    setBatchSelectedIds([]);
  }, []);

  // 批量更新处理
  const handleBatchUpdate = useCallback(
    async (updates: Record<string, any>) => {
      if (batchSelectedIds.length === 0) {
        message.warning("请先选择要修改的任务");
        return;
      }

      try {
        const response = await JobTaskService.batchUpdate({
          ids: batchSelectedIds,
          updates,
        });

        if (response.success) {
          // 刷新数据
          await fetchJobTasksTreeWithArchived();
          // 刷新父任务选择列表
          await fetchAllJobTasksForSelection();
          // 清空选择
          setBatchSelectedIds([]);
        }
      } catch (error: any) {
        console.error("Batch update failed:", error);
        message.error(error?.response?.data?.message || "批量更新失败");
        throw error;
      }
    },
    [
      batchSelectedIds,
      fetchJobTasksTreeWithArchived,
      fetchAllJobTasksForSelection,
    ],
  );

  const archiveFilterValues =
    archiveFilter === "all"
      ? []
      : Array.isArray(archiveFilter)
        ? archiveFilter
        : [archiveFilter];
  const cardVisibleStatusFilterValues = archiveFilterValues.filter(
    (status) => !CARD_HIDDEN_STATUSES.has(status),
  );
  const hasActiveCardBoardFilter =
    Boolean(searchText.trim()) || archiveFilterValues.length > 0;
  const flattenedTreeTasks = useMemo(
    () => flattenJobTasks(jobTasksTree),
    [jobTasksTree],
  );
  const cardTaskSource =
    allJobTasksForSelection.length > 0
      ? allJobTasksForSelection
      : flattenedTreeTasks;

  const cardBoardTasks = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return cardTaskSource.filter((task) => {
      if (CARD_HIDDEN_STATUSES.has(task.status)) {
        return false;
      }

      if (
        cardVisibleStatusFilterValues.length > 0 &&
        !cardVisibleStatusFilterValues.includes(task.status)
      ) {
        return false;
      }

      if (!keyword) {
        return true;
      }

      const searchableText = [
        task.title,
        task.task_content,
        task.notes,
        task.mold_id,
        task.product_id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(keyword);
    });
  }, [cardTaskSource, cardVisibleStatusFilterValues, searchText]);

  useEffect(() => {
    if (viewMode !== "card" || isLoading) {
      return;
    }

    if (allJobTasksForSelection.length > 0 || flattenedTreeTasks.length > 0) {
      hasRecoveredEmptyCardDataRef.current = false;
      return;
    }

    if (hasRecoveredEmptyCardDataRef.current) {
      return;
    }

    hasRecoveredEmptyCardDataRef.current = true;
    void Promise.allSettled([
      useJobTasksStore.getState().fetchJobTasksTreeWithArchived(true),
      fetchAllJobTasksForSelection(),
    ]);
  }, [
    allJobTasksForSelection.length,
    fetchAllJobTasksForSelection,
    flattenedTreeTasks.length,
    isLoading,
    viewMode,
  ]);

  const handleArchiveFilterChange = useCallback(
    (values: string[]) => {
      if (!values || values.length === 0) {
        setArchiveFilter("all");
      } else {
        setArchiveFilter(values as any);
      }
    },
    [setArchiveFilter],
  );

  const moreActionsItems: MenuProps["items"] = [
    {
      key: "style",
      icon: <BgColorsOutlined />,
      label: toolbarMode === "style" ? "退出样式模式" : "进入样式模式",
      disabled: viewMode !== "table",
      onClick: () =>
        setToolbarMode((prev) => (prev === "style" ? "operation" : "style")),
    },
    {
      key: "batch",
      icon: <CheckSquareOutlined />,
      label: batchEditEnabled ? "退出批量编辑" : "开启批量编辑",
      disabled: viewMode !== "table",
      onClick: handleBatchEditToggle,
    },
    {
      key: "expand",
      icon: expandAll ? <NodeCollapseOutlined /> : <NodeExpandOutlined />,
      label: expandAll ? "折叠全部任务" : "展开全部任务",
      disabled: viewMode !== "table",
      onClick: () => handleExpandAllChange(!expandAll),
    },
    { type: "divider" },
    {
      key: "settings",
      icon: <SettingOutlined />,
      label: "列设置",
      disabled: viewMode !== "table",
      onClick: () => setIsSettingsVisible(true),
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  const pageSurfaceStyle = {
    backgroundColor: viewMode === "card" ? "transparent" : "var(--surface-1)",
    border: viewMode === "card" ? "none" : "1px solid var(--border-default)",
    borderRadius: 20,
    boxShadow: viewMode === "card" ? "none" : "var(--shadow-soft)",
    overflow: "hidden" as const,
  };

  const toolbarStripStyle = {
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap" as const,
    marginBottom: 14,
  };

  return (
    <div
      style={{
        height: "100%",
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        backgroundColor: "transparent",
      }}
      onClick={handleWorkspaceClick}
    >
      <div
        style={{
          width: "100%",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          paddingBottom: 72,
          boxSizing: "border-box",
        }}
      >
        <div className="job-task-toolbar" style={toolbarStripStyle}>
          <Search
            placeholder="搜索工作任务..."
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: 280, maxWidth: "100%" }}
            prefix={<SearchOutlined />}
            allowClear
            size="middle"
          />

          <Select
            mode="multiple"
            value={archiveFilterValues}
            onChange={handleArchiveFilterChange}
            showSearch
            placeholder="筛选状态"
            optionFilterProp="label"
            filterOption={(input, option) =>
              (option?.label ?? "")
                .toString()
                .toLowerCase()
                .includes(input.toLowerCase())
            }
            maxTagCount="responsive"
            size="middle"
            style={{ minWidth: 170, maxWidth: 240 }}
            options={[
              { value: "in_progress", label: getStatusLabel("in_progress") },
              { value: "pending", label: getStatusLabel("pending") },
              { value: "paused", label: getStatusLabel("paused") },
              { value: "completed", label: getStatusLabel("completed") },
              { value: "archived", label: getStatusLabel("archived") },
              { value: "discarded", label: getStatusLabel("discarded") },
              { value: "other", label: getStatusLabel("other") },
            ]}
          />

          <Tooltip title="刷新数据">
            <Button
              size="middle"
              style={{ borderRadius: 12, height: 36, minWidth: 36 }}
              icon={<ReloadOutlined spin={isLoading} />}
              onClick={() => handleRefreshData(false)}
            />
          </Tooltip>
          <Dropdown menu={{ items: moreActionsItems }} trigger={["click"]}>
            <Button
              size="middle"
              style={{ borderRadius: 12, height: 36, minWidth: 36 }}
              icon={<MoreOutlined />}
            />
          </Dropdown>
          {viewMode === "card" && (
            <Button
              icon={<AppstoreOutlined />}
              onClick={() => setIsCardTaskTrayOpen((prevIsOpen) => !prevIsOpen)}
              aria-pressed={isCardTaskTrayOpen}
              style={{ borderRadius: 12, height: 36, paddingInline: 14 }}
            >
              {t("jobTasks.actions.taskPool")}
            </Button>
          )}
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreate}
            style={{
              borderRadius: 12,
              height: 38,
              paddingInline: 16,
              fontWeight: 700,
              boxShadow: "none",
            }}
          >
            新建任务
          </Button>
        </div>

        <div
          className="job-task-toolbar"
          style={{
            ...pageSurfaceStyle,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              padding: viewMode === "card" ? "4px 4px 10px" : "0",
              backgroundColor:
                viewMode === "card" ? "transparent" : "var(--surface-1)",
            }}
          >
            {viewMode === "card" ? (
              <Spin spinning={isLoading}>
                <RegularTaskOverview
                  tasks={cardBoardTasks}
                  users={users}
                  onTaskClick={handleShowTaskInfo}
                  onTaskEdit={handleEdit}
                  onTaskDelete={handleDelete}
                  onTaskStatusChange={handleQuickStatusChange}
                  statuses={statuses}
                  isTaskTrayOpen={isCardTaskTrayOpen}
                  onTaskTrayOpenChange={setIsCardTaskTrayOpen}
                  preserveUnknownTaskIds={hasActiveCardBoardFilter}
                  boardPersistenceKey={
                    currentUserId
                      ? `job-task-card-board:${currentUserId}`
                      : undefined
                  }
                  searchKeyword={searchText}
                  preferredCreateTaskId={preferredCardBucketTaskId}
                  onPreferredTaskPlaced={handlePreferredCardTaskPlaced}
                />
              </Spin>
            ) : (
              <>
                {toolbarMode === "style" && (
                  <div
                    className="job-task-toolbar"
                    style={{
                      padding: "8px 12px",
                      backgroundColor: "var(--surface-2)",
                      borderBottom: "1px solid var(--border-default)",
                    }}
                  >
                    <StyleToolbar
                      selectedTaskIds={styleSelectedTaskIds}
                      currentRowColor={
                        styleSelectedTaskIds.length === 1
                          ? rowColors[styleSelectedTaskIds[0]]
                          : undefined
                      }
                      onBackgroundColorSelect={
                        handleSelectionBackgroundColorChange
                      }
                      onTextColorSelect={handleSelectionTextColorChange}
                      onApplyPreset={handleApplyPresetTemplate}
                      onClearAll={handleClearSelectionColors}
                      selectionMode={styleSelectionMode}
                      onSelectionModeChange={handleStyleSelectionModeChange}
                      onClearSelection={handleClearStyleSelection}
                    />
                  </div>
                )}

                <Spin spinning={isLoading}>
                  <div className="table-scroll-container">
                    <JobTaskTable
                      JobTasks={jobTasksTree}
                      count={count}
                      isLoading={isLoading}
                      queryParams={queryParams}
                      isTreeView={true}
                      columnsConfig={columnsConfig}
                      onColumnsConfigChange={setColumnsConfig}
                      onShowTaskInfo={handleShowTaskInfo}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                      molds={molds}
                      products={products}
                      users={users}
                      currentUserId={currentUserId}
                      onAccept={(id: string) =>
                        useJobTasksStore.getState().accept(id)
                      }
                      onComplete={(id: string) =>
                        useJobTasksStore.getState().complete(id)
                      }
                      onArchive={(id: string) =>
                        useJobTasksStore.getState().archive(id)
                      }
                      selectedTaskId={selectedTaskId}
                      onSelectTask={handleSelectTask}
                      searchKeyword={searchText}
                      initialFilters={tableFilters}
                      initialSort={tableSort}
                      onFiltersChange={handleTableFiltersChange}
                      onSortConfigChange={handleTableSortChange}
                      rowColors={rowColors}
                      styleSelectionEnabled={
                        toolbarMode === "style" && styleSelectionMode
                      }
                      styleSelectedRowKeys={styleSelectedTaskIds}
                      onStyleSelectionToggle={handleStyleSelectionToggle}
                      expandAll={expandAll}
                      onExpandAllChange={handleExpandAllChange}
                      batchEditEnabled={batchEditEnabled}
                      batchSelectedIds={batchSelectedIds}
                      onBatchSelectionChange={handleBatchSelectionChange}
                    />
                  </div>
                </Spin>
              </>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="job-task-toolbar"
        onClick={() =>
          setViewMode((prev) => (prev === "card" ? "table" : "card"))
        }
        onMouseEnter={() => setIsViewToggleHovered(true)}
        onMouseLeave={() => setIsViewToggleHovered(false)}
        style={{
          position: "fixed",
          right: 24,
          bottom: 24,
          zIndex: 30,
          border: "none",
          borderRadius: 999,
          backgroundColor: isViewToggleHovered
            ? "var(--accent)"
            : "color-mix(in srgb, var(--accent) 78%, transparent)",
          color: "#eff6ff",
          boxShadow: isViewToggleHovered
            ? "0 14px 28px color-mix(in srgb, var(--accent) 35%, transparent)"
            : "0 12px 24px color-mix(in srgb, var(--accent) 18%, transparent)",
          padding: "14px 20px",
          fontWeight: 700,
          fontSize: 16,
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          cursor: "pointer",
          backdropFilter: "blur(10px)",
          opacity: isViewToggleHovered ? 1 : 0.86,
          transition:
            "opacity 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease",
        }}
      >
        {viewMode === "card" ? <TableOutlined /> : <AppstoreOutlined />}
        {viewMode === "card"
          ? t("jobTasks.overview.switchToTable")
          : t("jobTasks.overview.switchToCards")}
      </button>

      {/* 批量编辑浮动栏 */}
      {viewMode === "table" && batchEditEnabled && (
        <BatchEditBar
          selectedCount={batchSelectedIds.length}
          onClearSelection={handleClearBatchSelection}
          onBatchUpdate={handleBatchUpdate}
          statuses={statuses}
          priorities={priorities}
          taskTypes={taskTypes}
          users={users}
        />
      )}

      <JobTaskForm
        open={taskModalMode !== null}
        mode={taskModalMode}
        task={activeTask}
        form={form}
        onClose={handleTaskModalClose}
        onFinish={handleFormSubmit}
        molds={molds}
        products={products}
        users={users}
        statuses={statuses}
        productUpdateStatuses={productUpdateStatuses}
        drawingUploadStatuses={drawingUploadStatuses}
        priorities={priorities}
        taskTypes={taskTypes}
        onDelete={handleDelete}
        onBatchCreate={handleBatchCreate}
        availableParentTasks={getAllTasks()}
        onRefreshUsers={handleRefreshUsers}
        onRequestEdit={handleRequestEdit}
        onCancelEdit={handleCancelEdit}
      />

      <JobTaskSettings
        visible={isSettingsVisible}
        onClose={() => setIsSettingsVisible(false)}
        onSettingsSaved={reloadColumnsConfig}
      />
    </div>
  );
});

RegularTasks.displayName = "RegularTasks";
