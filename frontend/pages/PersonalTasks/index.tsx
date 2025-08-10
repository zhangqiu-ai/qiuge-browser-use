import { useEffect, useState, useCallback, memo } from "react";
import { Spin, Alert, Button, Form, message, Modal, Input } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { usePersonalTasksStore } from "../../stores/slice/usePersonalTasksStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useUsersStore } from "../../stores/slice/useUsersStore";
import { PersonalTask } from "../../api/slice/personal-task/types";
import {
  PersonalTaskTable,
  PersonalTaskForm,
  PersonalTaskModals,
} from "./components";

const { confirm } = Modal;
const { Search } = Input;

export const PersonalTasks = memo(() => {
  // Store hooks
  const {
    personalTasks,
    count,
    isLoading,
    error,
    fetchPersonalTasks,
    createPersonalTask,
    updatePersonalTask,
    deletePersonalTask,
    queryParams,
    statuses,
    productUpdateStatuses,
    drawingUploadStatuses,
    fetchStatuses,
    fetchProductUpdateStatuses,
    fetchDrawingUploadStatuses,
  } = usePersonalTasksStore();

  const { molds, fetchMolds } = useMoldsStore();
  const { products, fetchProducts } = useProductsStore();
  const { users, fetchUsers } = useUsersStore();

  // State
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PersonalTask | null>(null);
  const [searchText, setSearchText] = useState("");
  const [isTaskModalVisible, setIsTaskModalVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<PersonalTask | null>(null);

  // Form
  const [form] = Form.useForm();

  // Effects
  useEffect(() => {
    fetchPersonalTasks(queryParams);
    fetchStatuses();
    fetchProductUpdateStatuses();
    fetchDrawingUploadStatuses();
    fetchMolds({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
  }, [
    fetchPersonalTasks,
    queryParams,
    fetchStatuses,
    fetchProductUpdateStatuses,
    fetchDrawingUploadStatuses,
    fetchMolds,
    fetchProducts,
    fetchUsers,
  ]);

  // Handlers
  const handleTableChange = useCallback(
    (pagination: any) => {
      fetchPersonalTasks({
        ...queryParams,
        page: pagination.current,
        size: pagination.pageSize,
      });
    },
    [fetchPersonalTasks, queryParams],
  );

  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    // 可以在这里添加实际的搜索逻辑
    // fetchPersonalTasks({ ...queryParams, search: value });
  }, []);

  const handleShowTaskInfo = useCallback((record: PersonalTask) => {
    setSelectedTask(record);
    setIsTaskModalVisible(true);
  }, []);

  const handleCloseTaskModal = useCallback(() => {
    setIsTaskModalVisible(false);
    setSelectedTask(null);
  }, []);

  const handleEdit = useCallback((record: PersonalTask) => {
    setEditingRecord(record);
    setIsFormVisible(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingRecord(null);
    setIsFormVisible(true);
  }, []);

  const handleFormClose = useCallback(() => {
    setIsFormVisible(false);
    setEditingRecord(null);
    form.resetFields();
  }, [form]);

  const handleFormSubmit = useCallback(
    async (values: any) => {
      try {
        // 确保必填字段存在
        if (
          !values.task_content ||
          !values.accepted_at ||
          !values.status ||
          !values.product_update_status
        ) {
          message.error("请填写所有必填字段");
          return;
        }

        console.log("📝 Form submission values:", values);
        console.log("🖼️ Images data:", values.images);

        const transformedValues = {
          // 必填字段
          task_content: values.task_content,
          accepted_at: values.accepted_at?.toISOString(),
          status: values.status,
          product_update_status: values.product_update_status,
          // 可选字段
          mold_id: values.mold_id || null,
          product_id: values.product_id || null,
          assigned_to_id: values.assigned_to_id || null,
          handover_user_id: values.handover_user_id || null,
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
          // 更新时只发送已更改的字段
          const updateData = {} as any;
          for (const [key, value] of Object.entries(transformedValues)) {
            if (value !== undefined && value !== null) {
              updateData[key] = value;
            }
          }
          // 特殊处理images字段，即使是空数组也要发送
          if (transformedValues.images !== undefined) {
            updateData.images = transformedValues.images;
          }
          await updatePersonalTask({
            ...updateData,
            id: editingRecord.id,
          });
          message.success("个人任务更新成功");
        } else {
          await createPersonalTask(transformedValues);
          message.success("个人任务创建成功");
        }

        handleFormClose();
        // 刷新列表
        await fetchPersonalTasks(queryParams);
      } catch (e) {
        // Error is already handled by the store
      }
    },
    [
      editingRecord,
      createPersonalTask,
      updatePersonalTask,
      handleFormClose,
      fetchPersonalTasks,
      queryParams,
    ],
  );

  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: "确认删除",
        content: "您确定要删除这条个人任务吗？此操作无法撤销。",
        onOk: async () => {
          try {
            await deletePersonalTask(id);
            message.success("个人任务删除成功");
            // 如果当前在编辑这条记录，关闭表单
            if (editingRecord && editingRecord.id === id) {
              handleFormClose();
            }
            // 刷新列表
            await fetchPersonalTasks(queryParams);
          } catch (e) {
            // Error is already handled by the store
          }
        },
      });
    },
    [
      deletePersonalTask,
      editingRecord,
      handleFormClose,
      fetchPersonalTasks,
      queryParams,
    ],
  );

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h2 style={{ margin: 0 }}>个人任务管理</h2>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Search
            placeholder="搜索个人任务..."
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
            allowClear
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建个人任务
          </Button>
        </div>
      </div>

      <Spin spinning={isLoading}>
        <PersonalTaskTable
          personalTasks={personalTasks}
          count={count}
          isLoading={isLoading}
          queryParams={queryParams}
          onTableChange={handleTableChange}
          onShowTaskInfo={handleShowTaskInfo}
          onEdit={handleEdit}
          onDelete={handleDelete}
          molds={molds}
          products={products}
          users={users}
        />
      </Spin>

      <PersonalTaskForm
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
        onDelete={handleDelete}
      />

      <PersonalTaskModals
        isTaskModalVisible={isTaskModalVisible}
        selectedTask={selectedTask}
        onCloseTaskModal={handleCloseTaskModal}
        molds={molds}
        products={products}
        users={users}
      />
    </div>
  );
});

PersonalTasks.displayName = "PersonalTasks";
