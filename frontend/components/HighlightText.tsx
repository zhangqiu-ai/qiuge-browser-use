import { memo, type CSSProperties } from "react";

import { renderSearchHighlightedText } from "../utils/searchHighlight";

interface HighlightTextProps {
  text: string;
  keyword: string;
  className?: string;
  highlightStyle?: CSSProperties;
}

/**
 * 高亮文本组件
 * 将文本中的关键词进行高亮加粗显示
 */
export const HighlightText = memo(
  ({ text, keyword, className, highlightStyle }: HighlightTextProps) => {
    return (
      <>
        {renderSearchHighlightedText(text, keyword, {
          className,
          highlightStyle,
          markKeyPrefix: "highlight-text",
        })}
      </>
    );
  },
);

HighlightText.displayName = "HighlightText";
