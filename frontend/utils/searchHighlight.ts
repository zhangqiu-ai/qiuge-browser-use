import {
  createElement,
  Fragment,
  type CSSProperties,
  type ReactNode,
} from "react";

import { findSearchHighlightRanges } from "../../shared/search";

export const SEARCH_HIGHLIGHT_CLASS_NAME = "app-search-highlight";

export const renderSearchHighlightedText = (
  text: string,
  keyword: string,
  options: {
    className?: string;
    highlightStyle?: CSSProperties;
    markKeyPrefix?: string;
  } = {},
): ReactNode => {
  if (!keyword || !keyword.trim() || !text) {
    return text;
  }

  const ranges = findSearchHighlightRanges(text, keyword);
  if (ranges.length === 0) {
    return text;
  }

  const className = options.className || SEARCH_HIGHLIGHT_CLASS_NAME;
  const keyPrefix = options.markKeyPrefix || "search-highlight";

  return ranges.flatMap((range, index) => {
    const previousEnd = ranges[index - 1]?.end ?? 0;
    const prefix = text.slice(previousEnd, range.start);
    const matched = text.slice(range.start, range.end);
    const tail =
      index === ranges.length - 1 && range.end < text.length
        ? text.slice(range.end)
        : "";

    return [
      prefix
        ? createElement(Fragment, { key: `${keyPrefix}-text-${index}` }, prefix)
        : null,
      createElement(
        "mark",
        {
          key: `${keyPrefix}-match-${index}`,
          className,
          style: options.highlightStyle,
        },
        matched,
      ),
      tail ? createElement(Fragment, { key: `${keyPrefix}-tail` }, tail) : null,
    ];
  });
};
