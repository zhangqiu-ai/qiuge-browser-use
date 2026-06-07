import { useEffect, useState } from "react";
import { Card, Select, Typography, message } from "antd";
import { SnippetsOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { TaskTemplate } from "../../../../api/slice/task-template/types";
import { getJobTaskTemplates } from "../utils/templateInitializer";
import { matchSearchValues } from "../../../../../shared/search";
import { HighlightText } from "../../../../components/HighlightText";

const { Option } = Select;
const { Text } = Typography;

interface TemplateSelectorProps {
  form: any;
  editingRecord: any | null;
  onTemplateApplied?: (template: TaskTemplate) => void;
  onTemplateCleared?: () => void;
  simpleMode?: boolean;
  visible?: boolean; // 当弹窗可见时重新加载模板
  onTemplateSelected?: (template: TaskTemplate | null) => void; // 新增：模板选择回调
}

export const TemplateSelector = ({
  form,
  editingRecord,
  onTemplateApplied,
  onTemplateCleared,
  simpleMode = false,
  visible,
  onTemplateSelected,
}: TemplateSelectorProps) => {
  const [selectedTemplate, setSelectedTemplate] = useState<TaskTemplate | null>(
    null,
  );
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [templateSearchText, setTemplateSearchText] = useState("");

  // 加载模板数据
  // 当弹窗可见且是新建任务时，重新加载模板以获取最新数据
  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const templates = await getJobTaskTemplates();
        setTemplates(templates);
      } catch (error) {
        console.error("加载模板失败:", error);
      }
    };
    // 如果提供了 visible prop，则在其变为 true 时加载
    // 否则在组件挂载时加载
    if (visible === undefined || visible) {
      loadTemplates();
      // 每次打开时清除之前选择的模板
      setSelectedTemplate(null);
      setTemplateSearchText("");
    }
  }, [visible]);

  // 应用模板到表单
  const applyTemplate = (template: TaskTemplate) => {
    const data = template.template_data || {};
    const templateData: any = {};

    // 只应用模板中非空的字段
    if (data.title) templateData.title = data.title;
    if (data.task_content) templateData.task_content = data.task_content;
    if (data.priority) templateData.priority = data.priority;
    if (data.notes) templateData.notes = data.notes;
    if (data.status) templateData.status = data.status;
    if (data.product_update_status)
      templateData.product_update_status = data.product_update_status;
    if (data.drawing_upload_status)
      templateData.drawing_upload_status = data.drawing_upload_status;

    // 设置默认的接手时间
    templateData.accepted_at = dayjs();

    form.setFieldsValue(templateData);
    setSelectedTemplate(template);
    message.success(`已应用模板：${template.name}`);
    onTemplateApplied?.(template);
    onTemplateSelected?.(template); // 通知父组件模板已选择
  };

  // 清除模板
  const clearTemplate = () => {
    setSelectedTemplate(null);
    message.info("已清除模板");
    onTemplateCleared?.();
    onTemplateSelected?.(null); // 通知父组件模板已清除
  };

  // 自定义模板搜索过滤函数
  // 支持搜索模板名称、描述、分类、任务标题、任务内容等字段
  const filterTemplate = (input: string, option: any) => {
    if (!input) return true;

    const searchText = input.trim();
    const template = templates.find((t) => t.id === option?.value);

    if (!template) return false;
    return matchSearchValues(
      [
        { value: template.name || "", weight: 2 },
        { value: template.description || "" },
        { value: template.category || "" },
        { value: template.template_data?.title || "" },
        { value: template.template_data?.task_content || "" },
        { value: template.template_data?.priority || "" },
      ],
      searchText,
    ).matched;
  };

  // 仅在新建任务时显示
  if (editingRecord) {
    return null;
  }

  return (
    <Card
      size="small"
      style={{
        marginBottom: 20,
        backgroundColor: "#f8f9fa",
        border: "1px solid #e3e6f0",
        borderRadius: "8px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      }}
    >
      <div style={{ marginBottom: 12 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 8,
          }}
        >
          <SnippetsOutlined style={{ color: "#1890ff", fontSize: "16px" }} />
          <Text strong style={{ fontSize: "14px", color: "#2c3e50" }}>
            选择任务模板
          </Text>
        </div>
      </div>

      <Select
        placeholder="输入关键词搜索模板"
        style={{ width: "100%" }}
        allowClear
        showSearch
        value={selectedTemplate?.id}
        filterOption={filterTemplate}
        onSearch={setTemplateSearchText}
        onChange={(templateId) => {
          if (templateId) {
            const template = templates.find((t) => t.id === templateId);
            if (template) {
              applyTemplate(template);
            }
          } else {
            clearTemplate();
          }
        }}
        size="middle"
        dropdownStyle={{
          minWidth: simpleMode ? "400px" : "450px",
          maxWidth: simpleMode ? "500px" : "550px",
        }}
        optionLabelProp="label"
        popupRender={
          !simpleMode
            ? (menu) => (
                <div>
                  {menu}
                  <div
                    style={{
                      padding: "8px 12px",
                      borderTop: "1px solid #f0f0f0",
                      backgroundColor: "#fafafa",
                    }}
                  >
                    <Text
                      type="secondary"
                      style={{ fontSize: "12px", lineHeight: "1.4" }}
                    >
                      💡 选择模板将自动填充相关字段，您可以随时修改
                    </Text>
                  </div>
                </div>
              )
            : undefined
        }
      >
        {templates.map((template) => (
          <Option key={template.id} value={template.id} label={template.name}>
            <div style={{ padding: "6px 0", lineHeight: "1.4" }}>
              <div
                style={{
                  fontWeight: 500,
                  fontSize: "13px",
                  marginBottom: "4px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                <HighlightText
                  text={template.name}
                  keyword={templateSearchText}
                />
              </div>
              <div
                style={{
                  fontSize: "11px",
                  color: "#666",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  maxWidth: "100%",
                }}
              >
                <span
                  style={{
                    display: "inline-block",
                    backgroundColor: "#f0f2f5",
                    padding: "2px 6px",
                    borderRadius: "3px",
                    marginRight: "6px",
                    fontSize: "10px",
                  }}
                >
                  <HighlightText
                    text={template.category || ""}
                    keyword={templateSearchText}
                  />
                </span>
                {template.description && (
                  <span title={template.description}>
                    <HighlightText
                      text={template.description}
                      keyword={templateSearchText}
                    />
                  </span>
                )}
              </div>
            </div>
          </Option>
        ))}
      </Select>
    </Card>
  );
};
