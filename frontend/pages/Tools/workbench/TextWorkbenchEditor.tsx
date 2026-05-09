import { useEffect, useMemo, useRef, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";
import MarkdownIt from "markdown-it";
import * as monaco from "monaco-editor";
import cssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import tsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";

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

loader.config({ monaco });

globalThis.MonacoEnvironment = {
  getWorker: (_workerId: string, label: string) => {
    if (label === "json") return new jsonWorker();
    if (label === "css" || label === "scss" || label === "less") {
      return new cssWorker();
    }
    if (label === "html" || label === "handlebars" || label === "razor") {
      return new htmlWorker();
    }
    if (label === "typescript" || label === "javascript") {
      return new tsWorker();
    }
    return new editorWorker();
  },
};

export const TextWorkbenchEditor = ({
  value,
  language,
  editorType,
  readOnly,
  onChange,
  labels,
}: TextWorkbenchEditorProps) => {
  const editorReadyRef = useRef(false);
  const [markdownMode, setMarkdownMode] = useState<
    "source" | "preview" | "split"
  >(editorType === "markdown" ? "split" : "source");
  const [useFallbackEditor, setUseFallbackEditor] = useState(false);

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

  useEffect(() => {
    if (!shouldShowEditor) return undefined;
    editorReadyRef.current = false;
    setUseFallbackEditor(false);
    const fallbackTimer = window.setTimeout(() => {
      if (!editorReadyRef.current) {
        setUseFallbackEditor(true);
      }
    }, 6000);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
  }, [editorType, language, shouldShowEditor]);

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
            {useFallbackEditor ? (
              <textarea
                className="tools-workbench-editor__textarea"
                value={value}
                readOnly={readOnly}
                spellCheck={false}
                onChange={(event) => onChange(event.target.value)}
              />
            ) : (
              <Editor
                height="100%"
                language={
                  language ||
                  (editorType === "markdown" ? "markdown" : "plaintext")
                }
                value={value}
                loading={null}
                onMount={() => {
                  editorReadyRef.current = true;
                }}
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
            )}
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
