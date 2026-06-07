import { useEffect, useState, memo, useCallback } from "react";
import { Alert, Form, Modal } from "../../components/ui/antCompat";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useUsersStore } from "../../stores/slice/useUsersStore";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import { projectService } from "../../api/slice/project";
import type { Project } from "../../api/slice/project/types";
import type { Product } from "../../api/slice/product/types";
import type { Mold } from "../../api/slice/mold/types";
import type { ManagementWorkspaceMode } from "../../components/slice/ManagementWorkspaceModal";
import { ProjectTable, ProjectWorkspaceModal } from "./components";

type WorkspaceEntry =
  | { kind: "project"; data: Project }
  | { kind: "product"; data: Product }
  | { kind: "mold"; data: Mold };

export const Projects = memo(() => {
  const [modalForm] = Form.useForm();
  const {
    projects,
    count,
    isLoading,
    error,
    fetchProjects,
    createProject,
    updateProject,
    deleteProject,
    queryParams,
    projectStatuses,
    projectTypes,
    fetchProjectStatuses,
    fetchProjectTypes,
  } = useProjectsStore();
  const { customers, fetchCustomers } = useCustomerStore();
  const { products, fetchProducts } = useProductsStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { users, fetchUsers } = useUsersStore();
  const permissions = useAuthStore(
    (state) => state.userInfo?.permissions || [],
  );

  const canManage = permissions.includes("data:manage");

  const [modalMode, setModalMode] = useState<ManagementWorkspaceMode | null>(
    null,
  );
  const [workspaceStack, setWorkspaceStack] = useState<WorkspaceEntry[]>([]);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");

  const activeEntry = workspaceStack[workspaceStack.length - 1] || null;
  const activeProject =
    activeEntry?.kind === "project" ? activeEntry.data : null;
  const relatedProduct =
    activeEntry?.kind === "product" ? activeEntry.data : null;
  const relatedMold = activeEntry?.kind === "mold" ? activeEntry.data : null;

  useEffect(() => {
    fetchProjectStatuses();
    fetchProjectTypes();
    fetchCustomers({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchMolds({ page: 1, size: 999 });
    fetchUsers({ page: 1, size: 999 });
  }, [
    fetchCustomers,
    fetchMolds,
    fetchProducts,
    fetchProjectStatuses,
    fetchProjectTypes,
    fetchUsers,
  ]);

  useEffect(() => {
    fetchProjects({
      page: 1,
      size: queryParams.size || 10,
    });
  }, [fetchProjects, queryParams.size]);

  const closeWorkspace = useCallback(() => {
    setModalMode(null);
    setWorkspaceStack([]);
    modalForm.resetFields();
  }, [modalForm]);

  const openCreate = useCallback(() => {
    setWorkspaceStack([]);
    setModalMode("create");
  }, []);

  const openView = useCallback(async (project: Project) => {
    const fullRecord = await projectService.getProject(project.id);
    setWorkspaceStack([{ kind: "project", data: fullRecord }]);
    setSelectedRowId(fullRecord.id);
    setModalMode("view");
  }, []);

  const openEdit = useCallback(async (project: Project) => {
    const fullRecord = await projectService.getProject(project.id);
    setWorkspaceStack([{ kind: "project", data: fullRecord }]);
    setSelectedRowId(fullRecord.id);
    setModalMode("edit");
  }, []);

  const handleRequestEdit = useCallback(() => {
    if (!activeProject || relatedProduct || relatedMold) return;
    setModalMode("edit");
  }, [activeProject, relatedMold, relatedProduct]);

  const handleCancelEdit = useCallback(() => {
    if (!activeProject) {
      closeWorkspace();
      return;
    }
    setModalMode("view");
  }, [activeProject, closeWorkspace]);

  const handleOpenProduct = useCallback((product: Product) => {
    setWorkspaceStack((prev) => [...prev, { kind: "product", data: product }]);
    setModalMode("view");
  }, []);

  const handleOpenMold = useCallback((mold: Mold) => {
    setWorkspaceStack((prev) => [...prev, { kind: "mold", data: mold }]);
    setModalMode("view");
  }, []);

  const handleBack = useCallback(() => {
    setWorkspaceStack((prev) => prev.slice(0, -1));
    setModalMode("view");
  }, []);

  const handleSubmit = useCallback(
    async (values: any) => {
      if (activeProject) {
        await updateProject({ ...values, id: activeProject.id });
        const refreshed = await projectService.getProject(activeProject.id);
        setWorkspaceStack([{ kind: "project", data: refreshed }]);
        setModalMode("view");
      } else {
        await createProject(values);
        closeWorkspace();
      }
    },
    [activeProject, closeWorkspace, createProject, updateProject],
  );

  const handleDelete = useCallback(
    (id: string) => {
      Modal.confirm({
        title: "确定要删除此项目吗？",
        content: "此操作无法撤销。",
        onOk: async () => {
          await deleteProject(id);
          if (activeProject?.id === id) {
            closeWorkspace();
          }
        },
      });
    },
    [activeProject?.id, closeWorkspace, deleteProject],
  );

  const handleWorkspaceDelete = useCallback(() => {
    if (!activeProject) return;
    handleDelete(activeProject.id);
  }, [activeProject, handleDelete]);

  const handleSearch = useCallback(
    (value?: string) => {
      const keyword = typeof value === "string" ? value : searchText;
      const trimmed = keyword.trim();
      setSearchText(keyword);
      setAppliedKeyword(trimmed);
      fetchProjects({
        page: 1,
        size: queryParams.size || 10,
        project_number: trimmed || undefined,
        name: trimmed || undefined,
      });
    },
    [fetchProjects, queryParams.size, searchText],
  );

  const handleReset = useCallback(() => {
    setSearchText("");
    setAppliedKeyword("");
    fetchProjects({
      page: 1,
      size: queryParams.size || 10,
    });
  }, [fetchProjects, queryParams.size]);

  const handleTableChange = useCallback(
    (pagination: { current?: number; pageSize?: number }) => {
      fetchProjects({
        page: pagination.current || 1,
        size: pagination.pageSize || queryParams.size || 10,
        project_number: appliedKeyword || undefined,
        name: appliedKeyword || undefined,
      });
    },
    [appliedKeyword, fetchProjects, queryParams.size],
  );

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <>
      <div className="theme-page theme-page--management">
        <ProjectTable
          projects={projects}
          customers={customers}
          products={products}
          molds={molds}
          users={users}
          count={count}
          isLoading={isLoading}
          queryParams={queryParams}
          searchText={searchText}
          selectedRowId={selectedRowId}
          canManage={canManage}
          onSearchChange={setSearchText}
          onSearch={handleSearch}
          onReset={handleReset}
          onRefresh={() =>
            fetchProjects({
              page: queryParams.page || 1,
              size: queryParams.size || 10,
              project_number: appliedKeyword || undefined,
              name: appliedKeyword || undefined,
            })
          }
          onAdd={openCreate}
          onEdit={openEdit}
          onDelete={handleDelete}
          onSelect={(project) => setSelectedRowId(project.id)}
          onOpenView={openView}
          onTableChange={handleTableChange}
        />
      </div>

      <ProjectWorkspaceModal
        open={Boolean(modalMode)}
        mode={modalMode}
        project={activeProject}
        relatedProduct={relatedProduct}
        relatedMold={relatedMold}
        form={modalForm}
        customers={customers}
        users={users}
        products={products}
        molds={molds}
        projectStatuses={projectStatuses}
        projectTypes={projectTypes}
        canManage={canManage}
        onClose={closeWorkspace}
        onRequestEdit={handleRequestEdit}
        onCancelEdit={handleCancelEdit}
        onDelete={handleWorkspaceDelete}
        onSubmit={handleSubmit}
        onOpenProduct={handleOpenProduct}
        onOpenMold={handleOpenMold}
        onBack={workspaceStack.length > 1 ? handleBack : undefined}
      />
    </>
  );
});
