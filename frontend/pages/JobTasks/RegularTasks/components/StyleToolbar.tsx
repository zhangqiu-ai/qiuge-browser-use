import { memo } from "react";
import { Button, Divider, Tooltip, Space, Tag } from "antd";
import { ClearOutlined } from "@ant-design/icons";
import { ColorPickerDropdown } from "./ColorPickerDropdown";
import { JobTaskRowColor } from "../../../../api/slice/user-setting/types";

const PRESET_ROW_COLOR_TEMPLATES: Array<{
  key: string;
  label: string;
  color: JobTaskRowColor;
}> = [
  {
    key: "highlight",
    label: "重点",
    color: {
      backgroundColor: "#fffbe6",
      textColor: "#ad6800",
    },
  },
  {
    key: "warning",
    label: "警示",
    color: {
      backgroundColor: "#fff7e6",
      textColor: "#cf1322",
    },
  },
  {
    key: "success",
    label: "完成",
    color: {
      backgroundColor: "#f6ffed",
      textColor: "#389e0d",
    },
  },
  {
    key: "info",
    label: "提醒",
    color: {
      backgroundColor: "#e6f7ff",
      textColor: "#096dd9",
    },
  },
];

interface StyleToolbarProps {
  selectedTaskIds: string[];
  currentRowColor?: JobTaskRowColor;
  onBackgroundColorSelect: (color: string | null) => void;
  onTextColorSelect: (color: string | null) => void;
  onApplyPreset: (color: JobTaskRowColor) => void;
  onClearAll: () => void;
  selectionMode: boolean;
  onSelectionModeChange: (enabled: boolean) => void;
  onClearSelection: () => void;
}

export const StyleToolbar = memo(
  ({
    selectedTaskIds,
    currentRowColor,
    onBackgroundColorSelect,
    onTextColorSelect,
    onApplyPreset,
    onClearAll,
    selectionMode,
    onSelectionModeChange,
    onClearSelection,
  }: StyleToolbarProps) => {
    const hasSelection = selectionMode && selectedTaskIds.length > 0;
    const isMultiSelection = selectionMode && selectedTaskIds.length > 1;

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flex: 1,
        }}
      >
        <Space size={6}>
          <Tooltip
            title={
              selectionMode
                ? "点击行可加入/取消选择"
                : "开启后可批量选择行并应用颜色"
            }
          >
            <Button
              size="small"
              type={selectionMode ? "primary" : "default"}
              onClick={() => onSelectionModeChange(!selectionMode)}
            >
              {selectionMode ? "退出选择模式" : "选择行"}
            </Button>
          </Tooltip>
          {selectionMode && (
            <Button
              size="small"
              type="text"
              disabled={!selectedTaskIds.length}
              onClick={onClearSelection}
            >
              清空选择
            </Button>
          )}
          {selectionMode && (
            <Tag color="blue" style={{ marginLeft: 4 }}>
              已选 {selectedTaskIds.length} 行
            </Tag>
          )}
        </Space>

        <Divider type="vertical" style={{ height: 24 }} />

        <Space size={4}>
          <ColorPickerDropdown
            type="background"
            currentColor={currentRowColor?.backgroundColor}
            onColorSelect={onBackgroundColorSelect}
            disabled={!hasSelection}
          />
          <ColorPickerDropdown
            type="text"
            currentColor={currentRowColor?.textColor}
            onColorSelect={onTextColorSelect}
            disabled={!hasSelection}
          />
        </Space>

        <Divider type="vertical" style={{ height: 24 }} />

        <Space size={6}>
          {PRESET_ROW_COLOR_TEMPLATES.map((preset) => {
            const isActive =
              !isMultiSelection &&
              currentRowColor?.backgroundColor ===
                preset.color.backgroundColor &&
              currentRowColor?.textColor === preset.color.textColor;

            return (
              <Tooltip
                key={preset.key}
                title={`${preset.label}（背景+文字）`}
                placement="top"
              >
                <Button
                  size="small"
                  disabled={!hasSelection}
                  onClick={() => onApplyPreset(preset.color)}
                  style={{
                    minWidth: 60,
                    height: 32,
                    borderRadius: 6,
                    border: isActive
                      ? "2px solid #1890ff"
                      : "1px dashed #d9d9d9",
                    backgroundColor: preset.color.backgroundColor,
                    color: preset.color.textColor,
                    fontWeight: 600,
                    boxShadow: isActive
                      ? "0 0 0 2px rgba(24,144,255,0.15)"
                      : "none",
                  }}
                >
                  {preset.label}
                </Button>
              </Tooltip>
            );
          })}
        </Space>

        <Divider type="vertical" style={{ height: 24 }} />

        <Tooltip title="清除所有颜色">
          <Button
            type="text"
            size="small"
            icon={<ClearOutlined />}
            disabled={!hasSelection}
            onClick={onClearAll}
          >
            清除格式
          </Button>
        </Tooltip>

        <Divider type="vertical" style={{ height: 24 }} />

        <div style={{ fontSize: 12, color: "#8c8c8c", marginLeft: "auto" }}>
          {hasSelection ? (
            <Space size={12}>
              {currentRowColor?.backgroundColor && !isMultiSelection && (
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  背景:
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      backgroundColor: currentRowColor.backgroundColor,
                      border: "1px solid #d9d9d9",
                      borderRadius: 2,
                    }}
                  />
                </span>
              )}
              {currentRowColor?.textColor && !isMultiSelection && (
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  文字:
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      backgroundColor: currentRowColor.textColor,
                      border: "1px solid #d9d9d9",
                      borderRadius: 2,
                    }}
                  />
                </span>
              )}
            </Space>
          ) : selectionMode ? (
            <span>点击表格行可加入或取消选择</span>
          ) : null}
        </div>
      </div>
    );
  },
);

StyleToolbar.displayName = "StyleToolbar";
