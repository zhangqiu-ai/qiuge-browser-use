import { memo } from "react";
import { Button, Divider, Tooltip, Space } from "antd";
import { ClearOutlined } from "@ant-design/icons";
import { ColorPickerDropdown } from "./ColorPickerDropdown";
import { JobTaskRowColor } from "../../../api/slice/user-setting/types";

interface StyleToolbarProps {
  selectedTaskId: string | null;
  currentRowColor?: JobTaskRowColor;
  onColorChange: (color: JobTaskRowColor | null) => void;
}

export const StyleToolbar = memo(
  ({ selectedTaskId, currentRowColor, onColorChange }: StyleToolbarProps) => {
    const handleBackgroundColorSelect = (color: string | null) => {
      if (!selectedTaskId) return;

      if (color === null) {
        const newColor = { ...currentRowColor };
        delete newColor.backgroundColor;
        onColorChange(Object.keys(newColor).length > 0 ? newColor : null);
      } else {
        onColorChange({
          ...currentRowColor,
          backgroundColor: color,
        });
      }
    };

    const handleTextColorSelect = (color: string | null) => {
      if (!selectedTaskId) return;

      if (color === null) {
        const newColor = { ...currentRowColor };
        delete newColor.textColor;
        onColorChange(Object.keys(newColor).length > 0 ? newColor : null);
      } else {
        onColorChange({
          ...currentRowColor,
          textColor: color,
        });
      }
    };

    const handleClearAll = () => {
      if (!selectedTaskId) return;
      onColorChange(null);
    };

    const hasAnyColor =
      currentRowColor?.backgroundColor || currentRowColor?.textColor;

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <span style={{ fontSize: 13, color: "#595959", marginRight: 8 }}>
          样式设置：
        </span>

        <Space size={4}>
          <ColorPickerDropdown
            type="background"
            currentColor={currentRowColor?.backgroundColor}
            onColorSelect={handleBackgroundColorSelect}
            disabled={!selectedTaskId}
          />
          <ColorPickerDropdown
            type="text"
            currentColor={currentRowColor?.textColor}
            onColorSelect={handleTextColorSelect}
            disabled={!selectedTaskId}
          />
        </Space>

        <Divider type="vertical" style={{ height: 24 }} />

        <Tooltip title="清除所有颜色">
          <Button
            type="text"
            size="small"
            icon={<ClearOutlined />}
            disabled={!selectedTaskId || !hasAnyColor}
            onClick={handleClearAll}
          >
            清除格式
          </Button>
        </Tooltip>

        <Divider type="vertical" style={{ height: 24 }} />

        <div style={{ fontSize: 12, color: "#8c8c8c", marginLeft: "auto" }}>
          {selectedTaskId ? (
            <Space size={12}>
              <span>已选中 1 行</span>
              {currentRowColor?.backgroundColor && (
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
              {currentRowColor?.textColor && (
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
          ) : (
            <span>请点击选择一行数据</span>
          )}
        </div>
      </div>
    );
  },
);

StyleToolbar.displayName = "StyleToolbar";
