import { useEffect, useState, useCallback, memo } from "react";
import {
  Spin,
  Alert,
  Button,
  Form,
  message,
  Modal,
  Input,
  Segmented,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  UnorderedListOutlined,
  ApartmentOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import {
  useJobTasksStore,
  useMoldsStore,
  useProductsStore,
  useUsersStore,
} from "../../stores";
import { useAuthStore } from "../../stores";
import { JobTask } from "../../api/slice/job-task/types";
import {
  JobTaskTable,
  JobTaskForm,
  JobTaskModals,
  JobTaskSettings,
} from "./components";
import { SimpleJobTaskForm } from "./components/SimpleJobTaskForm";
import { userSettingApi } from "../../api/slice/user-setting";
import {
  JobTaskTableColumnsConfig,
  DEFAULT_JOB_TASK_TABLE_COLUMNS,
} from "../../api/slice/user-setting/types";

const { confirm } = Modal;
const { Search } = Input;

export const JobTasks = memo(() => {
  // Store hooks
  const {
    JobTasks,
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
    fetchStatuses,
    fetchProductUpdateStatuses,
    fetchDrawingUploadStatuses,
    fetchPriorities,
    // 新增的树形相关字段
    isTreeView,
    jobTasksTree,
    fetchJobTasksTree,
    setTreeView,
    getAllTasks,
  } = useJobTasksStore();

  const { molds, fetchMolds } = useMoldsStore();
  const { products, fetchProducts } = useProductsStore();
  const { users, fetchUsers } = useUsersStore();
  const currentUserId = useAuthStore((s) => s.userInfo?.id);

  // 获取表格列配置
  const [columnsConfig, setColumnsConfig] = useState<JobTaskTableColumnsConfig>(
    DEFAULT_JOB_TASK_TABLE_COLUMNS,
  );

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

  // State
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<JobTask | null>(null);
  const [searchText, setSearchText] = useState("");
  const [isTaskModalVisible, setIsTaskModalVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<JobTask | null>(null);
  const [isSimpleMode, setIsSimpleMode] = useState(false);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);

  // Form
  const [form] = Form.useForm();

  // Effects
  useEffect(() => {
    // 始终获取平铺数据（用于父任务选择）
    fetchJobTasks(queryParams);

    // 根据当前视图模式获取相应的显示数据
    if (isTreeView) {
      fetchJobTasksTree();
    }

    fetchStatuses();
    fetchProductUpdateStatuses();
    fetchDrawingUploadStatuses();
    fetchPriorities();
    fetchMolds({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });

    // 加载表格列配置
    reloadColumnsConfig();
  }, [
    isTreeView,
    fetchJobTasks,
    fetchJobTasksTree,
    queryParams,
    fetchStatuses,
    fetchProductUpdateStatuses,
    fetchDrawingUploadStatuses,
    fetchPriorities,
    fetchMolds,
    fetchProducts,
    fetchUsers,
    reloadColumnsConfig,
  ]);

  // Handlers
  const handleTableChange = useCallback(
    (pagination: any) => {
      fetchJobTasks({
        ...queryParams,
        page: pagination.current,
        size: pagination.pageSize,
      });
    },
    [fetchJobTasks, queryParams],
  );

  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    // 可以在这里添加实际的搜索逻辑
    // fetchJobTasks({ ...queryParams, search: value });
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

        const transformedValues = {
          // 必填字段
          title: values.title,
          task_content: values.task_content,
          accepted_at: values.accepted_at?.toISOString(),
          status: values.status,
          product_update_status: values.product_update_status,
          // 可选字段
          priority: values.priority || "medium",
          notes: values.notes || null,
          mold_id: values.mold_id || null,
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
          message.success("个人任务更新成功");
        } else {
          await createJobTask(transformedValues);
          message.success("个人任务创建成功");
        }

        handleFormClose();
        // 根据当前视图模式刷新数据
        if (isTreeView) {
          await fetchJobTasksTree();
        } else {
          await fetchJobTasks(queryParams);
        }
      } catch (e) {
        // Error is already handled by the store
      }
    },
    [
      editingRecord,
      createJobTask,
      updateJobTask,
      handleFormClose,
      fetchJobTasks,
      fetchJobTasksTree,
      queryParams,
      isTreeView,
    ],
  );

  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: "确认删除",
        content: "您确定要删除这条个人任务吗？此操作无法撤销。",
        onOk: async () => {
          try {
            await deleteJobTask(id);
            message.success("个人任务删除成功");
            // 如果当前在编辑这条记录，关闭表单
            if (editingRecord && editingRecord.id === id) {
              handleFormClose();
            }
            // 根据当前视图模式刷新数据
            if (isTreeView) {
              await fetchJobTasksTree();
            } else {
              await fetchJobTasks(queryParams);
            }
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
      fetchJobTasks,
      fetchJobTasksTree,
      queryParams,
      isTreeView,
    ],
  );

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div
      style={{ padding: 24, backgroundColor: "#fafafa", minHeight: "100vh" }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
          padding: "20px 24px",
          backgroundColor: "white",
          borderRadius: "12px",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
          border: "1px solid #f0f0f0",
        }}
      >
        <div
          style={{ display: "flex", gap: 16, alignItems: "center", flex: 1 }}
        >
          <Search
            placeholder="搜索工作任务..."
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
            allowClear
          />
          <Segmented
            value={isTreeView ? "tree" : "flat"}
            options={[
              {
                label: (
                  <div
                    style={{
                      padding: "4px 8px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <UnorderedListOutlined style={{ fontSize: "14px" }} />
                    <span>平铺视图</span>
                  </div>
                ),
                value: "flat",
              },
              {
                label: (
                  <div
                    style={{
                      padding: "4px 8px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <ApartmentOutlined style={{ fontSize: "14px" }} />
                    <span>树形视图</span>
                  </div>
                ),
                value: "tree",
              },
            ]}
            onChange={(value) => {
              const newTreeView = value === "tree";
              setTreeView(newTreeView);
              if (newTreeView) {
                fetchJobTasksTree();
              } else {
                fetchJobTasks(queryParams);
              }
            }}
            style={{
              backgroundColor: "#f5f5f5",
              borderRadius: "8px",
              padding: "2px",
            }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Button
            icon={<SettingOutlined />}
            onClick={() => setIsSettingsVisible(true)}
            style={{
              borderRadius: "8px",
              fontWeight: "500",
            }}
          >
            设置
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreate}
            style={{
              borderRadius: "8px",
              boxShadow: "0 2px 4px rgba(24, 144, 255, 0.2)",
              fontWeight: "500",
            }}
          >
            新建任务
          </Button>
        </div>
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
          <JobTaskTable
            JobTasks={isTreeView ? jobTasksTree : JobTasks}
            count={count}
            isLoading={isLoading}
            queryParams={queryParams}
            isTreeView={isTreeView}
            columnsConfig={columnsConfig}
            onColumnsConfigChange={setColumnsConfig}
            onTableChange={handleTableChange}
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
            onArchive={(id: string) => useJobTasksStore.getState().archive(id)}
          />
        </Spin>
      </div>

      {isSimpleMode ? (
        <SimpleJobTaskForm
          visible={isFormVisible}
          editingRecord={editingRecord}
          form={form}
          onClose={handleFormClose}
          onFinish={handleFormSubmit}
          statuses={statuses}
          productUpdateStatuses={productUpdateStatuses}
          onDelete={handleDelete}
          onSwitchToDetailed={() => setIsSimpleMode(false)}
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
          onDelete={handleDelete}
          availableParentTasks={(() => {
            const tasks = getAllTasks();
            console.log("📋 Available parent tasks:", tasks);
            return tasks;
          })()} // 传入所有任务作为可选父任务，因为任何任务都可以成为父任务
          isSimpleMode={isSimpleMode}
          onModeChange={setIsSimpleMode}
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

JobTasks.displayName = "JobTasks";
