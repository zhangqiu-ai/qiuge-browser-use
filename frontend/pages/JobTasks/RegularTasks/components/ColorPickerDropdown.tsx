import { useState, useEffect, useCallback, memo } from "react";
import { Dropdown, Tooltip } from "antd";
import { BgColorsOutlined, FontColorsOutlined } from "@ant-design/icons";

interface ColorPickerDropdownProps {
  type: "background" | "text";
  currentColor?: string;
  onColorSelect: (color: string | null) => void;
  disabled?: boolean;
}

// Excel 风格的主题色
const themeColors = [
  // 第一行 - 基础色
  [
    "#000000",
    "#434343",
    "#666666",
    "#999999",
    "#b7b7b7",
    "#cccccc",
    "#d9d9d9",
    "#efefef",
    "#f3f3f3",
    "#ffffff",
  ],
  // 第二行 - 主题色
  [
    "#980000",
    "#ff0000",
    "#ff9900",
    "#ffff00",
    "#00ff00",
    "#00ffff",
    "#4a86e8",
    "#0000ff",
    "#9900ff",
    "#ff00ff",
  ],
  // 第三行 - 浅色变体
  [
    "#e6b8af",
    "#f4cccc",
    "#fce5cd",
    "#fff2cc",
    "#d9ead3",
    "#d0e0e3",
    "#c9daf8",
    "#cfe2f3",
    "#d9d2e9",
    "#ead1dc",
  ],
  // 第四行
  [
    "#dd7e6b",
    "#ea9999",
    "#f9cb9c",
    "#ffe599",
    "#b6d7a8",
    "#a2c4c9",
    "#a4c2f4",
    "#9fc5e8",
    "#b4a7d6",
    "#d5a6bd",
  ],
  // 第五行
  [
    "#cc4125",
    "#e06666",
    "#f6b26b",
    "#ffd966",
    "#93c47d",
    "#76a5af",
    "#6d9eeb",
    "#6fa8dc",
    "#8e7cc3",
    "#c27ba0",
  ],
  // 第六行
  [
    "#a61c00",
    "#cc0000",
    "#e69138",
    "#f1c232",
    "#6aa84f",
    "#45818e",
    "#3c78d8",
    "#3d85c6",
    "#674ea7",
    "#a64d79",
  ],
  // 第七行 - 深色变体
  [
    "#85200c",
    "#990000",
    "#b45f06",
    "#bf9000",
    "#38761d",
    "#134f5c",
    "#1155cc",
    "#0b5394",
    "#351c75",
    "#741b47",
  ],
  // 第八行
  [
    "#5b0f00",
    "#660000",
    "#783f04",
    "#7f6000",
    "#274e13",
    "#0c343d",
    "#1c4587",
    "#073763",
    "#20124d",
    "#4c1130",
  ],
];

// 标准色
const standardColors = [
  "#ff0000",
  "#ff6600",
  "#ffff00",
  "#00ff00",
  "#00ffff",
  "#0000ff",
  "#9900ff",
  "#ff00ff",
  "#980000",
  "#ff9900",
];

// 背景色专用浅色
const lightBackgroundColors = [
  "#fff1f0",
  "#fff7e6",
  "#fffbe6",
  "#f6ffed",
  "#e6fffb",
  "#e6f7ff",
  "#f9f0ff",
  "#fff0f6",
  "#f5f5f5",
  "#fafafa",
];

export const ColorPickerDropdown = memo(
  ({
    type,
    currentColor,
    onColorSelect,
    disabled,
  }: ColorPickerDropdownProps) => {
    const [open, setOpen] = useState(false);

    useEffect(() => {
      if (disabled && open) {
        setOpen(false);
      }
    }, [disabled, open]);

    const reopenDropdown = useCallback(() => {
      requestAnimationFrame(() => setOpen(true));
    }, [setOpen]);

    const handleColorClick = (color: string) => {
      onColorSelect(color);
      reopenDropdown();
    };

    const handleClear = () => {
      onColorSelect(null);
      reopenDropdown();
    };

    const content = (
      <div
        className="job-task-color-dropdown"
        style={{
          padding: 8,
          backgroundColor: "#fff",
          borderRadius: 6,
          boxShadow: "0 6px 16px rgba(0,0,0,0.12)",
          width: 240,
        }}
      >
        {/* 无填充/自动 */}
        <div
          onClick={handleClear}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 8px",
            cursor: "pointer",
            borderRadius: 4,
            marginBottom: 8,
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.backgroundColor = "#f5f5f5")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.backgroundColor = "transparent")
          }
        >
          <div
            style={{
              width: 16,
              height: 16,
              border: "1px solid #d9d9d9",
              borderRadius: 2,
              background:
                "linear-gradient(135deg, #fff 45%, #ff0000 45%, #ff0000 55%, #fff 55%)",
            }}
          />
          <span style={{ fontSize: 13 }}>
            {type === "background" ? "无填充颜色" : "自动"}
          </span>
        </div>

        {/* 浅色背景（仅背景色显示） */}
        {type === "background" && (
          <>
            <div
              style={{
                fontSize: 12,
                color: "#8c8c8c",
                marginBottom: 6,
                paddingLeft: 4,
              }}
            >
              浅色背景
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(10, 1fr)",
                gap: 2,
                marginBottom: 10,
              }}
            >
              {lightBackgroundColors.map((color) => (
                <Tooltip key={color} title={color} placement="top">
                  <div
                    onClick={() => handleColorClick(color)}
                    style={{
                      width: 20,
                      height: 20,
                      backgroundColor: color,
                      border:
                        currentColor === color
                          ? "2px solid #1890ff"
                          : "1px solid #e8e8e8",
                      borderRadius: 2,
                      cursor: "pointer",
                      transition: "transform 0.1s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.transform = "scale(1.15)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.transform = "scale(1)")
                    }
                  />
                </Tooltip>
              ))}
            </div>
          </>
        )}

        {/* 主题颜色 */}
        <div
          style={{
            fontSize: 12,
            color: "#8c8c8c",
            marginBottom: 6,
            paddingLeft: 4,
          }}
        >
          主题颜色
        </div>
        <div style={{ marginBottom: 10 }}>
          {themeColors.map((row, rowIndex) => (
            <div
              key={rowIndex}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(10, 1fr)",
                gap: 2,
                marginBottom: 2,
              }}
            >
              {row.map((color) => (
                <Tooltip key={color} title={color} placement="top">
                  <div
                    onClick={() => handleColorClick(color)}
                    style={{
                      width: 20,
                      height: 20,
                      backgroundColor: color,
                      border:
                        currentColor === color
                          ? "2px solid #1890ff"
                          : "1px solid #e8e8e8",
                      borderRadius: 2,
                      cursor: "pointer",
                      transition: "transform 0.1s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.transform = "scale(1.15)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.transform = "scale(1)")
                    }
                  />
                </Tooltip>
              ))}
            </div>
          ))}
        </div>

        {/* 标准色 */}
        <div
          style={{
            fontSize: 12,
            color: "#8c8c8c",
            marginBottom: 6,
            paddingLeft: 4,
          }}
        >
          标准色
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(10, 1fr)",
            gap: 2,
          }}
        >
          {standardColors.map((color) => (
            <Tooltip key={color} title={color} placement="top">
              <div
                onClick={() => handleColorClick(color)}
                style={{
                  width: 20,
                  height: 20,
                  backgroundColor: color,
                  border:
                    currentColor === color
                      ? "2px solid #1890ff"
                      : "1px solid #e8e8e8",
                  borderRadius: 2,
                  cursor: "pointer",
                  transition: "transform 0.1s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "scale(1.15)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              />
            </Tooltip>
          ))}
        </div>
      </div>
    );

    return (
      <Dropdown
        dropdownRender={() => content}
        trigger={["click"]}
        open={open}
        onOpenChange={setOpen}
        disabled={disabled}
        placement="bottomLeft"
      >
        <Tooltip title={type === "background" ? "背景颜色" : "文字颜色"}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "4px 8px",
              cursor: disabled ? "not-allowed" : "pointer",
              borderRadius: 4,
              opacity: disabled ? 0.5 : 1,
              transition: "background-color 0.2s",
            }}
            onMouseEnter={(e) => {
              if (!disabled) e.currentTarget.style.backgroundColor = "#f0f0f0";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "transparent";
            }}
          >
            {type === "background" ? (
              <BgColorsOutlined style={{ fontSize: 18 }} />
            ) : (
              <FontColorsOutlined style={{ fontSize: 18 }} />
            )}
            <div
              style={{
                width: 20,
                height: 4,
                backgroundColor:
                  currentColor ||
                  (type === "background" ? "#ffff00" : "#ff0000"),
                marginTop: 2,
                borderRadius: 1,
              }}
            />
          </div>
        </Tooltip>
      </Dropdown>
    );
  },
);

ColorPickerDropdown.displayName = "ColorPickerDropdown";
