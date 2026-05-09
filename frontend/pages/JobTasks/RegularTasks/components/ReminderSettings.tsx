import { useState, useEffect, memo, useCallback } from "react";
import {
  Form,
  InputNumber,
  Switch,
  Button,
  Space,
  message,
  Typography,
  Divider,
  Card,
  Row,
  Col,
  Tooltip,
} from "antd";
import {
  BellOutlined,
  ClockCircleOutlined,
  NotificationOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import {
  useReminderSettingsStore,
  type ReminderSettingsData,
  DEFAULT_REMINDER_SETTINGS,
} from "../../../../stores/slice/useReminderSettingsStore";

const { Text } = Typography;

interface ReminderSettingsProps {
  embedded?: boolean;
}

export const ReminderSettings = memo(
  ({ embedded = false }: ReminderSettingsProps) => {
    const [form] = Form.useForm<ReminderSettingsData>();
    const [saveLoading, setSaveLoading] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    // 使用全局store
    const settings = useReminderSettingsStore((state) => state.settings);
    const loading = useReminderSettingsStore((state) => state.loading);
    const saveSettings = useReminderSettingsStore(
      (state) => state.saveSettings,
    );
    const resetSettings = useReminderSettingsStore(
      (state) => state.resetSettings,
    );

    useEffect(() => {
      if (!loading && settings) {
        form.setFieldsValue(settings);
      }
    }, [settings, loading, form]);

    const handleSave = useCallback(async () => {
      try {
        setSaveLoading(true);
        const values = await form.validateFields();

        console.log("[ReminderSettings] 表单值:", values);

        // 验证逻辑
        if (values.urgentDays >= values.approachingDays) {
          message.error("紧急提醒天数必须小于临近提醒天数");
          return;
        }

        if (values.checkIntervalMinutes < 1) {
          message.error("检查周期不能小于 1 分钟");
          return;
        }

        console.log("[ReminderSettings] 开始保存设置...");
        const success = await saveSettings(values);
        if (success) {
          message.success("提醒设置已保存");
          setHasChanges(false);
          console.log("[ReminderSettings] 保存成功");
        } else {
          message.error("保存失败，请重试");
          console.error("[ReminderSettings] 保存失败");
        }
      } catch (error) {
        console.error("[ReminderSettings] 保存过程出错:", error);
        message.error("保存失败，请重试");
      } finally {
        setSaveLoading(false);
      }
    }, [form, saveSettings]);

    const handleReset = useCallback(() => {
      resetSettings();
      form.setFieldsValue(DEFAULT_REMINDER_SETTINGS);
      setHasChanges(true);
      message.success("已恢复默认设置");
    }, [form, resetSettings]);

    const handleValuesChange = useCallback(() => {
      setHasChanges(true);
    }, []);

    return (
      <div style={{ padding: embedded ? "0" : "24px" }}>
        <Form
          form={form}
          layout="vertical"
          onValuesChange={handleValuesChange}
          initialValues={settings}
        >
          {/* 检查周期设置 */}
          <Card
            size="small"
            title={
              <Space>
                <ClockCircleOutlined style={{ color: "#1677ff" }} />
                <Text strong>检查周期设置</Text>
              </Space>
            }
            style={{ marginBottom: 16 }}
          >
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Form.Item
                  name="checkIntervalMinutes"
                  label={
                    <Space>
                      <span>定时检查周期</span>
                      <Tooltip title="系统会按照此周期定期检查任务到期情况">
                        <InfoCircleOutlined style={{ color: "#8c8c8c" }} />
                      </Tooltip>
                    </Space>
                  }
                  rules={[
                    { required: true, message: "请输入检查周期" },
                    {
                      type: "number",
                      min: 1,
                      max: 1440,
                      message: "检查周期必须在 1-1440 分钟之间",
                    },
                  ]}
                >
                  <InputNumber
                    min={1}
                    max={1440}
                    placeholder="30"
                    addonAfter="分钟"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  建议设置为 15-60
                  分钟之间。较短的周期会更及时但会增加系统负担。
                </Text>
              </Col>
            </Row>
          </Card>

          {/* 弹窗提醒设置 */}
          <Card
            size="small"
            title={
              <Space>
                <NotificationOutlined style={{ color: "#52c41a" }} />
                <Text strong>弹窗提醒设置</Text>
              </Space>
            }
            style={{ marginBottom: 16 }}
          >
            <Row gutter={[16, 16]}>
              <Col span={8}>
                <Form.Item
                  name="enablePopupReminder"
                  label="启用弹窗提醒"
                  valuePropName="checked"
                >
                  <Switch
                    checkedChildren="开启"
                    unCheckedChildren="关闭"
                    style={{ width: 60 }}
                  />
                </Form.Item>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  开启后将在任务到期时弹出桌面通知窗口
                </Text>
              </Col>

              <Col span={8}>
                <Form.Item
                  name="popupAutoCloseSeconds"
                  label={
                    <Space>
                      <span>自动关闭时间</span>
                      <Tooltip title="设置为 0 表示永不自动关闭，需要手动关闭">
                        <InfoCircleOutlined style={{ color: "#8c8c8c" }} />
                      </Tooltip>
                    </Space>
                  }
                  rules={[
                    {
                      type: "number",
                      min: 0,
                      max: 3600,
                      message: "关闭时间必须在 0-3600 秒之间",
                    },
                  ]}
                >
                  <InputNumber
                    min={0}
                    max={3600}
                    placeholder="0"
                    addonAfter="秒"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  0 = 永不关闭（需手动关闭）
                </Text>
              </Col>

              <Col span={8}>
                <Form.Item
                  name="enableSoundAlert"
                  label="声音提醒"
                  valuePropName="checked"
                >
                  <Switch
                    checkedChildren="开启"
                    unCheckedChildren="关闭"
                    style={{ width: 60 }}
                  />
                </Form.Item>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  弹窗时播放提示音
                </Text>
              </Col>
            </Row>
          </Card>

          {/* 提醒时机设置 */}
          <Card
            size="small"
            title={
              <Space>
                <BellOutlined style={{ color: "#faad14" }} />
                <Text strong>提醒时机设置</Text>
              </Space>
            }
            style={{ marginBottom: 16 }}
          >
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Form.Item
                  name="approachingDays"
                  label={
                    <Space>
                      <span>临近提醒天数</span>
                      <Tooltip title="距离截止日期多少天时开始提醒">
                        <InfoCircleOutlined style={{ color: "#8c8c8c" }} />
                      </Tooltip>
                    </Space>
                  }
                  rules={[
                    { required: true, message: "请输入临近提醒天数" },
                    {
                      type: "number",
                      min: 1,
                      max: 30,
                      message: "临近提醒天数必须在 1-30 天之间",
                    },
                  ]}
                >
                  <InputNumber
                    min={1}
                    max={30}
                    placeholder="3"
                    addonAfter="天"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  任务进入"临近"状态的天数阈值
                </Text>
              </Col>

              <Col span={12}>
                <Form.Item
                  name="urgentDays"
                  label={
                    <Space>
                      <span>紧急提醒天数</span>
                      <Tooltip title="距离截止日期多少天时标记为紧急">
                        <InfoCircleOutlined style={{ color: "#8c8c8c" }} />
                      </Tooltip>
                    </Space>
                  }
                  rules={[
                    { required: true, message: "请输入紧急提醒天数" },
                    {
                      type: "number",
                      min: 0,
                      max: 29,
                      message: "紧急提醒天数必须在 0-29 天之间",
                    },
                  ]}
                >
                  <InputNumber
                    min={0}
                    max={29}
                    placeholder="1"
                    addonAfter="天"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  任务进入"紧急"状态的天数阈值（必须小于临近天数）
                </Text>
              </Col>
            </Row>
          </Card>

          <Divider />

          {/* 操作按钮 */}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <Button onClick={handleReset}>恢复默认</Button>
            <Space>
              <Text
                type="secondary"
                style={{ fontSize: 12, fontStyle: "italic" }}
              >
                {hasChanges ? "有未保存的更改" : ""}
              </Text>
              <Button
                type="primary"
                onClick={handleSave}
                loading={saveLoading}
                disabled={!hasChanges}
              >
                保存设置
              </Button>
            </Space>
          </div>
        </Form>
      </div>
    );
  },
);

ReminderSettings.displayName = "ReminderSettings";
