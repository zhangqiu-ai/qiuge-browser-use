import { useEffect, useState, useCallback, memo, useRef } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import {
  Spin,
  Alert,
  Button,
  Form,
  message,
  Modal,
  Input,
  Segmented,
  Select,
  Switch,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  SettingOutlined,
  NodeExpandOutlined,
  NodeCollapseOutlined,
  EditOutlined,
  ReloadOutlined,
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
  JobTaskModals,
  JobTaskSettings,
} from "./components";
import { SimpleJobTaskForm } from "./components/SimpleJobTaskForm";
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

const { confirm } = Modal;
const { Search } = Input;

// 状态标签映射（与表单中的状态选项保持一致）
const STATUS_LABELS: Record<string, string> = {
  in_progress: "进行中",
  pending: "等待中",
  paused: "暂停中",
  completed: "完成",
  archived: "已归档",
  discarded: "废弃",
  other: "其它",
};

export const RegularTasks = memo(() => {
  // Store hooks
  const {
    count,
    isLoading,
    error,
    fetchJobTasks,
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
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<JobTask | null>(null);
  const [searchText, setSearchText] = useState("");
  const [isTaskModalVisible, setIsTaskModalVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<JobTask | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isSimpleMode, setIsSimpleMode] = useState(false);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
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
      // 如果当前正在编辑表单，暂时不自动刷新，以免影响操作
      if (!isFormVisible && !isTaskModalVisible) {
        handleRefreshData(true); // 静默刷新
      }
    }, 60000); // 60秒刷新一次

    return () => clearInterval(intervalId);
  }, [handleRefreshData, isFormVisible, isTaskModalVisible]);

  // 2. 窗口聚焦时刷新
  useEffect(() => {
    const onFocus = () => {
      // 用户回到页面时，立即刷新一次
      // 增加一个小的延迟，确保状态已稳定
      setTimeout(() => {
        if (!isFormVisible && !isTaskModalVisible) {
          handleRefreshData(true); // 静默刷新
        }
      }, 500);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [handleRefreshData, isFormVisible, isTaskModalVisible]);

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

    // 始终获取平铺数据（用于父任务选择）- 仅在非搜索状态下更新
    // 注意：搜索时由 handleSearch 处理，这里不重复获取
    if (!isSearchingRef.current) {
      fetchJobTasks(queryParams);
    }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 仅在组件挂载时执行一次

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
    };
  }, []);

  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    if (debouncedSearchRef.current) {
      debouncedSearchRef.current(value);
    }
  }, []);

  const handleShowTaskInfo = useCallback((record: JobTask) => {
    setSelectedTask(record);
    setIsTaskModalVisible(true);
  }, []);

  const handleCloseTaskModal = useCallback(() => {
    setIsTaskModalVisible(false);
    setSelectedTask(null);
  }, []);

  const handleEdit = useCallback((record: JobTask) => {
    console.log("📝 Editing record:", record);
    console.log("📝 Parent task ID in editing record:", record.parent_task_id);
    setEditingRecord(record);
    setIsFormVisible(true);
    setIsSimpleMode(false); // 编辑时默认使用详细模式
  }, []);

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
    setEditingRecord(null);
    setIsFormVisible(true);
    setIsSimpleMode(true); // 新建时默认使用简单模式
  }, []);

  const handleFormClose = useCallback(() => {
    setIsFormVisible(false);
    setEditingRecord(null);
    setIsSimpleMode(true); // 关闭时重置为简单模式
    form.resetFields();
  }, [form]);

  const handleFormSubmit = useCallback(
    async (values: any) => {
      try {
        // 确保必填字段存在
        if (
          !values.title ||
          !values.task_content ||
          !values.accepted_at ||
          !values.status ||
          !values.product_update_status
        ) {
          message.error("请填写所有必填字段");
          return;
        }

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
          task_content: values.task_content,
          accepted_at: values.accepted_at?.toISOString(),
          status: values.status,
          product_update_status: values.product_update_status,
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

        if (editingRecord) {
          // 更新时发送所有字段，包括可能为null的字段
          const updateData = {
            ...transformedValues,
            id: editingRecord.id,
          };

          console.log("🚀 Sending to backend:", updateData);

          await updateJobTask(updateData);
          message.success("任务更新成功");
        } else {
          await createJobTask(transformedValues);
          message.success("任务创建成功");
        }

        handleFormClose();
        // 刷新树形数据（带状态过滤）
        await fetchJobTasksTreeWithArchived();
      } catch (e) {
        // Error is already handled by the store
      }
    },
    [
      editingRecord,
      createJobTask,
      updateJobTask,
      handleFormClose,
      fetchJobTasksTreeWithArchived,
      ensureMoldExists,
    ],
  );

  const handleBatchCreate = useCallback(
    async (mainTaskValues: any, subTaskTemplates: any[]) => {
      try {
        // 确保必填字段存在
        if (
          !mainTaskValues.title ||
          !mainTaskValues.task_content ||
          !mainTaskValues.accepted_at ||
          !mainTaskValues.status ||
          !mainTaskValues.product_update_status
        ) {
          message.error("请填写所有必填字段");
          return;
        }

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
          task_content: mainTaskValues.task_content,
          accepted_at: toISOStringSafe(mainTaskValues.accepted_at),
          status: mainTaskValues.status,
          product_update_status: mainTaskValues.product_update_status,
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
              templateData.task_content || `${template.name}相关任务`,
            accepted_at: toISOStringSafe(mainTaskValues.accepted_at) || "",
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

        handleFormClose();
        // 刷新树形数据
        await fetchJobTasksTreeWithArchived();
      } catch (e) {
        // Error is already handled by the store
        console.error("❌ Batch create error:", e);
        message.error("批量创建失败，请查看控制台日志");
      }
    },
    [handleFormClose, fetchJobTasksTreeWithArchived, ensureMoldExists],
  );

  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: "确认删除",
        content: "您确定要删除这条任务吗？此操作无法撤销。",
        onOk: async () => {
          try {
            await deleteJobTask(id);
            message.success("任务删除成功");
            // 如果当前在编辑这条记录，关闭表单
            if (editingRecord && editingRecord.id === id) {
              handleFormClose();
            }
            // 刷新树形数据
            await fetchJobTasksTreeWithArchived();
          } catch (e) {
            // Error is already handled by the store
          }
        },
      });
    },
    [
      deleteJobTask,
      editingRecord,
      handleFormClose,
      fetchJobTasksTreeWithArchived,
    ],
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

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div
      style={{ backgroundColor: "#fafafa", minHeight: "100vh" }}
      onClick={handleWorkspaceClick}
    >
      {/* 顶部模式切换 */}
      {/* 统一工具栏容器 */}
      <div
        className="job-task-toolbar"
        style={{
          display: "flex",
          alignItems: "center",
          marginBottom: "5px",
          padding: "8px 12px",
          backgroundColor: "white",
          borderRadius: "12px",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
          border: "1px solid #f0f0f0",
          minHeight: 48,
          gap: 12,
        }}
      >
        {/* 模式切换 - 小型按钮组 */}
        <Segmented
          size="small"
          value={toolbarMode}
          options={[
            { label: "操作", value: "operation" },
            { label: "样式", value: "style" },
          ]}
          onChange={(value) => setToolbarMode(value as "operation" | "style")}
          style={{
            backgroundColor: "#f5f5f5",
            flexShrink: 0,
          }}
        />

        <div
          style={{
            width: 1,
            height: 24,
            backgroundColor: "#e8e8e8",
            flexShrink: 0,
          }}
        />

        {/* 操作模式内容 */}
        {toolbarMode === "operation" && (
          <>
            <div
              style={{
                display: "flex",
                gap: 12,
                alignItems: "center",
                flex: 1,
                overflow: "hidden",
              }}
            >
              <Search
                placeholder="搜索工作任务..."
                value={searchText}
                onChange={(e) => handleSearch(e.target.value)}
                style={{ width: 280, flexShrink: 0 }}
                prefix={<SearchOutlined />}
                allowClear
              />

              <Select
                mode="multiple"
                value={
                  archiveFilter === "all"
                    ? []
                    : Array.isArray(archiveFilter)
                      ? archiveFilter
                      : [archiveFilter]
                }
                onChange={(values) => {
                  if (!values || values.length === 0) {
                    setArchiveFilter("all");
                  } else {
                    setArchiveFilter(values as any);
                  }
                }}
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
                style={{ minWidth: 140, maxWidth: 280, flex: 1 }}
                options={[
                  { value: "in_progress", label: STATUS_LABELS.in_progress },
                  { value: "pending", label: STATUS_LABELS.pending },
                  { value: "paused", label: STATUS_LABELS.paused },
                  { value: "completed", label: STATUS_LABELS.completed },
                  { value: "archived", label: STATUS_LABELS.archived },
                  { value: "discarded", label: STATUS_LABELS.discarded },
                  { value: "other", label: STATUS_LABELS.other },
                ]}
              />
              <Tooltip title={expandAll ? "点击折叠全部" : "点击展开全部"}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 8px",
                    backgroundColor: "#f5f5f5",
                    borderRadius: 6,
                    flexShrink: 0,
                  }}
                >
                  <NodeCollapseOutlined
                    style={{
                      fontSize: 14,
                      color: expandAll ? "#bfbfbf" : "#1890ff",
                    }}
                  />
                  <Switch
                    size="small"
                    checked={expandAll}
                    onChange={handleExpandAllChange}
                  />
                  <NodeExpandOutlined
                    style={{
                      fontSize: 14,
                      color: expandAll ? "#1890ff" : "#bfbfbf",
                    }}
                  />
                </div>
              </Tooltip>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexShrink: 0,
              }}
            >
              <Tooltip title="刷新数据">
                <Button
                  size="small"
                  icon={<ReloadOutlined spin={isLoading} />}
                  onClick={() => handleRefreshData(false)} // 手动刷新显示 loading
                />
              </Tooltip>
              <Tooltip title={batchEditEnabled ? "退出批量编辑" : "批量编辑"}>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  type={batchEditEnabled ? "primary" : "default"}
                  onClick={handleBatchEditToggle}
                >
                  {batchEditEnabled && batchSelectedIds.length > 0
                    ? `已选 ${batchSelectedIds.length}`
                    : "批量"}
                </Button>
              </Tooltip>
              <Button
                size="small"
                icon={<SettingOutlined />}
                onClick={() => setIsSettingsVisible(true)}
              ></Button>
              <Button
                size="small"
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreate}
              >
                新建
              </Button>
            </div>
          </>
        )}

        {/* 样式模式内容 */}
        {toolbarMode === "style" && (
          <StyleToolbar
            selectedTaskIds={styleSelectedTaskIds}
            currentRowColor={
              styleSelectedTaskIds.length === 1
                ? rowColors[styleSelectedTaskIds[0]]
                : undefined
            }
            onBackgroundColorSelect={handleSelectionBackgroundColorChange}
            onTextColorSelect={handleSelectionTextColorChange}
            onApplyPreset={handleApplyPresetTemplate}
            onClearAll={handleClearSelectionColors}
            selectionMode={styleSelectionMode}
            onSelectionModeChange={handleStyleSelectionModeChange}
            onClearSelection={handleClearStyleSelection}
          />
        )}
      </div>

      <div
        style={{
          backgroundColor: "white",
          borderRadius: "12px",
          overflow: "hidden",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
          border: "1px solid #f0f0f0",
        }}
      >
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
              onAccept={(id: string) => useJobTasksStore.getState().accept(id)}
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
      </div>

      {/* 批量编辑浮动栏 */}
      {batchEditEnabled && (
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

      {isSimpleMode ? (
        <SimpleJobTaskForm
          visible={isFormVisible}
          editingRecord={editingRecord}
          form={form}
          onClose={handleFormClose}
          onFinish={handleFormSubmit}
          statuses={statuses}
          productUpdateStatuses={productUpdateStatuses}
          taskTypes={taskTypes}
          users={users}
          onDelete={handleDelete}
          onSwitchToDetailed={() => setIsSimpleMode(false)}
          availableParentTasks={(() => {
            const tasks = getAllTasks();
            console.log("📋 Available parent tasks (simple):", tasks);
            return tasks;
          })()} // 简单模式同样传入可选父任务
          onBatchCreate={handleBatchCreate} // 批量创建回调
          onRefreshUsers={handleRefreshUsers}
        />
      ) : (
        <JobTaskForm
          visible={isFormVisible}
          editingRecord={editingRecord}
          form={form}
          onClose={handleFormClose}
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
          availableParentTasks={(() => {
            const tasks = getAllTasks();
            return tasks;
          })()} // 传入所有任务作为可选父任务，因为任何任务都可以成为父任务
          isSimpleMode={isSimpleMode}
          onModeChange={setIsSimpleMode}
          onRefreshUsers={handleRefreshUsers}
        />
      )}

      <JobTaskModals
        isTaskModalVisible={isTaskModalVisible}
        selectedTask={selectedTask}
        onCloseTaskModal={handleCloseTaskModal}
        molds={molds}
        products={products}
        users={users}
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
