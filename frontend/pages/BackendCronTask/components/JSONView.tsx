import { useMemo } from "react";
import { Alert, message } from "@/components/ui/antCompat";
import { CopyOutlined } from "@/components/ui/antIconsCompat";

interface JSONViewProps {
  data: Record<string, any>;
  isDarkMode: boolean;
}

const JSONView = ({ data, isDarkMode }: JSONViewProps) => {
  const formattedJSON = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2);
    } catch (e) {
      console.error("Error formatting JSON:", e);
      return "{}";
    }
  }, [data]);

  const copyToClipboard = () => {
    navigator.clipboard
      .writeText(formattedJSON)
      .then(() => {
        message.success("Copied to clipboard");
      })
      .catch((err) => {
        console.error("Failed to copy:", err);
        message.error("Failed to copy to clipboard");
      });
  };

  if (!data || Object.keys(data).length === 0) {
    return (
      <Alert
        type="info"
        message="No parameters available"
        className={
          isDarkMode ? "bg-gray-700 border-gray-600 text-gray-200" : ""
        }
      />
    );
  }

  return (
    <div className="relative">
      <button
        onClick={copyToClipboard}
        className={`absolute right-2 top-2 p-2 rounded-full transition-all ${
          isDarkMode
            ? "bg-gray-700 hover:bg-gray-600 text-gray-300"
            : "bg-gray-100 hover:bg-gray-200 text-gray-600"
        }`}
        aria-label="Copy JSON"
        title="Copy JSON"
      >
        <CopyOutlined />
      </button>
      <pre
        className={`p-4 rounded-lg overflow-auto max-h-96 text-sm font-mono ${
          isDarkMode
            ? "bg-gray-900 text-gray-300 border border-gray-700"
            : "bg-gray-50 text-gray-800 border border-gray-200"
        }`}
      >
        <code>{formattedJSON}</code>
      </pre>
    </div>
  );
};

export default JSONView;
