import { useMemo } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

type CodePreviewProps = {
  code: string;
  language?: string;
};

const isDarkTheme = () =>
  typeof document !== "undefined" &&
  document.documentElement.getAttribute("data-theme") === "dark";

export const CodePreview = ({ code, language }: CodePreviewProps) => {
  const syntaxStyle = useMemo(() => {
    const baseStyle = isDarkTheme() ? oneDark : oneLight;
    return {
      ...baseStyle,
      'pre[class*="language-"]': {
        ...(baseStyle['pre[class*="language-"]'] || {}),
        margin: 0,
        background: "transparent",
        padding: 0,
      },
      'code[class*="language-"]': {
        ...(baseStyle['code[class*="language-"]'] || {}),
        background: "transparent",
        fontSize: "12px",
        lineHeight: 1.7,
        fontFamily:
          'SFMono-Regular, "SF Mono", "JetBrains Mono", ui-monospace, monospace',
      },
    };
  }, []);

  return (
    <div className="tools-proto-preview__text-shell tools-proto-preview__syntax-shell">
      <SyntaxHighlighter
        language={language || "text"}
        style={syntaxStyle}
        customStyle={{ margin: 0, background: "transparent" }}
        wrapLongLines
        showLineNumbers
        PreTag="div"
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
};
