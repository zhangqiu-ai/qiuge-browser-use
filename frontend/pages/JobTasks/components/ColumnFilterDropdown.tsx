import React, { useState, useEffect, useMemo, memo, useRef } from "react";
import { Dropdown, Input, Checkbox, Button, Typography } from "antd";
import {
  FilterOutlined,
  SortAscendingOutlined,
  SortDescendingOutlined,
  ClearOutlined,
  SearchOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import type { MenuProps } from "antd";

const { Text } = Typography;

export interface FilterOption {
  text: string;
  value: any;
  count?: number;
}

export interface SortOption {
  key: string;
  label: string;
  icon: React.ReactNode;
}

interface ColumnFilterDropdownProps {
  column: {
    title: string;
    dataIndex: string;
    key: string;
    filterable?: boolean;
    sortable?: boolean;
  };
  data: any[];
  onFilter: (column: string, values: any[]) => void;
  onSort: (column: string, direction: "asc" | "desc" | null) => void;
  onClearFilter: (column: string) => void;
  currentFilter?: any[];
  currentSort?: { column: string | null; direction: "asc" | "desc" | null };
  children: React.ReactNode;
}

export const ColumnFilterDropdown = memo(
  ({
    column,
    data,
    onFilter,
    onSort,
    onClearFilter,
    currentFilter = [],
    currentSort,
    children,
  }: ColumnFilterDropdownProps) => {
    const [searchText, setSearchText] = useState("");
    const [selectedValues, setSelectedValues] = useState<any[]>(currentFilter);
    const [visible, setVisible] = useState(false);

    // 获取列的唯一值
    const uniqueValues = useMemo(() => {
      const values = data.map((item) => {
        const value = item[column.dataIndex];
        return value === null || value === undefined ? "(空白)" : String(value);
      });

      const valueCounts = values.reduce(
        (acc, value) => {
          acc[value] = (acc[value] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      );

      return Object.entries(valueCounts)
        .map(([value, count]) => ({
          text: value,
          value: value === "(空白)" ? null : value,
          count,
        }))
        .sort((a, b) => b.count - a.count);
    }, [data, column.dataIndex]);

    // 过滤后的选项
    const filteredOptions = useMemo(() => {
      if (!searchText) return uniqueValues;
      return uniqueValues.filter((option) =>
        option.text.toLowerCase().includes(searchText.toLowerCase()),
      );
    }, [uniqueValues, searchText]);

    const handleFilterChange = (value: any, checked: boolean) => {
      if (checked) {
        setSelectedValues([...selectedValues, value]);
      } else {
        setSelectedValues(selectedValues.filter((v) => v !== value));
      }
    };

    const handleSelectAll = () => {
      setSelectedValues(filteredOptions.map((option) => option.value));
    };

    const handleInvertSelection = () => {
      const filteredValues = filteredOptions.map((option) => option.value);
      setSelectedValues(
        filteredValues.filter((value) => !selectedValues.includes(value)),
      );
    };

    const handleClearFilter = () => {
      setSelectedValues([]);
      onClearFilter(column.key);
      setVisible(false);
    };

    const handleApplyFilter = () => {
      onFilter(column.key, selectedValues);
      setVisible(false);
    };

    // 使用ref来跟踪上一次的filter值，避免无限循环
    const prevFilterRef = useRef<any[]>([]);

    useEffect(() => {
      // 只有当filter真正变化时才更新
      if (
        JSON.stringify(prevFilterRef.current) !== JSON.stringify(currentFilter)
      ) {
        setSelectedValues(currentFilter);
        prevFilterRef.current = currentFilter;
      }
    }, [currentFilter]);

    const handleSort = (direction: "asc" | "desc" | null) => {
      onSort(column.key, direction);
      setVisible(false);
    };

    const isFiltered = currentFilter.length > 0;
    const isSorted = currentSort?.column === column.key;

    const menuItems: MenuProps["items"] = [
      // 排序选项
      ...(column.sortable
        ? [
            {
              key: "sort-asc",
              label: (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "4px 0",
                  }}
                  onClick={() => handleSort("asc")}
                >
                  <SortAscendingOutlined />
                  <span>升序</span>
                  {isSorted && currentSort?.direction === "asc" && (
                    <CheckOutlined
                      style={{ color: "#1890ff", marginLeft: "auto" }}
                    />
                  )}
                </div>
              ),
            },
            {
              key: "sort-desc",
              label: (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "4px 0",
                  }}
                  onClick={() => handleSort("desc")}
                >
                  <SortDescendingOutlined />
                  <span>降序</span>
                  {isSorted && currentSort?.direction === "desc" && (
                    <CheckOutlined
                      style={{ color: "#1890ff", marginLeft: "auto" }}
                    />
                  )}
                </div>
              ),
            },
            {
              key: "sort-clear",
              label: (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "4px 0",
                    color: "#999",
                  }}
                  onClick={() => handleSort(null)}
                >
                  <ClearOutlined />
                  <span>清除排序</span>
                </div>
              ),
            },
            { type: "divider" as const },
          ]
        : []),

      // 筛选选项
      ...(column.filterable
        ? [
            {
              key: "filter-header",
              label: (
                <div style={{ padding: "8px 0" }}>
                  <Text strong>筛选 {column.title}</Text>
                </div>
              ),
            },
            {
              key: "filter-search",
              label: (
                <Input
                  placeholder="搜索..."
                  prefix={<SearchOutlined />}
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  style={{ marginBottom: 8 }}
                />
              ),
            },
            {
              key: "filter-actions",
              label: (
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <Button size="small" onClick={handleSelectAll}>
                    全选
                  </Button>
                  <Button size="small" onClick={handleInvertSelection}>
                    反选
                  </Button>
                </div>
              ),
            },
            {
              key: "filter-options",
              label: (
                <div style={{ maxHeight: 200, overflowY: "auto" }}>
                  {filteredOptions.map((option) => (
                    <div
                      key={option.value}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "2px 0",
                      }}
                    >
                      <Checkbox
                        checked={selectedValues.includes(option.value)}
                        onChange={(e) =>
                          handleFilterChange(option.value, e.target.checked)
                        }
                      />
                      <Text style={{ flex: 1 }}>{option.text}</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        ({option.count})
                      </Text>
                    </div>
                  ))}
                </div>
              ),
            },
            {
              key: "filter-footer",
              label: (
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <Button size="small" onClick={handleClearFilter}>
                    清除筛选
                  </Button>
                  <Button
                    type="primary"
                    size="small"
                    onClick={handleApplyFilter}
                    style={{ marginLeft: "auto" }}
                  >
                    确定
                  </Button>
                </div>
              ),
            },
          ]
        : []),
    ];

    return (
      <Dropdown
        menu={{ items: menuItems }}
        trigger={["click"]}
        open={visible}
        onOpenChange={setVisible}
        placement="bottomLeft"
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            cursor: "pointer",
            userSelect: "none",
            position: "relative",
          }}
        >
          {children}
          <FilterOutlined
            style={{
              color: isFiltered || isSorted ? "#1890ff" : "#ccc",
              fontSize: 12,
            }}
          />
        </div>
      </Dropdown>
    );
  },
);

ColumnFilterDropdown.displayName = "ColumnFilterDropdown";
