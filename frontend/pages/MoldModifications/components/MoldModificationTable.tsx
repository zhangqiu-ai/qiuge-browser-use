import { memo, useCallback, useMemo, useState } from "react";
import { Button, Input, Space, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import type { MoldModification, MoldModificationQuery } from "../../../api";
import type { Mold } from "../../../api/slice/mold/types";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import { HighlightText } from "../../../components/HighlightText";
import { ColumnFilterDropdown } from "../../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import {
  modificationPriorityColors,
  modificationPriorityLabels,
  modificationReasonLabels,
  modificationStatusColors,
  modificationStatusLabels,
} from "../../../common/constants/moldModification";

interface MoldModificationTableProps {
  moldModifications: MoldModification[];
  count: number;
  isLoading: boolean;
  queryParams: MoldModificationQuery;
  molds: Mold[];
  developments: MoldDevelopment[];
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
  onEdit: (record: MoldModification) => void;
  onDelete: (id: string) => void;
  onSelect: (record: MoldModification) => void;
  onOpenView: (record: MoldModification) => void;
  onTableChange: (pagination: { current?: number; pageSize?: number }) => void;
}

interface MoldModificationRow extends MoldModification {
  mold_display: string;
  development_display: string;
  assigned_display: string;
}

export const MoldModificationTable = memo(
  ({
    moldModifications,
    count,
    isLoading,
    queryParams,
    molds,
    developments,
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
  }: MoldModificationTableProps) => {
    const [tableFilters, setTableFilters] = useState<Record<string, any[]>>({});
    const [tableSort, setTableSort] = useState<{
      column: string | null;
      direction: "asc" | "desc" | null;
    }>({
      column: null,
      direction: null,
    });

    const modificationRows = useMemo<MoldModificationRow[]>(
      () =>
        moldModifications.map((record) => {
          const mold = molds.find((item) => item.id === record.mold_id);
          const development = developments.find(
            (item) => item.id === record.development_id,
          );
          const user = users.find((item) => item.id === record.assigned_to_id);

          return {
            ...record,
            mold_display: mold
              ? `${mold.mold_number} ${mold.mold_name}`
              : record.mold_id || "未关联",
            development_display: development?.development_number || "未关联",
            assigned_display: user
              ? user.nickname || user.username || user.full_name
              : "未分配",
          };
        }),
      [developments, moldModifications, molds, users],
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
      (record: MoldModificationRow, column: string) => {
        const value = record[column as keyof MoldModificationRow];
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
        return modificationRows;
      }

      return modificationRows.filter((record) =>
        activeFilters.every(([column, values]) => {
          const rawValue = getFilterValue(record, column);
          if (rawValue === null) {
            return values.some((value) => value === null);
          }
          return values.some((value) => value === rawValue);
        }),
      );
    }, [getFilterValue, modificationRows, tableFilters]);

    const sortedRows = useMemo(() => {
      if (!tableSort.column || !tableSort.direction) {
        return filteredRows;
      }

      const sorted = [...filteredRows];
      sorted.sort((a, b) => {
        const left = a[tableSort.column as keyof MoldModificationRow];
        const right = b[tableSort.column as keyof MoldModificationRow];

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

    const columns = useMemo<ColumnsType<MoldModificationRow>>(
      () => [
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "改模单号",
                dataIndex: "modification_number",
                key: "modification_number",
                sortable: true,
              }}
              data={modificationRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.modification_number || []}
              currentSort={tableSort}
            >
              <span>改模单号</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "modification_number",
          key: "modification_number",
          width: 164,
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
              data={modificationRows}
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
                title: "关联开发单",
                dataIndex: "development_display",
                key: "development_display",
                sortable: true,
              }}
              data={modificationRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.development_display || []}
              currentSort={tableSort}
            >
              <span>关联开发单</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "development_display",
          key: "development_display",
          width: 160,
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "原因类型",
                dataIndex: "reason_type",
                key: "reason_type",
              }}
              data={modificationRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.reason_type || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                modificationReasonLabels[String(value)] || String(value)
              }
            >
              <span>原因类型</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "reason_type",
          key: "reason_type",
          width: 124,
          render: (value) => (
            <Tag>{modificationReasonLabels[value] || value}</Tag>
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
              data={modificationRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.status || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                modificationStatusLabels[String(value)] || String(value)
              }
            >
              <span>状态</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "status",
          key: "status",
          width: 120,
          render: (value) => (
            <Tag color={modificationStatusColors[value] || "default"}>
              {modificationStatusLabels[value] || value}
            </Tag>
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "优先级",
                dataIndex: "priority",
                key: "priority",
              }}
              data={modificationRows}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.priority || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                modificationPriorityLabels[Number(value)] || String(value)
              }
            >
              <span>优先级</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "priority",
          key: "priority",
          width: 96,
          render: (value) => (
            <Tag color={modificationPriorityColors[value] || "default"}>
              {modificationPriorityLabels[value] || value}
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
              data={modificationRows}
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
        handleClearFilter,
        handleFilterChange,
        handleSortChange,
        modificationRows,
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
            placeholder="搜索改模单号或原因"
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
              新建修模单
            </Button>
          ) : null}
        </div>

        <Table
          rowKey="id"
          size="small"
          loading={isLoading}
          columns={columns}
          dataSource={sortedRows}
          scroll={{ x: 1380 }}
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

MoldModificationTable.displayName = "MoldModificationTable";
