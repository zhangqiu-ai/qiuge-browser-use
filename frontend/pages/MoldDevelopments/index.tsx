import { useEffect, useState, memo, useCallback } from "react";
import { Alert, message } from "antd";
import { useMoldDevelopmentsStore } from "../../stores/slice/useMoldDevelopmentsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useUsersStore } from "../../stores/slice/useUsersStore";
import { MoldDevelopment } from "../../api/slice/mold-development/types";
import {
  MoldDevelopmentTable,
  MoldDevelopmentForm,
  MoldDevelopmentModals,
} from "./components";

export const MoldDevelopments = memo(() => {
  const {
    moldDevelopments,
    count,
    isLoading,
    error,
    fetchMoldDevelopments,
    createMoldDevelopment,
    updateMoldDevelopment,
    deleteMoldDevelopment,
    queryParams,
    developmentStages,
    developmentStatuses,
    fetchDevelopmentStages,
    fetchDevelopmentStatuses,
  } = useMoldDevelopmentsStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { users, fetchUsers } = useUsersStore();

  // 表单状态
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MoldDevelopment | null>(
    null,
  );

  // 搜索状态
  const [searchText, setSearchText] = useState("");

  // Modal状态
  const [isDevelopmentModalVisible, setIsDevelopmentModalVisible] =
    useState(false);
  const [selectedDevelopment, setSelectedDevelopment] =
    useState<MoldDevelopment | null>(null);

  useEffect(() => {
    fetchMoldDevelopments(queryParams);
    fetchDevelopmentStages();
    fetchDevelopmentStatuses();
    fetchMolds({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
  }, [
    fetchMoldDevelopments,
    queryParams,
    fetchDevelopmentStages,
    fetchDevelopmentStatuses,
    fetchMolds,
    fetchUsers,
  ]);

  // 表格相关处理
  const handleTableChange = (pagination: any) => {
    fetchMoldDevelopments({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  // 表单相关处理
  const handleShowForm = (record: MoldDevelopment | null = null) => {
    setEditingRecord(record);
    setIsFormVisible(true);
  };

  const handleFormClose = () => {
    setIsFormVisible(false);
    setEditingRecord(null);
  };

  const handleFormSubmit = async (transformedValues: any) => {
    try {
      if (editingRecord) {
        await updateMoldDevelopment({
          ...transformedValues,
          id: editingRecord.id,
        });
      } else {
        await createMoldDevelopment(transformedValues);
      }
    } catch (e) {
      console.error("提交失败:", e);
      throw e;
    }
  };

  // 搜索相关处理
  const handleSearch = useCallback(() => {
    // 这里可以根据需要添加搜索逻辑
    fetchMoldDevelopments({
      ...queryParams,
      // 可以添加模具ID或项目ID的搜索参数
    });
  }, [queryParams, fetchMoldDevelopments]);

  const handleSearchChange = (value: string) => {
    setSearchText(value);
  };

  const handleReset = () => {
    setSearchText("");
    fetchMoldDevelopments(queryParams);
  };

  // Modal相关处理
  const handleShowDevelopmentInfo = (development: MoldDevelopment) => {
    setSelectedDevelopment(development);
    setIsDevelopmentModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMoldDevelopment(id);
      message.success("开发记录删除成功");
    } catch (e) {
      message.error("删除失败，请重试");
    }
  };

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <MoldDevelopmentTable
        moldDevelopments={moldDevelopments}
        count={count}
        isLoading={isLoading}
        queryParams={queryParams}
        molds={molds}
        users={users}
        searchText={searchText}
        onSearchChange={handleSearchChange}
        onSearch={handleSearch}
        onReset={handleReset}
        onShowDevelopmentInfo={handleShowDevelopmentInfo}
        onEdit={handleShowForm}
        onDelete={handleDelete}
        onAdd={() => handleShowForm()}
        onTableChange={handleTableChange}
      />

      <MoldDevelopmentForm
        visible={isFormVisible}
        editingRecord={editingRecord}
        molds={molds}
        users={users}
        developmentStages={developmentStages}
        developmentStatuses={developmentStatuses}
        onClose={handleFormClose}
        onSubmit={handleFormSubmit}
        onDelete={handleDelete}
      />

      <MoldDevelopmentModals
        isDevelopmentModalVisible={isDevelopmentModalVisible}
        selectedDevelopment={selectedDevelopment}
        molds={molds}
        users={users}
        onDevelopmentModalClose={() => setIsDevelopmentModalVisible(false)}
      />
    </>
  );
});
