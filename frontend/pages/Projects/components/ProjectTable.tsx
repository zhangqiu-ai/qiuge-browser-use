import { memo, useCallback, useMemo, useState } from "react";
import { Button, Space, Table, Tag, Input } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Project } from "../../../api/slice/project/types";
import type { Customer } from "../../../api/slice/customer/types";
import type { Product } from "../../../api/slice/product/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { User } from "../../../api/slice/user/types";
import { HighlightText } from "../../../components/HighlightText";
import { ColumnFilterDropdown } from "../../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import {
  projectStatusColors,
  projectStatusLabels,
  projectTypeLabels,
} from "../../../common/constants/project";

interface ProjectTableProps {
  projects: Project[];
  customers: Customer[];
  products: Product[];
  molds: Mold[];
  users: User[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  searchText: string;
  selectedRowId?: string | null;
  canManage?: boolean;
  onSearchChange: (value: string) => void;
  onSearch: (value?: string) => void;
  onReset: () => void;
  onRefresh: () => void;
  onAdd: () => void;
  onEdit: (project: Project) => void;
  onDelete: (id: string) => void;
  onSelect: (project: Project) => void;
  onOpenView: (project: Project) => void;
  onTableChange: (pagination: { current?: number; pageSize?: number }) => void;
}

interface ProjectRow extends Project {
  customer_display: string;
  manager_display: string;
  type_display: string;
  status_display: string;
  product_display: string;
  mold_display: string;
}

export const ProjectTable = memo(
  ({
    projects,
    customers,
    products,
    molds,
    users,
    count,
    isLoading,
    queryParams,
    searchText,
    selectedRowId,
    canManage = true,
    onSearchChange,
    onSearch,
    onReset,
    onRefresh,
    onAdd,
    onEdit,
    onDelete,
    onSelect,
    onOpenView,
    onTableChange,
  }: ProjectTableProps) => {
    const [tableFilters, setTableFilters] = useState<Record<string, any[]>>({});
    const [tableSort, setTableSort] = useState<{
      column: string | null;
      direction: "asc" | "desc" | null;
    }>({ column: null, direction: null });

    const projectRows = useMemo<ProjectRow[]>(
      () =>
        projects.map((project) => {
          const customer =
            customers.find((item) => item.id === project.customer_id) || null;
          const manager =
            users.find((item) => item.id === project.manager_id) || null;
          const relatedProducts = products.filter((item) =>
            (project.product_ids || []).includes(item.id),
          );
          const relatedMolds = molds.filter((item) =>
            (project.mold_ids || []).includes(item.id),
          );

          return {
            ...project,
            customer_display: customer?.name || "未关联",
            manager_display:
              manager?.nickname ||
              manager?.username ||
              manager?.full_name ||
              "未设置",
            type_display:
              projectTypeLabels[project.project_type] || project.project_type,
            status_display:
              projectStatusLabels[project.status] || project.status,
            product_display: relatedProducts
              .map((item) => `${item.product_number} ${item.product_name}`)
              .join(", "),
            mold_display: relatedMolds
              .map((item) => `${item.mold_number} ${item.mold_name}`)
              .join(", "),
          };
        }),
      [customers, molds, products, projects, users],
    );

    const handleFilterChange = useCallback((column: string, values: any[]) => {
      setTableFilters((prev) => ({ ...prev, [column]: values }));
    }, []);

    const handleClearFilter = useCallback((column: string) => {
      setTableFilters((prev) => {
        const next = { ...prev };
        delete next[column];
        return next;
      });
    }, []);

    const handleSortChange = useCallback(
      (column: string, direction: "asc" | "desc" | null) => {
        setTableSort({ column, direction });
      },
      [],
    );

    const handleReset = useCallback(() => {
      setTableFilters({});
      setTableSort({ column: null, direction: null });
      onReset();
    }, [onReset]);

    const filteredRows = useMemo(() => {
      const activeFilters = Object.entries(tableFilters).filter(
        ([, values]) => values && values.length > 0,
      );
      if (activeFilters.length === 0) return projectRows;

      return projectRows.filter((record) =>
        activeFilters.every(([column, values]) => {
          const rawValue = record[column as keyof ProjectRow];
          if (rawValue === null || rawValue === undefined || rawValue === "") {
            return values.some((value) => value === null);
          }
          return values.some((value) => value === rawValue);
        }),
      );
    }, [projectRows, tableFilters]);

    const sortedRows = useMemo(() => {
      if (!tableSort.column || !tableSort.direction) return filteredRows;
      const sorted = [...filteredRows];
      sorted.sort((left, right) => {
        const leftValue = left[tableSort.column as keyof ProjectRow];
        const rightValue = right[tableSort.column as keyof ProjectRow];
        if (leftValue == null && rightValue == null) return 0;
        if (leftValue == null) return tableSort.direction === "asc" ? 1 : -1;
        if (rightValue == null) return tableSort.direction === "asc" ? -1 : 1;
        const result = String(leftValue).localeCompare(
          String(rightValue),
          "zh-CN",
          {
            numeric: true,
            sensitivity: "base",
          },
        );
        return tableSort.direction === "asc" ? result : -result;
      });
      return sorted;
    }, [filteredRows, tableSort]);

    const columns = useMemo<ColumnsType<ProjectRow>>(
      () => [
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "项目编号",
                dataIndex: "project_number",
                key: "project_number",
                sortable: true,
              }}
              data={projectRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.project_number || []}
              currentSort={tableSort}
            >
              <span>项目编号</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "project_number",
          key: "project_number",
          width: 150,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "项目名称",
                dataIndex: "name",
                key: "name",
                sortable: true,
              }}
              data={projectRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.name || []}
              currentSort={tableSort}
            >
              <span>项目名称</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "name",
          key: "name",
          width: 180,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "客户",
                dataIndex: "customer_display",
                key: "customer_display",
                sortable: true,
              }}
              data={projectRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.customer_display || []}
              currentSort={tableSort}
            >
              <span>客户</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "customer_display",
          key: "customer_display",
          width: 180,
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "项目类型",
                dataIndex: "project_type",
                key: "project_type",
              }}
              data={projectRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.project_type || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                projectTypeLabels[String(value)] || String(value)
              }
            >
              <span>项目类型</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "project_type",
          key: "project_type",
          width: 120,
          render: (value) => projectTypeLabels[value] || value,
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{ title: "状态", dataIndex: "status", key: "status" }}
              data={projectRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.status || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                projectStatusLabels[String(value)] || String(value)
              }
            >
              <span>状态</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "status",
          key: "status",
          width: 112,
          render: (value) => (
            <Tag color={projectStatusColors[value] || "default"}>
              {projectStatusLabels[value] || value}
            </Tag>
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "负责人",
                dataIndex: "manager_display",
                key: "manager_display",
                sortable: true,
              }}
              data={projectRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.manager_display || []}
              currentSort={tableSort}
            >
              <span>负责人</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "manager_display",
          key: "manager_display",
          width: 140,
        },
        {
          title: "关联产品",
          dataIndex: "product_display",
          key: "product_display",
          width: 220,
          render: (_, record) => `${(record.product_ids || []).length} 个产品`,
        },
        {
          title: "关联模具",
          dataIndex: "mold_display",
          key: "mold_display",
          width: 220,
          render: (_, record) => `${(record.mold_ids || []).length} 个模具`,
        },
        {
          title: "计划结束",
          dataIndex: "planned_end_date",
          key: "planned_end_date",
          width: 146,
          render: (value) =>
            value ? new Date(value).toLocaleDateString("zh-CN") : "未设置",
        },
        {
          title: "操作",
          key: "actions",
          width: 160,
          fixed: "right",
          render: (_, record) => (
            <Space size={8}>
              {canManage ? (
                <Button type="link" size="small" onClick={() => onEdit(record)}>
                  编辑
                </Button>
              ) : null}
              {canManage ? (
                <Button
                  type="link"
                  danger
                  size="small"
                  onClick={() => onDelete(record.id)}
                >
                  删除
                </Button>
              ) : null}
            </Space>
          ),
        },
      ],
      [
        canManage,
        handleClearFilter,
        handleFilterChange,
        handleSortChange,
        onDelete,
        onEdit,
        projectRows,
        searchText,
        tableFilters,
        tableSort,
      ],
    );

    return (
      <div
        style={{
          background: "var(--surface-1)",
          border: "1px solid var(--border-default)",
          borderRadius: 24,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "10px 12px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            borderBottom: "1px solid var(--border-default)",
          }}
        >
          <Input.Search
            allowClear
            placeholder="搜索项目编号或名称"
            value={searchText}
            onChange={(event) => onSearchChange(event.target.value || "")}
            onSearch={(value) => onSearch(value || "")}
            style={{ width: 320, maxWidth: "100%" }}
          />
          <Button onClick={handleReset}>重置</Button>
          <Button onClick={onRefresh}>刷新</Button>
          {canManage ? (
            <Button
              type="primary"
              onClick={onAdd}
              style={{ marginLeft: "auto" }}
            >
              新建项目
            </Button>
          ) : null}
        </div>
        <Table
          rowKey="id"
          size="small"
          loading={isLoading}
          columns={columns}
          dataSource={sortedRows}
          scroll={{ x: 1600 }}
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.size,
            total: count,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          onChange={(pagination) =>
            onTableChange({
              current: pagination.current,
              pageSize: pagination.pageSize,
            })
          }
          rowClassName={(record) =>
            record.id === selectedRowId ? "workspace-row-selected" : ""
          }
          onRow={(record) => ({
            onClick: () => onSelect(record),
            onDoubleClick: () => onOpenView(record),
            style: { cursor: "pointer" },
          })}
        />
      </div>
    );
  },
);

ProjectTable.displayName = "ProjectTable";
