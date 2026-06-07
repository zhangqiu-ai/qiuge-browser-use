import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Form, Modal } from "@/components/ui/antCompat";
import { useMoldDevelopmentsStore } from "../../stores/slice/useMoldDevelopmentsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useUsersStore } from "../../stores/slice/useUsersStore";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import { moldDevelopmentService } from "../../api/slice/mold-development";
import type { MoldDevelopment } from "../../api/slice/mold-development/types";
import type { Mold } from "../../api/slice/mold/types";
import type { ManagementWorkspaceMode } from "../../components/slice/ManagementWorkspaceModal";
import {
  MoldDevelopmentTable,
  MoldDevelopmentWorkspaceModal,
} from "./components";

type WorkspaceEntry =
  | { kind: "development"; data: MoldDevelopment }
  | { kind: "mold"; data: Mold };

export const MoldDevelopments = memo(() => {
  const [modalForm] = Form.useForm();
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
  const { projects, fetchProjects } = useProjectsStore();
  const permissions = useAuthStore(
    (state) => state.userInfo?.permissions || [],
  );

  const canCreate = permissions.includes("mold:development:create");
  const canEdit = permissions.includes("mold:development:update");
  const canDelete = permissions.includes("mold:development:delete");

  const [modalMode, setModalMode] = useState<ManagementWorkspaceMode | null>(
    null,
  );
  const [workspaceStack, setWorkspaceStack] = useState<WorkspaceEntry[]>([]);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");

  const activeEntry = workspaceStack[workspaceStack.length - 1] || null;
  const activeDevelopment =
    activeEntry?.kind === "development" ? activeEntry.data : null;
  const relatedMold = activeEntry?.kind === "mold" ? activeEntry.data : null;

  useEffect(() => {
    fetchDevelopmentStages();
    fetchDevelopmentStatuses();
    fetchMolds({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
    fetchProjects({ page: 1, size: 999 });
  }, [
    fetchDevelopmentStages,
    fetchDevelopmentStatuses,
    fetchMolds,
    fetchUsers,
    fetchProjects,
  ]);

  useEffect(() => {
    fetchMoldDevelopments({
      page: 1,
      size: queryParams.size || 10,
    });
  }, [fetchMoldDevelopments, queryParams.size]);

  const closeWorkspace = useCallback(() => {
    setModalMode(null);
    setWorkspaceStack([]);
    modalForm.resetFields();
  }, [modalForm]);

  const openCreate = useCallback(() => {
    setWorkspaceStack([]);
    setModalMode("create");
  }, []);

  const openView = useCallback(async (record: MoldDevelopment) => {
    const fullRecord = await moldDevelopmentService.getMoldDevelopment(
      record.id,
    );
    setWorkspaceStack([{ kind: "development", data: fullRecord }]);
    setSelectedRowId(fullRecord.id);
    setModalMode("view");
  }, []);

  const openEdit = useCallback(async (record: MoldDevelopment) => {
    const fullRecord = await moldDevelopmentService.getMoldDevelopment(
      record.id,
    );
    setWorkspaceStack([{ kind: "development", data: fullRecord }]);
    setSelectedRowId(fullRecord.id);
    setModalMode("edit");
  }, []);

  const handleRequestEdit = useCallback(() => {
    if (!activeDevelopment || relatedMold) return;
    setModalMode("edit");
  }, [activeDevelopment, relatedMold]);

  const handleCancelEdit = useCallback(() => {
    if (!activeDevelopment) {
      closeWorkspace();
      return;
    }
    setModalMode("view");
  }, [activeDevelopment, closeWorkspace]);

  const handleOpenRelatedMold = useCallback((mold: Mold) => {
    setWorkspaceStack((prev) => [...prev, { kind: "mold", data: mold }]);
    setModalMode("view");
  }, []);

  const handleBack = useCallback(() => {
    setWorkspaceStack((prev) => prev.slice(0, -1));
    setModalMode("view");
  }, []);

  const handleSubmit = useCallback(
    async (values: any) => {
      if (activeDevelopment) {
        await updateMoldDevelopment({ ...values, id: activeDevelopment.id });
        const refreshed = await moldDevelopmentService.getMoldDevelopment(
          activeDevelopment.id,
        );
        setWorkspaceStack([{ kind: "development", data: refreshed }]);
        setModalMode("view");
      } else {
        await createMoldDevelopment(values);
        closeWorkspace();
      }
    },
    [
      activeDevelopment,
      closeWorkspace,
      createMoldDevelopment,
      updateMoldDevelopment,
    ],
  );

  const handleDelete = useCallback(
    (id: string) => {
      Modal.confirm({
        title: "确定要删除这条模具开发记录吗？",
        content: "此操作无法撤销。",
        onOk: async () => {
          await deleteMoldDevelopment(id);
          if (activeDevelopment?.id === id) {
            closeWorkspace();
          }
        },
      });
    },
    [activeDevelopment?.id, closeWorkspace, deleteMoldDevelopment],
  );

  const handleWorkspaceDelete = useCallback(() => {
    if (!activeDevelopment) return;
    handleDelete(activeDevelopment.id);
  }, [activeDevelopment, handleDelete]);

  const handleTableChange = useCallback(
    (pagination: { current?: number; pageSize?: number }) => {
      fetchMoldDevelopments({
        page: pagination.current || 1,
        size: pagination.pageSize || queryParams.size || 10,
        keyword: appliedKeyword || undefined,
      });
    },
    [appliedKeyword, fetchMoldDevelopments, queryParams.size],
  );

  const handleSearch = useCallback(
    (value?: string) => {
      const keyword = typeof value === "string" ? value : searchText;
      const trimmed = keyword.trim();
      setSearchText(keyword);
      setAppliedKeyword(trimmed);
      fetchMoldDevelopments({
        page: 1,
        size: queryParams.size || 10,
        keyword: trimmed || undefined,
      });
    },
    [fetchMoldDevelopments, queryParams.size, searchText],
  );

  const handleResetFilters = useCallback(() => {
    setSearchText("");
    setAppliedKeyword("");
    fetchMoldDevelopments({
      page: 1,
      size: queryParams.size || 10,
    });
  }, [fetchMoldDevelopments, queryParams.size]);

  const workspaceTitleData = useMemo(
    () => ({
      molds,
      projects,
      users,
    }),
    [molds, projects, users],
  );

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <div className="theme-page theme-page--management">
        <MoldDevelopmentTable
          moldDevelopments={moldDevelopments}
          count={count}
          isLoading={isLoading}
          queryParams={queryParams}
          molds={molds}
          projects={projects}
          users={users}
          searchText={searchText}
          selectedRowId={selectedRowId}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onSearchChange={setSearchText}
          onSearch={handleSearch}
          onReset={handleResetFilters}
          onRefresh={() =>
            fetchMoldDevelopments({
              page: queryParams.page || 1,
              size: queryParams.size || 10,
              keyword: appliedKeyword || undefined,
            })
          }
          onAdd={openCreate}
          onEdit={openEdit}
          onDelete={handleDelete}
          onSelect={(record) => setSelectedRowId(record.id)}
          onOpenView={openView}
          onTableChange={handleTableChange}
        />
      </div>

      <MoldDevelopmentWorkspaceModal
        open={Boolean(modalMode)}
        mode={modalMode}
        development={activeDevelopment}
        relatedMold={relatedMold}
        form={modalForm}
        molds={workspaceTitleData.molds}
        projects={workspaceTitleData.projects}
        users={workspaceTitleData.users}
        developmentStages={developmentStages}
        developmentStatuses={developmentStatuses}
        canEdit={canEdit}
        canDelete={canDelete}
        onClose={closeWorkspace}
        onRequestEdit={handleRequestEdit}
        onCancelEdit={handleCancelEdit}
        onDelete={handleWorkspaceDelete}
        onSubmit={handleSubmit}
        onOpenMold={handleOpenRelatedMold}
        onBack={workspaceStack.length > 1 ? handleBack : undefined}
      />
    </>
  );
});
