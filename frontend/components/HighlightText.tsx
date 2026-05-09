import React, { memo } from "react";

interface HighlightTextProps {
  text: string;
  keyword: string;
  highlightStyle?: React.CSSProperties;
}

/**
 * 高亮文本组件
 * 将文本中的关键词进行高亮加粗显示
 */
export const HighlightText = memo(
  ({ text, keyword, highlightStyle }: HighlightTextProps) => {
    if (!keyword || !keyword.trim() || !text) {
      return <>{text}</>;
    }

    const trimmedKeyword = keyword.trim();
    // 转义特殊字符并创建正则表达式
    const escapedKeyword = trimmedKeyword.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );
    const regex = new RegExp(`(${escapedKeyword})`, "gi");

    const parts = text.split(regex);
    const defaultHighlightStyle: React.CSSProperties = {
      fontWeight: "bold",
      backgroundColor: "var(--highlight-bg)",
      color: "var(--highlight-text)",
      padding: "0 2px",
      borderRadius: "4px",
    };

    return (
      <>
        {parts.map((part, index) => {
          // 检查当前部分是否匹配关键词（不区分大小写）
          if (part.toLowerCase() === trimmedKeyword.toLowerCase()) {
            return (
              <span
                key={index}
                style={{
                  ...defaultHighlightStyle,
                  ...highlightStyle,
                }}
              >
                {part}
              </span>
            );
          }
          return <React.Fragment key={index}>{part}</React.Fragment>;
        })}
      </>
    );
  },
);

HighlightText.displayName = "HighlightText";
