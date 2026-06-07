import { memo, useCallback, useEffect, useState } from "react";
import { Alert, Form, Modal } from "@/components/ui/antCompat";
import { useMoldModificationsStore } from "../../stores/slice/useMoldModificationsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useUsersStore } from "../../stores/slice/useUsersStore";
import { usePositionsStore } from "../../stores/slice/usePositionsStore";
import { useMoldDevelopmentsStore } from "../../stores/slice/useMoldDevelopmentsStore";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import { moldModificationService } from "../../api/slice/mold-modification";
import { moldDevelopmentService } from "../../api/slice/mold-development";
import type { MoldModification } from "../../api";
import type { Mold } from "../../api/slice/mold/types";
import type { MoldDevelopment } from "../../api/slice/mold-development/types";
import type { ManagementWorkspaceMode } from "../../components/slice/ManagementWorkspaceModal";
import {
  MoldModificationTable,
  MoldModificationWorkspaceModal,
} from "./components";

type WorkspaceEntry =
  | { kind: "modification"; data: MoldModification }
  | { kind: "mold"; data: Mold }
  | { kind: "development"; data: MoldDevelopment };

export const MoldModifications = memo(() => {
  const [modalForm] = Form.useForm();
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
    statusOptions,
    reasonTypeOptions,
    fetchStatusOptions,
    fetchReasonTypeOptions,
    fetchRoleTypeOptions,
  } = useMoldModificationsStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { users, fetchUsers } = useUsersStore();
  const { positions, fetchPositions } = usePositionsStore();
  const { moldDevelopments, fetchMoldDevelopments } =
    useMoldDevelopmentsStore();
  const { projects, fetchProjects } = useProjectsStore();
  const permissions = useAuthStore(
    (state) => state.userInfo?.permissions || [],
  );

  const canCreate = permissions.includes("mold:modification:create");
  const canEdit = permissions.includes("mold:modification:update");
  const canDelete = permissions.includes("mold:modification:delete");

  const [modalMode, setModalMode] = useState<ManagementWorkspaceMode | null>(
    null,
  );
  const [workspaceStack, setWorkspaceStack] = useState<WorkspaceEntry[]>([]);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");

  const activeEntry = workspaceStack[workspaceStack.length - 1] || null;
  const activeModification =
    activeEntry?.kind === "modification" ? activeEntry.data : null;
  const relatedMold = activeEntry?.kind === "mold" ? activeEntry.data : null;
  const relatedDevelopment =
    activeEntry?.kind === "development" ? activeEntry.data : null;

  useEffect(() => {
    fetchStatusOptions();
    fetchReasonTypeOptions();
    fetchRoleTypeOptions();
    fetchMolds({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
    fetchPositions({ skip: 0, limit: 999 });
    fetchMoldDevelopments({ page: 1, size: 999 });
    fetchProjects({ page: 1, size: 999 });
  }, [
    fetchStatusOptions,
    fetchReasonTypeOptions,
    fetchRoleTypeOptions,
    fetchMolds,
    fetchUsers,
    fetchPositions,
    fetchMoldDevelopments,
    fetchProjects,
  ]);

  useEffect(() => {
    fetchMoldModifications({
      page: 1,
      size: queryParams.size || 10,
    });
  }, [fetchMoldModifications, queryParams.size]);

  const closeWorkspace = useCallback(() => {
    setModalMode(null);
    setWorkspaceStack([]);
    modalForm.resetFields();
  }, [modalForm]);

  const openCreate = useCallback(() => {
    setWorkspaceStack([]);
    setModalMode("create");
  }, []);

  const openView = useCallback(async (record: MoldModification) => {
    const fullRecord = await moldModificationService.getMoldModification(
      record.id,
    );
    setWorkspaceStack([{ kind: "modification", data: fullRecord }]);
    setSelectedRowId(fullRecord.id);
    setModalMode("view");
  }, []);

  const openEdit = useCallback(async (record: MoldModification) => {
    const fullRecord = await moldModificationService.getMoldModification(
      record.id,
    );
    setWorkspaceStack([{ kind: "modification", data: fullRecord }]);
    setSelectedRowId(fullRecord.id);
    setModalMode("edit");
  }, []);

  const handleRequestEdit = useCallback(() => {
    if (!activeModification || relatedMold || relatedDevelopment) return;
    setModalMode("edit");
  }, [activeModification, relatedDevelopment, relatedMold]);

  const handleCancelEdit = useCallback(() => {
    if (!activeModification) {
      closeWorkspace();
      return;
    }
    setModalMode("view");
  }, [activeModification, closeWorkspace]);

  const handleOpenRelatedMold = useCallback((mold: Mold) => {
    setWorkspaceStack((prev) => [...prev, { kind: "mold", data: mold }]);
    setModalMode("view");
  }, []);

  const handleOpenRelatedDevelopment = useCallback(
    async (development: MoldDevelopment) => {
      const fullRecord = await moldDevelopmentService.getMoldDevelopment(
        development.id,
      );
      setWorkspaceStack((prev) => [
        ...prev,
        { kind: "development", data: fullRecord },
      ]);
      setModalMode("view");
    },
    [],
  );

  const handleBack = useCallback(() => {
    setWorkspaceStack((prev) => prev.slice(0, -1));
    setModalMode("view");
  }, []);

  const handleSubmit = useCallback(
    async (values: any) => {
      if (activeModification) {
        await updateMoldModification({ ...values, id: activeModification.id });
        const refreshed = await moldModificationService.getMoldModification(
          activeModification.id,
        );
        setWorkspaceStack([{ kind: "modification", data: refreshed }]);
        setModalMode("view");
      } else {
        await createMoldModification(values);
        closeWorkspace();
      }
    },
    [
      activeModification,
      closeWorkspace,
      createMoldModification,
      updateMoldModification,
    ],
  );

  const handleDelete = useCallback(
    (id: string) => {
      Modal.confirm({
        title: "确定要删除这张修模单吗？",
        content: "此操作无法撤销。",
        onOk: async () => {
          await deleteMoldModification(id);
          if (activeModification?.id === id) {
            closeWorkspace();
          }
        },
      });
    },
    [activeModification?.id, closeWorkspace, deleteMoldModification],
  );

  const handleWorkspaceDelete = useCallback(() => {
    if (!activeModification) return;
    handleDelete(activeModification.id);
  }, [activeModification, handleDelete]);

  const handleTableChange = useCallback(
    (pagination: { current?: number; pageSize?: number }) => {
      fetchMoldModifications({
        page: pagination.current || 1,
        size: pagination.pageSize || queryParams.size || 10,
        keyword: appliedKeyword || undefined,
      });
    },
    [appliedKeyword, fetchMoldModifications, queryParams.size],
  );

  const handleSearch = useCallback(
    (value?: string) => {
      const keyword = typeof value === "string" ? value : searchText;
      const trimmed = keyword.trim();
      setSearchText(keyword);
      setAppliedKeyword(trimmed);
      fetchMoldModifications({
        page: 1,
        size: queryParams.size || 10,
        keyword: trimmed || undefined,
      });
    },
    [fetchMoldModifications, queryParams.size, searchText],
  );

  const handleResetFilters = useCallback(() => {
    setSearchText("");
    setAppliedKeyword("");
    fetchMoldModifications({
      page: 1,
      size: queryParams.size || 10,
    });
  }, [fetchMoldModifications, queryParams.size]);

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <div className="theme-page theme-page--management">
        <MoldModificationTable
          moldModifications={moldModifications}
          count={count}
          isLoading={isLoading}
          queryParams={queryParams}
          molds={molds}
          developments={moldDevelopments}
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
            fetchMoldModifications({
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

      <MoldModificationWorkspaceModal
        open={Boolean(modalMode)}
        mode={modalMode}
        modification={activeModification}
        relatedMold={relatedMold}
        relatedDevelopment={relatedDevelopment}
        form={modalForm}
        molds={molds}
        developments={moldDevelopments}
        users={users}
        positions={positions}
        projects={projects}
        statusOptions={statusOptions}
        reasonTypeOptions={reasonTypeOptions}
        canEdit={canEdit}
        canDelete={canDelete}
        onClose={closeWorkspace}
        onRequestEdit={handleRequestEdit}
        onCancelEdit={handleCancelEdit}
        onDelete={handleWorkspaceDelete}
        onSubmit={handleSubmit}
        onOpenMold={handleOpenRelatedMold}
        onOpenDevelopment={handleOpenRelatedDevelopment}
        onBack={workspaceStack.length > 1 ? handleBack : undefined}
      />
    </>
  );
});
