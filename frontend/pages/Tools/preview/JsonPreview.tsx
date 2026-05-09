import { useMemo, useState, type ReactNode } from "react";
import { SearchOutlined } from "@ant-design/icons";
import { CodePreview } from "./CodePreview";

type JsonPreviewProps = {
  text: string;
  parsed: unknown | null;
  isTruncated: boolean;
  labels: {
    tree: string;
    code: string;
    searchPlaceholder: string;
    truncated: string;
    empty: string;
  };
};

const highlightMatch = (value: string, query: string) => {
  if (!query) {
    return value;
  }

  const lowerValue = value.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const index = lowerValue.indexOf(lowerQuery);
  if (index === -1) {
    return value;
  }

  return (
    <>
      {value.slice(0, index)}
      <mark className="tools-proto-highlight">
        {value.slice(index, index + query.length)}
      </mark>
      {value.slice(index + query.length)}
    </>
  );
};

const matchesJsonQuery = (value: unknown, query: string): boolean => {
  if (!query) {
    return true;
  }

  const normalizedQuery = query.toLowerCase();
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "string") {
    return value.toLowerCase().includes(normalizedQuery);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value).toLowerCase().includes(normalizedQuery);
  }
  if (Array.isArray(value)) {
    return value.some((item) => matchesJsonQuery(item, query));
  }
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).some(
      ([key, nextValue]) =>
        key.toLowerCase().includes(normalizedQuery) ||
        matchesJsonQuery(nextValue, query),
    );
  }
  return false;
};

const renderJsonTree = (
  value: unknown,
  query: string,
  depth = 0,
  nodeKey = "root",
): ReactNode => {
  if (!matchesJsonQuery(value, query)) {
    return null;
  }

  if (Array.isArray(value)) {
    return (
      <div className="tools-proto-preview__json-node" key={nodeKey}>
        <div className="tools-proto-preview__json-line">
          <span className="tools-proto-preview__json-key">
            [{value.length}]
          </span>
        </div>
        <div className="tools-proto-preview__json-children">
          {value.map((item, index) => (
            <div
              key={`${nodeKey}-${index}`}
              className="tools-proto-preview__json-row"
              style={{ paddingLeft: `${depth * 18}px` }}
            >
              <span className="tools-proto-preview__json-key">
                {highlightMatch(String(index), query)}
              </span>
              <span className="tools-proto-preview__json-separator">:</span>
              <div className="tools-proto-preview__json-value">
                {renderJsonTree(item, query, depth + 1, `${nodeKey}-${index}`)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (value && typeof value === "object") {
    return (
      <div className="tools-proto-preview__json-node" key={nodeKey}>
        <div className="tools-proto-preview__json-line">
          <span className="tools-proto-preview__json-key">
            {"{"}
            {Object.keys(value as Record<string, unknown>).length}
            {"}"}
          </span>
        </div>
        <div className="tools-proto-preview__json-children">
          {Object.entries(value as Record<string, unknown>).map(
            ([key, nextValue]): ReactNode => {
              if (
                !key.toLowerCase().includes(query.toLowerCase()) &&
                !matchesJsonQuery(nextValue, query)
              ) {
                return null;
              }

              return (
                <div
                  key={`${nodeKey}-${key}`}
                  className="tools-proto-preview__json-row"
                  style={{ paddingLeft: `${depth * 18}px` }}
                >
                  <span className="tools-proto-preview__json-key">
                    {highlightMatch(key, query)}
                  </span>
                  <span className="tools-proto-preview__json-separator">:</span>
                  <div className="tools-proto-preview__json-value">
                    {renderJsonTree(
                      nextValue,
                      query,
                      depth + 1,
                      `${nodeKey}-${key}`,
                    )}
                  </div>
                </div>
              );
            },
          )}
        </div>
      </div>
    );
  }

  return (
    <span className="tools-proto-preview__json-scalar" key={nodeKey}>
      {highlightMatch(JSON.stringify(value), query)}
    </span>
  );
};

export const JsonPreview = ({
  text,
  parsed,
  isTruncated,
  labels,
}: JsonPreviewProps) => {
  const [mode, setMode] = useState<"tree" | "code">("tree");
  const [query, setQuery] = useState("");

  const hasTreeMode = parsed !== null && !isTruncated;
  const tree = useMemo(
    () => (hasTreeMode ? renderJsonTree(parsed, query) : null),
    [hasTreeMode, parsed, query],
  );

  return (
    <div className="tools-proto-preview__json-shell">
      <div className="tools-proto-preview__json-toolbar">
        <div className="tools-proto-preview__json-modes">
          <button
            type="button"
            className={`tools-proto-preview__sheet-tab ${
              mode === "tree" ? "is-active" : ""
            }`}
            onClick={() => setMode("tree")}
            disabled={!hasTreeMode}
          >
            {labels.tree}
          </button>
          <button
            type="button"
            className={`tools-proto-preview__sheet-tab ${
              mode === "code" ? "is-active" : ""
            }`}
            onClick={() => setMode("code")}
          >
            {labels.code}
          </button>
        </div>
        <label className="tools-proto-preview__json-search">
          <SearchOutlined />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.searchPlaceholder}
          />
        </label>
      </div>
      {isTruncated ? (
        <div className="tools-proto-preview__json-note">{labels.truncated}</div>
      ) : null}
      {mode === "tree" && hasTreeMode ? (
        <div className="tools-proto-preview__json-tree">
          {tree || (
            <div className="tools-proto-preview__json-empty">
              {labels.empty}
            </div>
          )}
        </div>
      ) : (
        <CodePreview code={text} language="json" />
      )}
    </div>
  );
};
