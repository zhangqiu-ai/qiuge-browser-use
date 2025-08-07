import { useEffect, useState, useCallback, memo } from "react";
import { Spin, Alert, Button, Form, message, Modal, Input } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { useMoldModificationsStore } from "../../stores/slice/useMoldModificationsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useUsersStore } from "../../stores/slice/useUsersStore";
import { MoldModification } from "../../api";
import {
  MoldModificationTable,
  MoldModificationForm,
  MoldModificationModals,
} from "./components";

const { confirm } = Modal;
const { Search } = Input;

export const MoldModifications = memo(() => {
  // Store hooks
  const {
    moldModifications,
    count,
    isLoading,
    error,
    fetchMoldModifications,
    createMoldModification,
    updateMoldModification,
    deleteMoldModification,
    queryParams,
  } = useMoldModificationsStore();

  const { molds, fetchMolds } = useMoldsStore();
  const { users, fetchUsers } = useUsersStore();

  // State
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MoldModification | null>(
    null,
  );
  const [searchText, setSearchText] = useState("");
  const [isModificationModalVisible, setIsModificationModalVisible] =
    useState(false);
  const [selectedModification, setSelectedModification] =
    useState<MoldModification | null>(null);

  // Form
  const [form] = Form.useForm();

  // Effects
  useEffect(() => {
    fetchMoldModifications(queryParams);
    fetchMolds({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
  }, [fetchMoldModifications, queryParams, fetchMolds, fetchUsers]);

  // Handlers
  const handleTableChange = useCallback(
    (pagination: any) => {
      fetchMoldModifications({
        ...queryParams,
        page: pagination.current,
        size: pagination.pageSize,
      });
    },
    [fetchMoldModifications, queryParams],
  );

  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    // 可以在这里添加实际的搜索逻辑
    // fetchMoldModifications({ ...queryParams, search: value });
  }, []);

  const handleShowModificationInfo = useCallback((record: MoldModification) => {
    setSelectedModification(record);
    setIsModificationModalVisible(true);
  }, []);

  const handleCloseModificationModal = useCallback(() => {
    setIsModificationModalVisible(false);
    setSelectedModification(null);
  }, []);

  const handleEdit = useCallback((record: MoldModification) => {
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
        // 确保所有必填字段都存在
        if (
          !values.mold_id ||
          !values.reason_type ||
          !values.reason_description
        ) {
          message.error("请填写所有必填字段");
          return;
        }

        const transformedValues = {
          // 必填字段
          mold_id: values.mold_id,
          modification_number:
            values.modification_number ||
            `MOD-${Date.now().toString().slice(-6)}`, // 使用后6位作为编号
          reason_type: values.reason_type,
          reason_description: values.reason_description,
          modification_details: values.modification_details || [], // 必填，但可以是空数组
          // 可选字段
          planned_start_date: values.planned_start_date?.toISOString() || null,
          planned_end_date: values.planned_end_date?.toISOString() || null,
          actual_start_date: values.actual_start_date?.toISOString() || null,
          actual_end_date: values.actual_end_date?.toISOString() || null,
          status: values.status || "pending",
          priority: values.priority || 0,
          estimated_cost: values.modification_cost || null,
          assigned_to_id: values.assigned_to_id || null,
          notes: values.notes || null,
        };

        if (editingRecord) {
          // 更新时只发送已更改的字段
          const updateData = {} as any;
          for (const [key, value] of Object.entries(transformedValues)) {
            if (value !== undefined && value !== null) {
              updateData[key] = value;
            }
          }
          await updateMoldModification({
            ...updateData,
            id: editingRecord.id,
          });
          message.success("改模记录更新成功");
        } else {
          await createMoldModification(transformedValues);
          message.success("改模记录创建成功");
        }

        handleFormClose();
        // 刷新列表
        await fetchMoldModifications(queryParams);
      } catch (e) {
        // Error is already handled by the store
      }
    },
    [
      editingRecord,
      createMoldModification,
      updateMoldModification,
      handleFormClose,
      fetchMoldModifications,
      queryParams,
    ],
  );

  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: "确认删除",
        content: "您确定要删除这条改模记录吗？此操作无法撤销。",
        onOk: async () => {
          try {
            await deleteMoldModification(id);
            message.success("改模记录删除成功");
            // 如果当前在编辑这条记录，关闭表单
            if (editingRecord && editingRecord.id === id) {
              handleFormClose();
            }
            // 刷新列表
            await fetchMoldModifications(queryParams);
          } catch (e) {
            // Error is already handled by the store
          }
        },
      });
    },
    [
      deleteMoldModification,
      editingRecord,
      handleFormClose,
      fetchMoldModifications,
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
        <h2 style={{ margin: 0 }}>模具改模管理</h2>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Search
            placeholder="搜索改模记录..."
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
            allowClear
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建改模记录
          </Button>
        </div>
      </div>

      <Spin spinning={isLoading}>
        <MoldModificationTable
          moldModifications={moldModifications}
          count={count}
          isLoading={isLoading}
          queryParams={queryParams}
          onTableChange={handleTableChange}
          onShowModificationInfo={handleShowModificationInfo}
          onEdit={handleEdit}
          onDelete={handleDelete}
          molds={molds}
          users={users}
        />
      </Spin>

      <MoldModificationForm
        visible={isFormVisible}
        editingRecord={editingRecord}
        form={form}
        onClose={handleFormClose}
        onFinish={handleFormSubmit}
        molds={molds}
        users={users}
        onDelete={handleDelete}
      />

      <MoldModificationModals
        isModificationModalVisible={isModificationModalVisible}
        selectedModification={selectedModification}
        onCloseModificationModal={handleCloseModificationModal}
        molds={molds}
        users={users}
      />
    </div>
  );
});
