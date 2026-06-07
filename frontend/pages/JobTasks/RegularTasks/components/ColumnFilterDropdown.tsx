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
import { HighlightText } from "../../../../components/HighlightText";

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
  valueFormatter?: (value: any) => string; // 可选的值格式化函数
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
    valueFormatter,
    children,
  }: ColumnFilterDropdownProps) => {
    const [searchText, setSearchText] = useState("");
    const [selectedValues, setSelectedValues] = useState<any[]>(currentFilter);
    const [visible, setVisible] = useState(false);

    // 获取列的唯一值
    const uniqueValues = useMemo(() => {
      if (!data || data.length === 0) {
        return [];
      }

      const valueCounts = data.reduce(
        (acc, item) => {
          const rawValue = item[column.dataIndex];
          const isNull =
            rawValue === null || rawValue === undefined || rawValue === "";

          let displayText: string;
          if (isNull) {
            displayText = "(空白)";
          } else {
            try {
              displayText = valueFormatter
                ? valueFormatter(rawValue)
                : String(rawValue);
            } catch (error) {
              console.error("Error formatting value:", error, rawValue);
              displayText = String(rawValue);
            }
          }

          // 使用原始值作为key（null/undefined/空字符串统一处理）
          const key = isNull ? "(空白)" : String(rawValue);
          if (!acc[key]) {
            acc[key] = {
              rawValue: isNull ? null : rawValue,
              displayText: displayText,
              count: 0,
            };
          }
          acc[key].count += 1;
          return acc;
        },
        {} as Record<
          string,
          { rawValue: any; displayText: string; count: number }
        >,
      );

      return Object.entries(valueCounts)
        .map(([, info]) => {
          const valueInfo = info as {
            rawValue: any;
            displayText: string;
            count: number;
          };
          return {
            text: valueInfo.displayText,
            value: valueInfo.rawValue,
            count: valueInfo.count,
          };
        })
        .sort((a, b) => b.count - a.count);
    }, [data, column.dataIndex, valueFormatter]);

    // 过滤后的选项
    const filteredOptions = useMemo(() => {
      if (!searchText) return uniqueValues;
      return uniqueValues.filter((option) =>
        option.text.toLowerCase().includes(searchText.toLowerCase()),
      );
    }, [uniqueValues, searchText]);

    const handleFilterChange = (value: any, checked: boolean) => {
      if (checked) {
        // 避免重复添加
        if (
          !selectedValues.some(
            (v) => v === value || (v === null && value === null),
          )
        ) {
          setSelectedValues([...selectedValues, value]);
        }
      } else {
        setSelectedValues(
          selectedValues.filter(
            (v) => v !== value && !(v === null && value === null),
          ),
        );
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

    // 自定义下拉内容，完全控制事件处理
    const dropdownContent = (
      <div
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "white",
          borderRadius: "6px",
          boxShadow: "0 6px 16px 0 rgba(0, 0, 0, 0.08)",
          padding: "8px",
          minWidth: "200px",
          maxWidth: "300px",
        }}
      >
        {/* 排序选项 */}
        {column.sortable && (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "4px 8px",
                cursor: "pointer",
                borderRadius: "4px",
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleSort("asc");
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor =
                  "#f5f5f5";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor =
                  "transparent";
              }}
            >
              <SortAscendingOutlined />
              <span>升序</span>
              {isSorted && currentSort?.direction === "asc" && (
                <CheckOutlined
                  style={{ color: "#1890ff", marginLeft: "auto" }}
                />
              )}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "4px 8px",
                cursor: "pointer",
                borderRadius: "4px",
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleSort("desc");
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor =
                  "#f5f5f5";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor =
                  "transparent";
              }}
            >
              <SortDescendingOutlined />
              <span>降序</span>
              {isSorted && currentSort?.direction === "desc" && (
                <CheckOutlined
                  style={{ color: "#1890ff", marginLeft: "auto" }}
                />
              )}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "4px 8px",
                cursor: "pointer",
                borderRadius: "4px",
                color: "#999",
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleSort(null);
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor =
                  "#f5f5f5";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor =
                  "transparent";
              }}
            >
              <ClearOutlined />
              <span>清除排序</span>
            </div>
            <div
              style={{
                height: "1px",
                backgroundColor: "#f0f0f0",
                margin: "8px 0",
              }}
            />
          </>
        )}

        {/* 筛选选项 */}
        {column.filterable !== false && (
          <>
            <div style={{ padding: "8px 0" }}>
              <Text strong>筛选 {column.title}</Text>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <Input
                placeholder="搜索..."
                prefix={<SearchOutlined />}
                value={searchText}
                onChange={(e) => {
                  e.stopPropagation();
                  setSearchText(e.target.value);
                }}
                onClick={(e) => e.stopPropagation()}
                onFocus={(e) => e.stopPropagation()}
                style={{ marginBottom: 8 }}
              />
            </div>
            <div
              style={{ display: "flex", gap: 8, marginBottom: 8 }}
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectAll();
                }}
              >
                全选
              </Button>
              <Button
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleInvertSelection();
                }}
              >
                反选
              </Button>
            </div>
            <div
              style={{ maxHeight: 200, overflowY: "auto" }}
              onClick={(e) => e.stopPropagation()}
            >
              {filteredOptions.length === 0 ? (
                <Text type="secondary" style={{ padding: "8px 0" }}>
                  暂无数据
                </Text>
              ) : (
                filteredOptions.map((option) => (
                  <div
                    key={option.value ?? "(空白)"}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "2px 0",
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Checkbox
                      checked={selectedValues.some(
                        (v) =>
                          v === option.value ||
                          (v === null && option.value === null) ||
                          (v === "(空白)" && option.value === null),
                      )}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleFilterChange(option.value, e.target.checked);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <Text style={{ flex: 1 }}>
                      <HighlightText text={option.text} keyword={searchText} />
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      ({option.count})
                    </Text>
                  </div>
                ))
              )}
            </div>
            <div
              style={{ display: "flex", gap: 8, marginTop: 8 }}
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClearFilter();
                }}
              >
                清除筛选
              </Button>
              <Button
                type="primary"
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleApplyFilter();
                }}
                style={{ marginLeft: "auto" }}
              >
                确定
              </Button>
            </div>
          </>
        )}
      </div>
    );

    return (
      <Dropdown
        popupRender={() => dropdownContent}
        trigger={["click"]}
        open={visible}
        onOpenChange={(open) => {
          setVisible(open);
        }}
        placement="bottomLeft"
        destroyOnHidden={false}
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
