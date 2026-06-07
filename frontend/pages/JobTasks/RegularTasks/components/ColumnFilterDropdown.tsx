import React, { useState, useEffect, useMemo, memo, useRef } from "react";
import { createPortal } from "react-dom";
import { Input, Checkbox, Button, Typography } from "@/components/ui/antCompat";
import {
  FilterOutlined,
  SortAscendingOutlined,
  SortDescendingOutlined,
  ClearOutlined,
  SearchOutlined,
  CheckOutlined,
} from "@/components/ui/antIconsCompat";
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
      const triggerRef = useRef<HTMLButtonElement | null>(null);
      const panelRef = useRef<HTMLDivElement | null>(null);
      const [panelPosition, setPanelPosition] = useState({ top: 0, left: 0 });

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

    const updatePanelPosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const panelWidth = 280;
      const viewportPadding = 12;
      const nextLeft = Math.min(
        Math.max(viewportPadding, rect.left),
        Math.max(viewportPadding, window.innerWidth - panelWidth - viewportPadding),
      );
      setPanelPosition({
        top: Math.round(rect.bottom + 8),
        left: Math.round(nextLeft),
      });
    };

    useEffect(() => {
      if (!visible) return;

      const handleOpen = (event: Event) => {
        const detail = (event as CustomEvent<string>).detail;
        if (detail !== column.key) setVisible(false);
      };
      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node;
        if (
          triggerRef.current?.contains(target) ||
          panelRef.current?.contains(target)
        ) {
          return;
        }
        setVisible(false);
      };
      const handleReposition = () => updatePanelPosition();

      updatePanelPosition();
      window.addEventListener("qg-column-filter-open", handleOpen);
      window.addEventListener("pointerdown", handlePointerDown);
      window.addEventListener("resize", handleReposition);
      window.addEventListener("scroll", handleReposition, true);

      return () => {
        window.removeEventListener("qg-column-filter-open", handleOpen);
        window.removeEventListener("pointerdown", handlePointerDown);
        window.removeEventListener("resize", handleReposition);
        window.removeEventListener("scroll", handleReposition, true);
      };
    }, [column.key, visible]);

    // 自定义下拉内容，完全控制事件处理
    const dropdownContent = (
      <div
        ref={panelRef}
        className="column-filter-popover"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          top: panelPosition.top,
          left: panelPosition.left,
        }}
      >
        {/* 排序选项 */}
        {column.sortable && (
          <>
            <div
              className="column-filter-popover__action"
              onClick={(e) => {
                e.stopPropagation();
                handleSort("asc");
              }}
            >
              <SortAscendingOutlined />
              <span>升序</span>
              {isSorted && currentSort?.direction === "asc" && (
                <CheckOutlined className="column-filter-popover__check" />
              )}
            </div>
            <div
              className="column-filter-popover__action"
              onClick={(e) => {
                e.stopPropagation();
                handleSort("desc");
              }}
            >
              <SortDescendingOutlined />
              <span>降序</span>
              {isSorted && currentSort?.direction === "desc" && (
                <CheckOutlined className="column-filter-popover__check" />
              )}
            </div>
            <div
              className="column-filter-popover__action column-filter-popover__action--muted"
              onClick={(e) => {
                e.stopPropagation();
                handleSort(null);
              }}
            >
              <ClearOutlined />
              <span>清除排序</span>
            </div>
            <div className="column-filter-popover__divider" />
          </>
        )}

        {/* 筛选选项 */}
        {column.filterable !== false && (
          <>
            <div className="column-filter-popover__title">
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
                className="column-filter-popover__search"
              />
            </div>
            <div
              className="column-filter-popover__bulk"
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
              className="column-filter-popover__options"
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
                    className="column-filter-popover__option"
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
                    <Text className="column-filter-popover__option-label">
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
              className="column-filter-popover__footer"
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
              >
                确定
              </Button>
            </div>
          </>
        )}
      </div>
    );

    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          className={`column-filter-trigger ${
            visible ? "column-filter-trigger--open" : ""
          }`}
          onClick={(event) => {
            event.stopPropagation();
            const nextVisible = !visible;
            if (nextVisible) {
              window.dispatchEvent(
                new CustomEvent("qg-column-filter-open", {
                  detail: column.key,
                }),
              );
              updatePanelPosition();
            }
            setVisible(nextVisible);
          }}
        >
          {children}
          <FilterOutlined
            className={
              isFiltered || isSorted
                ? "column-filter-trigger__icon column-filter-trigger__icon--active"
                : "column-filter-trigger__icon"
            }
          />
        </button>
        {visible ? createPortal(dropdownContent, document.body) : null}
      </>
    );
  },
);

ColumnFilterDropdown.displayName = "ColumnFilterDropdown";
