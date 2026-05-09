import { memo, useCallback, useMemo, useState } from "react";
import { Button, Input, Space, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import type {
  MoldDevelopment,
  MoldDevelopmentQuery,
} from "../../../api/slice/mold-development/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { Project } from "../../../api/slice/project/types";
import { HighlightText } from "../../../components/HighlightText";
import { ColumnFilterDropdown } from "../../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import {
  developmentStageColors,
  developmentStageLabels,
  developmentStatusColors,
  developmentStatusLabels,
} from "../../../common/constants/moldDevelopment";

interface MoldDevelopmentTableProps {
  moldDevelopments: MoldDevelopment[];
  count: number;
  isLoading: boolean;
  queryParams: MoldDevelopmentQuery;
  molds: Mold[];
  projects: Project[];
  users: any[];
  searchText: string;
  selectedRowId?: string | null;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onSearchChange: (value: string) => void;
  onSearch: (value?: string) => void;
  onReset: () => void;
  onRefresh: () => void;
  onAdd: () => void;
  onEdit: (development: MoldDevelopment) => void;
  onDelete: (id: string) => void;
  onSelect: (development: MoldDevelopment) => void;
  onOpenView: (development: MoldDevelopment) => void;
  onTableChange: (pagination: { current?: number; pageSize?: number }) => void;
}

interface MoldDevelopmentRow extends MoldDevelopment {
  mold_display: string;
  project_display: string;
  assigned_display: string;
}

export const MoldDevelopmentTable = memo(
  ({
    moldDevelopments,
    count,
    isLoading,
    queryParams,
    molds,
    projects,
    users,
    searchText,
    selectedRowId,
    canCreate = true,
    canEdit = true,
    canDelete = true,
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
  }: MoldDevelopmentTableProps) => {
    const [tableFilters, setTableFilters] = useState<Record<string, any[]>>({});
    const [tableSort, setTableSort] = useState<{
      column: string | null;
      direction: "asc" | "desc" | null;
    }>({
      column: null,
      direction: null,
    });

    const developmentRows = useMemo<MoldDevelopmentRow[]>(
      () =>
        moldDevelopments.map((development) => {
          const mold = molds.find((item) => item.id === development.mold_id);
          const project = projects.find(
            (item) => item.id === development.project_id,
          );
          const user = users.find(
            (item) => item.id === development.assigned_to_id,
          );

          return {
            ...development,
            mold_display: mold
              ? `${mold.mold_number} ${mold.mold_name}`
              : development.mold_id || "未关联",
            project_display: project
              ? `${project.project_number} ${project.name}`
              : "未关联",
            assigned_display: user
              ? user.nickname || user.username || user.full_name
              : "未分配",
          };
        }),
      [moldDevelopments, molds, projects, users],
    );

    const handleFilterChange = useCallback((column: string, values: any[]) => {
      setTableFilters((prev) => ({
        ...prev,
        [column]: values,
      }));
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

    const getFilterValue = useCallback(
      (record: MoldDevelopmentRow, column: string) => {
        const value = record[column as keyof MoldDevelopmentRow];
        if (value === "" || value === undefined) {
          return null;
        }
        return value ?? null;
      },
      [],
    );

    const filteredRows = useMemo(() => {
      const activeFilters = Object.entries(tableFilters).filter(
        ([, values]) => values && values.length > 0,
      );
      if (activeFilters.length === 0) {
        return developmentRows;
      }

      return developmentRows.filter((record) =>
        activeFilters.every(([column, values]) => {
          const rawValue = getFilterValue(record, column);
          if (rawValue === null) {
            return values.some((value) => value === null);
          }
          return values.some((value) => value === rawValue);
        }),
      );
    }, [developmentRows, getFilterValue, tableFilters]);

    const sortedRows = useMemo(() => {
      if (!tableSort.column || !tableSort.direction) {
        return filteredRows;
      }

      const sorted = [...filteredRows];
      sorted.sort((a, b) => {
        const left = a[tableSort.column as keyof MoldDevelopmentRow];
        const right = b[tableSort.column as keyof MoldDevelopmentRow];

        if (left == null && right == null) return 0;
        if (left == null) return tableSort.direction === "asc" ? 1 : -1;
        if (right == null) return tableSort.direction === "asc" ? -1 : 1;

        const result = String(left).localeCompare(String(right), "zh-CN", {
          numeric: true,
          sensitivity: "base",
        });

        return tableSort.direction === "asc" ? result : -result;
      });

      return sorted;
    }, [filteredRows, tableSort]);

    const columns = useMemo<ColumnsType<MoldDevelopmentRow>>(
      () => [
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "开发单号",
                dataIndex: "development_number",
                key: "development_number",
                sortable: true,
              }}
              data={developmentRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.development_number || []}
              currentSort={tableSort}
            >
              <span>开发单号</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "development_number",
          key: "development_number",
          width: 160,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "模具",
                dataIndex: "mold_display",
                key: "mold_display",
                sortable: true,
              }}
              data={developmentRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.mold_display || []}
              currentSort={tableSort}
            >
              <span>模具</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "mold_display",
          key: "mold_display",
          width: 220,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "项目",
                dataIndex: "project_display",
                key: "project_display",
                sortable: true,
              }}
              data={developmentRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.project_display || []}
              currentSort={tableSort}
            >
              <span>项目</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "project_display",
          key: "project_display",
          width: 220,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "阶段",
                dataIndex: "stage",
                key: "stage",
              }}
              data={developmentRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.stage || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                developmentStageLabels[String(value)] || String(value)
              }
            >
              <span>阶段</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "stage",
          key: "stage",
          width: 124,
          render: (value) => (
            <Tag color={developmentStageColors[value] || "default"}>
              {developmentStageLabels[value] || value}
            </Tag>
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "状态",
                dataIndex: "status",
                key: "status",
              }}
              data={developmentRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.status || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                developmentStatusLabels[String(value)] || String(value)
              }
            >
              <span>状态</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "status",
          key: "status",
          width: 124,
          render: (value) => (
            <Tag color={developmentStatusColors[value] || "default"}>
              {developmentStatusLabels[value] || value}
            </Tag>
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "负责人",
                dataIndex: "assigned_display",
                key: "assigned_display",
                sortable: true,
              }}
              data={developmentRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.assigned_display || []}
              currentSort={tableSort}
            >
              <span>负责人</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "assigned_display",
          key: "assigned_display",
          width: 148,
        },
        {
          title: "进度",
          dataIndex: "progress",
          key: "progress",
          width: 92,
          render: (value) => `${value || 0}%`,
        },
        {
          title: "计划完成",
          dataIndex: "planned_end_date",
          key: "planned_end_date",
          width: 140,
          render: (value) =>
            value ? dayjs(value).format("YYYY-MM-DD") : "未设置",
        },
        {
          title: "操作",
          key: "actions",
          width: 168,
          fixed: "right",
          render: (_, record) => (
            <Space size={8}>
              {canEdit ? (
                <Button type="link" size="small" onClick={() => onEdit(record)}>
                  编辑
                </Button>
              ) : null}
              {canDelete ? (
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
        canDelete,
        canEdit,
        developmentRows,
        handleClearFilter,
        handleFilterChange,
        handleSortChange,
        onDelete,
        onEdit,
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
            gap: 10,
            alignItems: "center",
            borderBottom: "1px solid var(--border-default)",
          }}
        >
          <Input.Search
            allowClear
            placeholder="搜索开发单号或备注"
            value={searchText}
            onChange={(event) => onSearchChange(event.target.value || "")}
            onSearch={(value) => onSearch(value || "")}
            style={{ width: 300, maxWidth: "100%" }}
          />
          <Button onClick={handleReset}>重置</Button>
          <Button onClick={onRefresh}>刷新</Button>
          {canCreate ? (
            <Button
              type="primary"
              onClick={onAdd}
              style={{ marginLeft: "auto" }}
            >
              新建模具开发
            </Button>
          ) : null}
        </div>

        <Table
          rowKey="id"
          size="small"
          loading={isLoading}
          columns={columns}
          dataSource={sortedRows}
          scroll={{ x: 1280 }}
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

MoldDevelopmentTable.displayName = "MoldDevelopmentTable";
