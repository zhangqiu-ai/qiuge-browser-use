import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import MarkdownIt from "markdown-it";

type TextWorkbenchEditorProps = {
  value: string;
  language?: string;
  editorType: "text" | "code" | "json" | "markdown";
  readOnly?: boolean;
  onChange: (value: string) => void;
  labels: {
    source: string;
    preview: string;
    split: string;
  };
};

const markdownRenderer = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
});

export const TextWorkbenchEditor = ({
  value,
  language,
  editorType,
  readOnly,
  onChange,
  labels,
}: TextWorkbenchEditorProps) => {
  const [markdownMode, setMarkdownMode] = useState<
    "source" | "preview" | "split"
  >(editorType === "markdown" ? "split" : "source");

  const renderedMarkdown = useMemo(
    () =>
      editorType === "markdown" ? markdownRenderer.render(value || "") : "",
    [editorType, value],
  );

  const shouldShowEditor =
    editorType !== "markdown" ||
    markdownMode === "source" ||
    markdownMode === "split";
  const shouldShowMarkdown =
    editorType === "markdown" &&
    (markdownMode === "preview" || markdownMode === "split");

  return (
    <div className="tools-workbench-editor tools-workbench-editor--text">
      {editorType === "markdown" ? (
        <div className="tools-workbench-editor__segmented">
          {(["source", "split", "preview"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={markdownMode === mode ? "is-active" : ""}
              onClick={() => setMarkdownMode(mode)}
            >
              {labels[mode]}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className={`tools-workbench-editor__text-grid ${
          shouldShowEditor && shouldShowMarkdown ? "is-split" : ""
        }`}
      >
        {shouldShowEditor ? (
          <div className="tools-workbench-editor__monaco">
            <Editor
              height="100%"
              language={
                language ||
                (editorType === "markdown" ? "markdown" : "plaintext")
              }
              value={value}
              onChange={(nextValue) => onChange(nextValue || "")}
              options={{
                readOnly,
                minimap: { enabled: false },
                fontSize: 13,
                lineHeight: 21,
                scrollBeyondLastLine: false,
                smoothScrolling: true,
                wordWrap: "on",
                automaticLayout: true,
                tabSize: 2,
              }}
            />
          </div>
        ) : null}

        {shouldShowMarkdown ? (
          <div
            className="tools-workbench-editor__markdown tools-proto-scrollable"
            dangerouslySetInnerHTML={{ __html: renderedMarkdown }}
          />
        ) : null}
      </div>
    </div>
  );
};
