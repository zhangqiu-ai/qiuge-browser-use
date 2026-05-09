import { useEffect, useState, useCallback, memo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Spin,
  Alert,
  Button,
  Form,
  Modal,
  Input,
  Select,
  Card,
  Row,
  Col,
  Statistic,
  Space,
  Segmented,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  ReloadOutlined,
  SyncOutlined,
  PauseCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  useRecurringTasksStore,
  useMoldsStore,
  useProductsStore,
  useUsersStore,
  useJobTasksStore,
} from "../../../stores";
import type {
  RecurringTask,
  CreateRecurringTaskRequest,
  ViewMode,
} from "../../../api/slice/recurring-task/types";
import {
  RECURRING_TASK_STATUS_LABELS,
  RECURRENCE_TYPE_LABELS,
  VIEW_MODE_LABELS,
} from "../../../api/slice/recurring-task/types";
import {
  RecurringTaskTable,
  RecurringTaskForm,
  InstanceHistoryModal,
} from "./components";
import { notificationIpc } from "../../../ipc/notificationIpc";
import {
  debounce,
  type DebouncedFunction,
} from "../../../common/utils/debounce";

const { Search } = Input;
const { confirm } = Modal;

export const RecurringTasks = memo(() => {
  // Store hooks
  const {
    recurringTasks,
    count,
    isLoading,
    error,
    queryParams,
    statistics,
    statisticsLoading,
    viewMode,
    fetchRecurringTasks,
    fetchStatistics,
    createRecurringTask,
    updateRecurringTask,
    deleteRecurringTask,
    pauseRecurringTask,
    resumeRecurringTask,
    cancelRecurringTask,
    triggerRecurringTask,
    setViewMode,
  } = useRecurringTasksStore();

  const { fetchMolds } = useMoldsStore();
  const { fetchProducts } = useProductsStore();
  const { fetchUsers } = useUsersStore();
  const { taskTypes, priorities, fetchTaskTypes, fetchPriorities } =
    useJobTasksStore();

  // Local state
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RecurringTask | null>(
    null,
  );
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    undefined,
  );
  const [recurrenceTypeFilter, setRecurrenceTypeFilter] = useState<
    string | undefined
  >(undefined);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [historyTask, setHistoryTask] = useState<RecurringTask | null>(null);

  const [form] = Form.useForm();
  const [searchParams, setSearchParams] = useSearchParams();
  const hasHandledUrlTaskId = useRef(false);

  // 防抖搜索函数 ref
  const debouncedSearchRef = useRef<DebouncedFunction<
    (value: string) => void
  > | null>(null);

  // 初始化防抖搜索函数
  useEffect(() => {
    debouncedSearchRef.current = debounce((searchValue: string) => {
      const trimmedSearch = searchValue.trim();
      const currentState = useRecurringTasksStore.getState();

      useRecurringTasksStore.getState().fetchRecurringTasks({
        ...currentState.queryParams,
        page: 1,
        search: trimmedSearch || undefined,
      });
    }, 300);

    return () => {
      if (debouncedSearchRef.current?.cancel) {
        debouncedSearchRef.current.cancel();
      }
    };
  }, []);

  // 初始化数据加载
  useEffect(() => {
    fetchRecurringTasks();
    fetchStatistics();
    fetchMolds({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
    fetchTaskTypes();
    fetchPriorities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 处理 URL 中的 taskId 参数，自动打开对应任务
  useEffect(() => {
    const taskId = searchParams.get("taskId");
    if (taskId && recurringTasks.length > 0 && !hasHandledUrlTaskId.current) {
      const task = recurringTasks.find((t) => t.id === taskId);
      if (task) {
        setEditingRecord(task);
        setIsFormVisible(true);
        hasHandledUrlTaskId.current = true;
        // 清除 URL 参数
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, recurringTasks, setSearchParams]);

  // 刷新数据
  const handleRefresh = useCallback(() => {
    fetchRecurringTasks(queryParams);
    fetchStatistics();
  }, [fetchRecurringTasks, fetchStatistics, queryParams]);

  // 搜索（实时防抖搜索）
  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    if (debouncedSearchRef.current) {
      debouncedSearchRef.current(value);
    }
  }, []);

  // 状态过滤
  const handleStatusChange = useCallback(
    (value: string | undefined) => {
      setStatusFilter(value);
      fetchRecurringTasks({
        ...queryParams,
        page: 1,
        status: value as any,
      });
    },
    [fetchRecurringTasks, queryParams],
  );

  // 循环类型过滤
  const handleRecurrenceTypeChange = useCallback(
    (value: string | undefined) => {
      setRecurrenceTypeFilter(value);
      fetchRecurringTasks({
        ...queryParams,
        page: 1,
        recurrence_type: value as any,
      });
    },
    [fetchRecurringTasks, queryParams],
  );

  // 视图模式切换
  const handleViewModeChange = useCallback(
    (value: string | number) => {
      setViewMode(value as ViewMode);
    },
    [setViewMode],
  );

  // 分页
  const handleTableChange = useCallback(
    (pagination: any) => {
      fetchRecurringTasks({
        ...queryParams,
        page: pagination.current,
        size: pagination.pageSize,
      });
    },
    [fetchRecurringTasks, queryParams],
  );

  // 新建
  const handleCreate = useCallback(() => {
    setEditingRecord(null);
    setIsFormVisible(true);
  }, []);

  // 编辑
  const handleEdit = useCallback((record: RecurringTask) => {
    setEditingRecord(record);
    setIsFormVisible(true);
  }, []);

  // 关闭表单
  const handleFormClose = useCallback(() => {
    setIsFormVisible(false);
    setEditingRecord(null);
    form.resetFields();
  }, [form]);

  // 提交表单
  const handleFormSubmit = useCallback(
    async (values: CreateRecurringTaskRequest) => {
      try {
        if (editingRecord) {
          await updateRecurringTask({ ...values, id: editingRecord.id });
        } else {
          await createRecurringTask(values);
        }
        handleFormClose();
        fetchStatistics();
      } catch (e) {
        // 错误已在 store 中处理
      }
    },
    [
      editingRecord,
      createRecurringTask,
      updateRecurringTask,
      handleFormClose,
      fetchStatistics,
    ],
  );

  // 删除
  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: "确认删除",
        content: "确定要删除这个循环任务吗？相关的执行记录也会被删除。",
        okText: "删除",
        okType: "danger",
        cancelText: "取消",
        onOk: async () => {
          await deleteRecurringTask(id);
          if (isFormVisible) {
            handleFormClose();
          }
          fetchStatistics();
        },
      });
    },
    [deleteRecurringTask, isFormVisible, handleFormClose, fetchStatistics],
  );

  // 暂停
  const handlePause = useCallback(
    async (id: string) => {
      await pauseRecurringTask(id);
      fetchStatistics();
    },
    [pauseRecurringTask, fetchStatistics],
  );

  // 恢复
  const handleResume = useCallback(
    async (id: string) => {
      await resumeRecurringTask(id);
      fetchStatistics();
    },
    [resumeRecurringTask, fetchStatistics],
  );

  // 取消
  const handleCancel = useCallback(
    (id: string) => {
      confirm({
        title: "确认取消",
        content: "确定要取消这个循环任务吗？取消后将不再自动执行。",
        okText: "取消任务",
        okType: "danger",
        cancelText: "返回",
        onOk: async () => {
          await cancelRecurringTask(id);
          fetchStatistics();
        },
      });
    },
    [cancelRecurringTask, fetchStatistics],
  );

  // 手动触发
  const handleTrigger = useCallback(
    async (id: string) => {
      // 获取任务信息用于弹窗通知
      const task = recurringTasks.find((t) => t.id === id);

      // 执行触发
      await triggerRecurringTask(id);

      // 如果任务启用了弹窗提醒，则显示通知
      if (task?.enable_popup_reminder) {
        try {
          const notificationId = `recurring-manual-${id}-${Date.now()}`;
          await notificationIpc.showNotification({
            id: notificationId,
            title: task.title,
            content:
              task.task_content || task.description || "循环任务已手动触发",
            type: "recurring_task",
            taskId: task.id,
            priority:
              (task.priority?.toLowerCase() as
                | "low"
                | "medium"
                | "high"
                | "urgent") || "medium",
            scheduledAt: new Date().toISOString(),
            duration:
              task.popup_auto_close_seconds === 0
                ? 0
                : (task.popup_auto_close_seconds || 10) * 1000,
          });
        } catch (error) {
          console.error("Failed to show notification popup:", error);
        }
      }
    },
    [triggerRecurringTask, recurringTasks],
  );

  // 查看历史
  const handleViewHistory = useCallback((record: RecurringTask) => {
    setHistoryTask(record);
    setHistoryModalVisible(true);
  }, []);

  const handleCloseHistory = useCallback(() => {
    setHistoryModalVisible(false);
    setHistoryTask(null);
  }, []);

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  const summaryCardStyle = {
    backgroundColor: "var(--surface-1)",
    border: "1px solid var(--border-default)",
    borderRadius: 18,
    boxShadow: "var(--shadow-soft)",
  };

  const pageSurfaceStyle = {
    backgroundColor: "var(--surface-1)",
    border: "1px solid var(--border-default)",
    borderRadius: 20,
    boxShadow: "var(--shadow-soft)",
    overflow: "hidden" as const,
  };

  return (
    <div
      style={{
        backgroundColor: "var(--app-bg)",
        minHeight: "100%",
        paddingBottom: 72,
      }}
    >
      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            loading={statisticsLoading}
            style={summaryCardStyle}
            styles={{ body: { padding: "14px 18px" } }}
          >
            <Statistic
              title="全部任务"
              value={statistics?.total || 0}
              prefix={<SyncOutlined style={{ color: "#1890ff" }} />}
              valueStyle={{ fontSize: 22 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            loading={statisticsLoading}
            style={summaryCardStyle}
            styles={{ body: { padding: "14px 18px" } }}
          >
            <Statistic
              title="活跃中"
              value={statistics?.active || 0}
              prefix={<ClockCircleOutlined style={{ color: "#52c41a" }} />}
              valueStyle={{ color: "#52c41a", fontSize: 22 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            loading={statisticsLoading}
            style={summaryCardStyle}
            styles={{ body: { padding: "14px 18px" } }}
          >
            <Statistic
              title="已暂停"
              value={statistics?.paused || 0}
              prefix={<PauseCircleOutlined style={{ color: "#faad14" }} />}
              valueStyle={{ color: "#faad14", fontSize: 22 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            loading={statisticsLoading}
            style={summaryCardStyle}
            styles={{ body: { padding: "14px 18px" } }}
          >
            <Statistic
              title="今日执行"
              value={statistics?.today_executions || 0}
              prefix={<CheckCircleOutlined style={{ color: "#722ed1" }} />}
              valueStyle={{ color: "#722ed1", fontSize: 22 }}
            />
          </Card>
        </Col>
      </Row>

      <div style={pageSurfaceStyle}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            padding: "12px 14px",
            backgroundColor: "var(--surface-1)",
            borderBottom: "1px solid var(--border-default)",
          }}
        >
          <Space wrap>
            <Segmented
              value={viewMode}
              onChange={handleViewModeChange}
              size="middle"
              options={[
                {
                  value: "all",
                  label: VIEW_MODE_LABELS.all,
                  icon: <TeamOutlined />,
                },
                {
                  value: "mine",
                  label: VIEW_MODE_LABELS.mine,
                  icon: <UserOutlined />,
                },
              ]}
            />
            <Search
              placeholder="搜索任务标题、内容..."
              value={searchText}
              onChange={(e) => handleSearch(e.target.value)}
              style={{ width: 240 }}
              prefix={<SearchOutlined />}
              allowClear
              onClear={() => handleSearch("")}
              size="middle"
            />
            <Select
              placeholder="状态筛选"
              value={statusFilter}
              onChange={handleStatusChange}
              allowClear
              size="middle"
              style={{ width: 96 }}
              options={Object.entries(RECURRING_TASK_STATUS_LABELS).map(
                ([value, label]) => ({ value, label }),
              )}
            />
            <Select
              placeholder="循环类型"
              value={recurrenceTypeFilter}
              onChange={handleRecurrenceTypeChange}
              allowClear
              size="middle"
              style={{ width: 106 }}
              options={Object.entries(RECURRENCE_TYPE_LABELS).map(
                ([value, label]) => ({ value, label }),
              )}
            />
          </Space>
          <Space>
            <Button
              size="middle"
              style={{ height: 36, minWidth: 36 }}
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
            ></Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
              style={{
                boxShadow: "none",
                height: 38,
                paddingInline: 16,
                borderRadius: 12,
              }}
            >
              新建循环任务
            </Button>
          </Space>
        </div>

        <Spin spinning={isLoading}>
          <RecurringTaskTable
            dataSource={recurringTasks}
            loading={isLoading}
            pagination={{
              current: queryParams.page || 1,
              pageSize: queryParams.size || 20,
              total: count,
            }}
            onTableChange={handleTableChange}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onPause={handlePause}
            onResume={handleResume}
            onCancel={handleCancel}
            onTrigger={handleTrigger}
            onViewHistory={handleViewHistory}
            searchKeyword={searchText}
          />
        </Spin>
      </div>

      {/* 表单弹窗 */}
      <RecurringTaskForm
        visible={isFormVisible}
        editingRecord={editingRecord}
        form={form}
        onClose={handleFormClose}
        onFinish={handleFormSubmit}
        onDelete={handleDelete}
        taskTypes={taskTypes}
        priorities={priorities}
      />

      {/* 执行历史弹窗 */}
      <InstanceHistoryModal
        visible={historyModalVisible}
        task={historyTask}
        onClose={handleCloseHistory}
      />
    </div>
  );
});

RecurringTasks.displayName = "RecurringTasks";
