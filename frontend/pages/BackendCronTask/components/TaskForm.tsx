import { useState, useEffect } from "react";
import {
  Form,
  Input,
  Select,
  Button,
  Space,
  Spin,
  Radio,
  Divider,
  Typography,
  Alert,
  Tag,
  message,
  Empty,
} from "@/components/ui/antCompat";
import { useTranslation } from "react-i18next";
import type {
  APSchedulerTask,
  APSchedulerTaskCreateRequest,
  APSchedulerStrategyConfigResponse,
  TaskStatus,
} from "../../../api/slice/cronTask/types";
import {
  SaveOutlined,
  CloseOutlined,
  FieldTimeOutlined,
  TagsOutlined,
} from "@/components/ui/antIconsCompat";

const { TextArea } = Input;
const { Title } = Typography;
const { Option } = Select;

interface TaskFormProps {
  task: APSchedulerTask | null;
  onSave: (values: APSchedulerTaskCreateRequest) => Promise<void>;
  strategyConfigs: APSchedulerStrategyConfigResponse[];
  isDarkMode: boolean;
  form: any;
}

const TaskForm = ({
  task,
  onSave,
  strategyConfigs,
  isDarkMode,
  form,
}: TaskFormProps) => {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);

  // 表单初始值
  useEffect(() => {
    if (task) {
      form.setFieldsValue({
        task_number: task.task_number,
        name: task.name,
        task_tags: task.task_tags,
        description: task.description,
        periodicity: task.periodicity,
        parameters: JSON.stringify(task.parameters, null, 2),
        status: task.status,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        status: "paused" as TaskStatus,
      });
    }
  }, [task, form]);

  // 处理提交
  const handleSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      // 解析参数 JSON
      let parsedParameters = {};
      try {
        parsedParameters = JSON.parse(values.parameters || "{}");
      } catch (e) {
        console.error("Invalid JSON parameters:", e);
        message.error(t("backendCronTask.invalidJSONFormat"));
        setSubmitting(false);
        return;
      }

      // 创建提交数据
      const submitData: APSchedulerTaskCreateRequest = {
        ...values,
        parameters: parsedParameters,
      };

      // 提交表单
      await onSave(submitData);
      form.resetFields();
    } catch (error) {
      console.error("Form submission error:", error);
    } finally {
      setSubmitting(false);
    }
  };

  // 周期性选项
  const periodicityOptions = [
    {
      label: t("backendCronTask.everyMinute"),
      value: "* * * * *",
    },
    {
      label: t("backendCronTask.everyFiveMinutes"),
      value: "*/5 * * * *",
    },
    {
      label: t("backendCronTask.everyHour"),
      value: "0 * * * *",
    },
    {
      label: t("backendCronTask.everyDay"),
      value: "0 0 * * *",
    },
    {
      label: t("backendCronTask.everyMonday"),
      value: "0 0 * * 1",
    },
    {
      label: t("backendCronTask.firstDayOfMonth"),
      value: "0 0 1 * *",
    },
    {
      label: t("backendCronTask.custom"),
      value: "custom",
    },
  ];

  return (
    <Spin spinning={submitting}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        requiredMark="optional"
        className={isDarkMode ? "text-white" : ""}
        initialValues={{
          status: "paused",
        }}
      >
        <div className="mb-6">
          <Title level={5} className={isDarkMode ? "text-white mb-2" : "mb-2"}>
            {t("backendCronTask.basicInformation")}
          </Title>
          <Divider className={isDarkMode ? "border-gray-700 my-3" : "my-3"} />
        </div>

        <Form.Item
          name="name"
          label={t("backendCronTask.taskName")}
          rules={[
            {
              required: true,
              message: t("backendCronTask.pleaseEnterTaskName"),
            },
          ]}
        >
          <Input
            placeholder={t("backendCronTask.enterTaskName")}
            maxLength={100}
            showCount
            className={
              isDarkMode ? "bg-gray-800 border-gray-600 text-white" : ""
            }
          />
        </Form.Item>

        <Form.Item
          name="task_number"
          label={t("backendCronTask.taskNumber")}
          rules={[
            {
              required: true,
              message: t("backendCronTask.pleaseSelectTaskNumber"),
            },
          ]}
        >
          <Select
            placeholder={t("backendCronTask.selectTaskNumber")}
            className={isDarkMode ? "ant-select-dark" : ""}
            notFoundContent={
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("backendCronTask.noTasksFound")}
              />
            }
          >
            {strategyConfigs.map((config) => (
              <Option key={config.id} value={config.id}>
                {config.name}
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="task_tags"
          label={t("backendCronTask.tags")}
          rules={[
            { required: true, message: t("backendCronTask.pleaseEnterTags") },
          ]}
          tooltip={t("backendCronTask.tagsTooltip")}
        >
          <Input
            placeholder={t("backendCronTask.enterTagsSeparatedByCommas")}
            prefix={<TagsOutlined />}
            className={
              isDarkMode ? "bg-gray-800 border-gray-600 text-white" : ""
            }
          />
        </Form.Item>

        <Form.Item name="description" label={t("backendCronTask.description")}>
          <TextArea
            placeholder={t("backendCronTask.enterDescription")}
            rows={4}
            showCount
            maxLength={500}
            className={
              isDarkMode ? "bg-gray-800 border-gray-600 text-white" : ""
            }
          />
        </Form.Item>

        <div className="mb-6 mt-8">
          <Title level={5} className={isDarkMode ? "text-white mb-2" : "mb-2"}>
            {t("backendCronTask.taskSettings")}
          </Title>
          <Divider className={isDarkMode ? "border-gray-700 my-3" : "my-3"} />
        </div>

        <Form.Item
          name="periodicity"
          label={t("backendCronTask.periodicity")}
          rules={[
            {
              required: true,
              message: t("backendCronTask.pleaseSelectPeriodicity"),
            },
          ]}
          tooltip={t("backendCronTask.periodicityTooltip")}
        >
          <Select
            placeholder={t("backendCronTask.selectPeriodicity")}
            className={isDarkMode ? "ant-select-dark" : ""}
          >
            {periodicityOptions.map((option) => (
              <Option key={option.value} value={option.value}>
                {option.label}{" "}
                {option.value !== "custom" && (
                  <Tag color="blue">{option.value}</Tag>
                )}
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          noStyle
          shouldUpdate={(prevValues, currentValues) =>
            prevValues.periodicity !== currentValues.periodicity
          }
        >
          {({ getFieldValue }) =>
            getFieldValue("periodicity") === "custom" ? (
              <Form.Item
                name="custom_periodicity"
                label={t("backendCronTask.customCronExpression")}
                rules={[
                  {
                    required: true,
                    message: t("backendCronTask.pleaseEnterCronExpression"),
                  },
                  {
                    pattern:
                      /^(\*|([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])|\*\/([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])) (\*|([0-9]|1[0-9]|2[0-3])|\*\/([0-9]|1[0-9]|2[0-3])) (\*|([1-9]|1[0-9]|2[0-9]|3[0-1])|\*\/([1-9]|1[0-9]|2[0-9]|3[0-1])) (\*|([1-9]|1[0-2])|\*\/([1-9]|1[0-2])) (\*|([0-6])|\*\/([0-6]))$/,
                    message: t("backendCronTask.invalidCronExpression"),
                  },
                ]}
              >
                <Input
                  placeholder="* * * * *"
                  prefix={<FieldTimeOutlined />}
                  className={
                    isDarkMode ? "bg-gray-800 border-gray-600 text-white" : ""
                  }
                />
              </Form.Item>
            ) : null
          }
        </Form.Item>

        <Form.Item
          name="status"
          label={t("backendCronTask.initialStatus")}
          rules={[
            {
              required: true,
              message: t("backendCronTask.pleaseSelectStatus"),
            },
          ]}
        >
          <Radio.Group optionType="button">
            <Radio value="paused">{t("backendCronTask.paused")}</Radio>
            <Radio value="running">{t("backendCronTask.running")}</Radio>
          </Radio.Group>
        </Form.Item>

        <div className="mb-6 mt-8">
          <Title level={5} className={isDarkMode ? "text-white mb-2" : "mb-2"}>
            {t("backendCronTask.parameters")}
          </Title>
          <Divider className={isDarkMode ? "border-gray-700 my-3" : "my-3"} />
        </div>

        <Form.Item
          name="parameters"
          label={t("backendCronTask.jsonParameters")}
          rules={[
            {
              validator: async (_, value) => {
                if (!value) return Promise.resolve();
                try {
                  JSON.parse(value);
                  return Promise.resolve();
                } catch (e) {
                  return Promise.reject(new Error(t("invalidJSONFormat")));
                }
              },
            },
          ]}
          tooltip={t("backendCronTask.parametersTooltip")}
        >
          <TextArea
            placeholder='{"key": "value"}'
            rows={8}
            className={`font-mono ${isDarkMode ? "bg-gray-800 border-gray-600 text-white" : ""}`}
          />
        </Form.Item>

        <Alert
          message={t("backendCronTask.parametersNote")}
          description={t("backendCronTask.parametersDescription")}
          type="info"
          showIcon
          className={`mb-8 ${isDarkMode ? "bg-gray-700 border-gray-600 text-white" : ""}`}
        />

        <Form.Item className="mb-0">
          <Space>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={submitting}
            >
              {task
                ? t("backendCronTask.saveChanges")
                : t("backendCronTask.createTask")}
            </Button>
            <Button
              icon={<CloseOutlined />}
              onClick={() => form.resetFields()}
              className={isDarkMode ? "border-gray-600 text-gray-300" : ""}
            >
              {t("backendCronTask.resetForm")}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Spin>
  );
};

export default TaskForm;
