import { useState, useEffect, useCallback } from "react";
import {
  Card,
  Table,
  Button,
  Input,
  Space,
  Tag,
  Tooltip,
  Drawer,
  Modal,
  message,
  Typography,
  Select,
  Empty,
  Popconfirm,
  Form,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  FilterOutlined,
  ScheduleOutlined,
  CloseOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { useSettingsStore } from "../../stores";
import { cronTaskApi } from "../../api";
import type {
  APSchedulerTask,
  APSchedulerTaskCreateRequest,
  APSchedulerStrategyConfigResponse,
  TaskStatus,
} from "../../api/slice/cronTask/types";
import TaskForm from "./components/TaskForm";
import TaskDetail from "./components/TaskDetail";
import StatusBadge from "./components/StatusBadge";
import MaintenanceTaskPanel from "./components/MaintenanceTaskPanel";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { Title, Text } = Typography;
const { Option } = Select;

export const BackendCronTask = () => {
  const { t } = useTranslation();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const [form] = Form.useForm();

  // State management
  const [tasks, setTasks] = useState<APSchedulerTask[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<APSchedulerTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [strategyConfigs, setStrategyConfigs] = useState<
    APSchedulerStrategyConfigResponse[]
  >([]);

  // Drawer state
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerTitle, setDrawerTitle] = useState("");
  const [editingTask, setEditingTask] = useState<APSchedulerTask | null>(null);

  // Detail modal state
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailTask, setDetailTask] = useState<APSchedulerTask | null>(null);

  // 搜索和过滤
  useEffect(() => {
    // 前端搜索和过滤逻辑
    let result = [...tasks];

    // 按名称搜索
    if (searchText) {
      result = result.filter(
        (task) =>
          task.name.toLowerCase().includes(searchText.toLowerCase()) ||
          task.task_number.toLowerCase().includes(searchText.toLowerCase()) ||
          task.task_tags.toLowerCase().includes(searchText.toLowerCase()),
      );
    }

    // 按状态过滤
    if (statusFilter !== "all") {
      result = result.filter((task) => task.status === statusFilter);
    }

    setFilteredTasks(result);
    setTotal(result.length);
  }, [tasks, searchText, statusFilter]);

  // 搜索防抖处理
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      // 不需要调用handleSearch，因为已经在上面的useEffect中进行了过滤
    }, 300);

    return () => clearTimeout(debounceTimer);
  }, [searchText]);

  // Load task list
  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const response = await cronTaskApi.getTasksApi({
        // 不再传入搜索和过滤参数
        // 如果需要分页，可以保留分页参数
        skip: 0,
        limit: 1000, // 获取更多数据以便前端过滤
      });
      setTasks(response.data);
      // 总数由前端过滤后决定
    } catch (error) {
      console.error("Failed to fetch tasks:", error);
      message.error(t("backendCronTask.failedToFetchTasks"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  // Load strategy configurations
  const fetchStrategyConfigs = useCallback(async () => {
    try {
      const response = await cronTaskApi.getAllStrategyConfigsApi();
      setStrategyConfigs(response.data);
    } catch (error) {
      console.error("Failed to fetch strategy configs:", error);
      message.error(t("backendCronTask.failedToFetchTaskConfigs"));
    }
  }, [t]);

  // Initialize loading
  useEffect(() => {
    fetchTasks();
    fetchStrategyConfigs();
  }, [fetchTasks, fetchStrategyConfigs]);

  // Handle task status change
  const handleStatusChange = async (
    taskId: string,
    action: "start" | "stop",
  ) => {
    try {
      setLoading(true);
      if (action === "start") {
        await cronTaskApi.startTaskApi(taskId);
        message.success(t("backendCronTask.taskStarted"));
      } else {
        await cronTaskApi.stopTaskApi(taskId);
        message.success(t("backendCronTask.taskStopped"));
      }
      fetchTasks();
    } catch (error) {
      console.error(`Failed to ${action} task:`, error);
      message.error(
        t(
          `backendCronTask.failedTo${action.charAt(0).toUpperCase() + action.slice(1)}Task`,
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  // Delete task
  const handleDelete = async (taskId: string) => {
    try {
      setLoading(true);
      await cronTaskApi.deleteTaskApi(taskId);
      message.success(t("backendCronTask.taskDeleted"));
      fetchTasks();
    } catch (error) {
      console.error("Failed to delete task:", error);
      message.error(t("backendCronTask.failedToDeleteTask"));
    } finally {
      setLoading(false);
    }
  };

  // Edit task
  const handleEdit = (task: APSchedulerTask) => {
    setEditingTask(task);
    setDrawerTitle(t("editTask"));
    setDrawerVisible(true);
  };

  // View task details
  const handleViewDetail = (task: APSchedulerTask) => {
    setDetailTask(task);
    setDetailVisible(true);
  };

  // Create new task
  const handleCreate = () => {
    setEditingTask(null);
    setDrawerTitle(t("createTask"));
    setDrawerVisible(true);
  };

  // Save task
  const handleSave = async (values: APSchedulerTaskCreateRequest) => {
    try {
      setLoading(true);
      if (editingTask) {
        await cronTaskApi.updateTaskApi(editingTask.id, values);
        message.success(t("backendCronTask.taskUpdated"));
      } else {
        await cronTaskApi.createTaskApi(values);
        message.success(t("backendCronTask.taskCreated"));
      }
      setDrawerVisible(false);
      fetchTasks();
    } catch (error) {
      console.error("Failed to save task:", error);
      message.error(t("backendCronTask.failedToSaveTask"));
    } finally {
      setLoading(false);
    }
  };

  // Reset filter
  const handleReset = () => {
    setSearchText("");
    setStatusFilter("all");
    setCurrentPage(1);
    // 不需要调用fetchTasks，因为我们只是重置了过滤条件
  };

  // Table column definitions
  const columns = [
    {
      title: t("backendCronTask.name"),
      dataIndex: "name",
      key: "name",
      render: (text: string, record: APSchedulerTask) => (
        <a
          className={`hover:text-blue-500 ${isDarkMode ? "text-gray-100" : ""}`}
          onClick={() => handleViewDetail(record)}
        >
          {text}
        </a>
      ),
    },
    {
      title: t("backendCronTask.status"),
      dataIndex: "status",
      key: "status",
      render: (status: TaskStatus) => <StatusBadge status={status} />,
    },
    {
      title: t("backendCronTask.taskNumber"),
      dataIndex: "task_number",
      key: "task_number",
      className: isDarkMode ? "text-gray-300" : "",
    },
    {
      title: t("backendCronTask.periodicity"),
      dataIndex: "periodicity",
      key: "periodicity",
      render: (text: string) => (
        <Tag
          color={isDarkMode ? "blue" : "geekblue"}
          className={isDarkMode ? "bg-blue-900/30" : ""}
        >
          {text}
        </Tag>
      ),
    },
    {
      title: t("backendCronTask.tags"),
      dataIndex: "task_tags",
      key: "task_tags",
      render: (tags: string) => (
        <>
          {tags.split(",").map((tag) => (
            <Tag
              color={isDarkMode ? "cyan" : "blue"}
              key={tag.trim()}
              className={`mb-1 ${isDarkMode ? "bg-cyan-900/30" : ""}`}
            >
              {tag.trim()}
            </Tag>
          ))}
        </>
      ),
    },
    {
      title: t("backendCronTask.actions"),
      key: "actions",
      render: (_: any, record: APSchedulerTask) => (
        <Space size="small">
          <Tooltip
            title={
              record.status === "running"
                ? t("backendCronTask.stopTask")
                : t("backendCronTask.startTask")
            }
          >
            <Button
              type="text"
              icon={
                record.status === "running" ? (
                  <PauseCircleOutlined className="text-red-500" />
                ) : (
                  <PlayCircleOutlined className="text-green-500" />
                )
              }
              onClick={() =>
                handleStatusChange(
                  record.id,
                  record.status === "running" ? "stop" : "start",
                )
              }
              className={isDarkMode ? "hover:bg-gray-700" : ""}
            />
          </Tooltip>
          <Tooltip title={t("backendCronTask.editTask")}>
            <Button
              type="text"
              icon={
                <EditOutlined
                  className={isDarkMode ? "text-blue-400" : "text-blue-500"}
                />
              }
              onClick={() => handleEdit(record)}
              className={isDarkMode ? "hover:bg-gray-700" : ""}
            />
          </Tooltip>
          <Tooltip title={t("backendCronTask.deleteTask")}>
            <Popconfirm
              title={t("backendCronTask.confirmDeleteTask")}
              onConfirm={() => handleDelete(record.id)}
              okText={t("yes")}
              cancelText={t("no")}
              okButtonProps={{ danger: true }}
            >
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                className={isDarkMode ? "hover:bg-gray-700 text-red-400" : ""}
              />
            </Popconfirm>
          </Tooltip>
        </Space>
      ),
    },
  ];

  // Render content
  return (
    <div
      className={`p-6 min-h-screen ${isDarkMode ? "bg-gray-900" : "bg-gray-50"}`}
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center">
          <ScheduleOutlined
            className={`text-2xl mr-3 ${isDarkMode ? "text-blue-400" : "text-blue-500"}`}
          />
          <Title
            level={2}
            className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
          >
            {t("backendCronTask.scheduledTasks")}
          </Title>
        </div>

        <Card
          className={`shadow-lg overflow-hidden transition-all duration-300 ${
            isDarkMode
              ? "bg-gray-800 border-gray-700 text-gray-100"
              : "bg-white"
          }`}
          variant="borderless"
          style={{ borderRadius: "12px" }}
        >
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
            <Text
              className={`text-lg font-medium ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}
            >
              {t("backendCronTask.total")}: {total} {t("backendCronTask.tasks")}
            </Text>
            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
              <Input
                placeholder={t("backendCronTask.searchTaskName")}
                prefix={
                  <SearchOutlined
                    className={isDarkMode ? "text-gray-500" : ""}
                  />
                }
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className={`w-full sm:w-64 ${isDarkMode ? "bg-gray-700 border-gray-600 text-white" : ""}`}
                allowClear
              />
              <Select
                placeholder={t("backendCronTask.filterByStatus")}
                value={statusFilter}
                onChange={setStatusFilter}
                className={`w-full sm:w-40 ${isDarkMode ? "text-white" : ""}`}
                suffixIcon={
                  <FilterOutlined
                    className={isDarkMode ? "text-gray-400" : ""}
                  />
                }
                popupClassName={isDarkMode ? "bg-gray-800" : ""}
              >
                <Option value="all">{t("backendCronTask.allStatus")}</Option>
                <Option value="running">{t("backendCronTask.running")}</Option>
                <Option value="paused">{t("backendCronTask.paused")}</Option>
                <Option value="error">{t("backendCronTask.error")}</Option>
                <Option value="completed">
                  {t("backendCronTask.completed")}
                </Option>
              </Select>
              <Space>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={handleReset}
                  className={
                    isDarkMode
                      ? "border-gray-600 text-gray-300 hover:text-white hover:border-gray-500"
                      : ""
                  }
                >
                  {t("backendCronTask.reset")}
                </Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleCreate}
                  className={
                    isDarkMode
                      ? "bg-blue-600 hover:bg-blue-500 border-blue-700"
                      : ""
                  }
                >
                  {t("backendCronTask.createTask")}
                </Button>
              </Space>
            </div>
          </div>

          <Table
            dataSource={filteredTasks}
            columns={columns}
            rowKey="id"
            loading={loading}
            pagination={{
              current: currentPage,
              pageSize: pageSize,
              total: total,
              onChange: (page) => setCurrentPage(page),
              onShowSizeChange: (_, size) => setPageSize(size),
              showSizeChanger: true,
              showTotal: (total) => t("backendCronTask.totalItems", { total }),
              className: isDarkMode ? "text-gray-300" : "",
            }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <span className={isDarkMode ? "text-gray-400" : ""}>
                      {t("backendCronTask.noTasksFound")}
                    </span>
                  }
                />
              ),
            }}
            className={isDarkMode ? "ant-table-dark" : ""}
            rowClassName={() =>
              isDarkMode ? "bg-gray-800 hover:bg-gray-700" : ""
            }
          />
        </Card>

        <MaintenanceTaskPanel isDarkMode={isDarkMode} />

        {/* Task form drawer */}
        <Drawer
          title={<div style={formOverlayTitleTextStyle}>{drawerTitle}</div>}
          placement="right"
          width={600}
          onClose={() => setDrawerVisible(false)}
          open={drawerVisible}
          styles={{
            ...(constrainedFormDrawerStyles || {}),
            body: {
              ...(constrainedFormDrawerStyles?.body || {}),
              background: isDarkMode ? "#1f1f1f" : "#fff",
              color: isDarkMode ? "#fff" : "rgba(0, 0, 0, 0.85)",
            },
            header: {
              ...(constrainedFormDrawerStyles?.header || {}),
              background: isDarkMode ? "#141414" : "#fff",
              color: isDarkMode ? "#fff" : "rgba(0, 0, 0, 0.85)",
            },
            footer: {
              ...(constrainedFormDrawerStyles?.footer || {}),
              background: isDarkMode ? "#141414" : "#fff",
              borderTop: isDarkMode ? "1px solid #303030" : "1px solid #f0f0f0",
            },
          }}
          className={isDarkMode ? "ant-drawer-dark" : ""}
          footer={
            <div className="flex justify-end">
              <Button
                onClick={() => setDrawerVisible(false)}
                icon={<CloseOutlined />}
                style={overlayActionButtonStyle}
                className={
                  isDarkMode ? "border-gray-600 text-gray-300 mr-2" : "mr-2"
                }
              >
                {t("backendCronTask.cancel")}
              </Button>
              <Button
                type="primary"
                onClick={() => form.submit()}
                icon={<SaveOutlined />}
                style={overlayActionButtonStyle}
              >
                {t("backendCronTask.saveTask")}
              </Button>
            </div>
          }
        >
          <TaskForm
            task={editingTask}
            onSave={handleSave}
            strategyConfigs={strategyConfigs}
            isDarkMode={isDarkMode}
            form={form}
          />
        </Drawer>

        {/* Task detail modal */}
        <Modal
          title={
            <div className="flex items-center">
              <ScheduleOutlined
                className={`mr-2 ${isDarkMode ? "text-blue-400" : "text-blue-500"}`}
              />
              <span>{t("backendCronTask.taskDetail")}</span>
            </div>
          }
          open={detailVisible}
          onCancel={() => setDetailVisible(false)}
          footer={[
            <Button
              key="close"
              onClick={() => setDetailVisible(false)}
              className={isDarkMode ? "border-gray-600 text-gray-300" : ""}
            >
              {t("backendCronTask.close")}
            </Button>,
            detailTask && (
              <Button
                key="edit"
                type="primary"
                icon={<EditOutlined />}
                onClick={() => {
                  setDetailVisible(false);
                  if (detailTask) handleEdit(detailTask);
                }}
              >
                {t("backendCronTask.editTask")}
              </Button>
            ),
          ]}
          width={700}
          className={isDarkMode ? "ant-modal-dark" : ""}
          styles={{
            body: {
              background: isDarkMode ? "#1f1f1f" : "#fff",
              padding: "20px",
            },
          }}
          style={{ top: 20 }}
        >
          {detailTask && (
            <TaskDetail task={detailTask} isDarkMode={isDarkMode} />
          )}
        </Modal>
      </div>
    </div>
  );
};
