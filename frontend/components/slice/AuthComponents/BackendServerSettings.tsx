import { useState, useEffect } from "react";
import {
  Modal,
  Form,
  Input,
  Button,
  Space,
  Typography,
  Card,
  Alert,
  Divider,
} from "antd";
import {
  SaveOutlined,
  ClearOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { useBackendServerStore } from "../../../stores";
import config from "../../../../config";
import { myAxios } from "../../../common/utils";
import { sysIpc } from "../../../ipc/sysIpc";

const { Text } = Typography;

interface BackendServerSettingsProps {
  visible: boolean;
  onClose: () => void;
}

interface ServerFormData {
  ip: string;
  port: string;
}

export const BackendServerSettings = ({
  visible,
  onClose,
}: BackendServerSettingsProps) => {
  const [form] = Form.useForm<ServerFormData>();
  const [loading, setLoading] = useState(false);
  const [localIPs, setLocalIPs] = useState<string[]>([]);
  const [testResult, setTestResult] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  const {
    customBackendIp,
    customBackendPort,
    setCustomBackendIp,
    clearCustomBackendIp,
    getBackendUrl,
  } = useBackendServerStore();

  // 获取本机IP地址
  useEffect(() => {
    const fetchLocalIPs = async () => {
      try {
        const ips = await sysIpc.getLocalIP();
        setLocalIPs(ips);
      } catch (error) {
        console.error("获取本机IP地址失败:", error);
        setLocalIPs([]);
      }
    };
    if (visible) {
      fetchLocalIPs();
    }
  }, [visible]);

  // 初始化表单数据
  useEffect(() => {
    if (visible) {
      form.setFieldsValue({
        ip: customBackendIp || "",
        port: customBackendPort || "8008",
      });
      setTestResult({ type: null, message: "" });
    }
  }, [visible, customBackendIp, customBackendPort, form]);

  // 测试连接
  const testConnection = async (values: ServerFormData) => {
    setLoading(true);
    setTestResult({ type: null, message: "" });

    try {
      const testUrl = `http://${values.ip}:${values.port}${config.apiPaths.system.getSystemHealth}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await myAxios.get(testUrl, {
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.status === 200) {
        setTestResult({
          type: "success",
          message: "连接成功！后端服务可用。",
        });
      } else {
        setTestResult({
          type: "error",
          message: "连接失败，请检查IP地址和端口是否正确。",
        });
      }
    } catch (error) {
      setTestResult({
        type: "error",
        message: "无法连接到后端服务，请检查网络和服务器状态。",
      });
    } finally {
      setLoading(false);
    }
  };

  // 保存设置
  const handleSave = async (values: ServerFormData) => {
    try {
      setCustomBackendIp(values.ip, values.port);
      setTestResult({
        type: "success",
        message: "后端服务器设置已保存！",
      });
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      setTestResult({
        type: "error",
        message: "保存设置失败，请重试。",
      });
    }
  };

  // 清除设置
  const handleClear = () => {
    Modal.confirm({
      title: "确认清除设置",
      content: "确定要清除自定义后端服务器设置吗？将恢复默认配置。",
      icon: <ExclamationCircleOutlined />,
      onOk: () => {
        clearCustomBackendIp();
        form.resetFields();
        setTestResult({
          type: "success",
          message: "已清除自定义设置，恢复默认配置。",
        });
      },
    });
  };

  return (
    <Modal
      title={
        <Space>
          <SettingOutlined />
          后端服务器设置
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={600}
      destroyOnClose
    >
      <div className="space-y-6">
        {/* 当前配置信息 */}
        <Card size="small" className="bg-gray-50">
          <div className="space-y-2">
            <Text strong>当前后端服务器配置：</Text>
            <div className="pl-4">
              <Text code>{getBackendUrl() || "使用默认配置"}</Text>
            </div>
          </div>
        </Card>

        {/* 本机IP地址信息 */}
        {localIPs.length > 0 && (
          <Card size="small" className="bg-blue-50 border-blue-200">
            <div className="space-y-2">
              <Text strong className="text-blue-700">
                本机IP地址（可点击使用）：
              </Text>
              <div className="flex flex-wrap gap-2 pl-4">
                {localIPs.map((ip) => (
                  <Button
                    key={ip}
                    type="link"
                    size="small"
                    className="p-0 h-auto"
                    onClick={() => {
                      form.setFieldsValue({ ip });
                    }}
                  >
                    <Text code className="text-blue-600 hover:text-blue-800">
                      {ip}
                    </Text>
                  </Button>
                ))}
              </div>
              <Text type="secondary" className="text-xs pl-4">
                提示：如果后端服务器在本机运行，可直接点击上述IP地址
              </Text>
            </div>
          </Card>
        )}

        {/* 设置表单 */}
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          initialValues={{ port: "8008" }}
        >
          <Form.Item
            label="服务器IP地址"
            name="ip"
            rules={[
              { required: true, message: "请输入服务器IP地址" },
              {
                pattern: /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$|^localhost$/,
                message: "请输入有效的IP地址或localhost",
              },
            ]}
          >
            <Input
              placeholder="例如: 192.168.1.100 或 localhost"
              size="large"
              prefix={<SettingOutlined className="text-gray-400" />}
            />
          </Form.Item>

          <Form.Item
            label="端口号"
            name="port"
            rules={[
              { required: true, message: "请输入端口号" },
              {
                pattern: /^[1-9]\d{0,4}$/,
                message: "请输入有效的端口号(1-65535)",
              },
            ]}
          >
            <Input placeholder="例如: 8008" size="large" maxLength={5} />
          </Form.Item>

          {/* 测试结果显示 */}
          {testResult.type && (
            <Alert
              message={testResult.message}
              type={testResult.type}
              showIcon
              icon={
                testResult.type === "success" ? (
                  <CheckCircleOutlined />
                ) : (
                  <ExclamationCircleOutlined />
                )
              }
              className="mb-4"
            />
          )}

          <Divider />

          {/* 操作按钮 */}
          <div className="flex justify-between">
            <Button
              type="default"
              icon={<ClearOutlined />}
              onClick={handleClear}
              disabled={!customBackendIp}
            >
              清除设置
            </Button>

            <Space>
              <Button
                type="default"
                loading={loading}
                onClick={() => {
                  form.validateFields().then(testConnection);
                }}
              >
                测试连接
              </Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                htmlType="submit"
                disabled={testResult.type === "error"}
              >
                保存设置
              </Button>
            </Space>
          </div>
        </Form>

        {/* 说明信息 */}
        <Card size="small" className="bg-blue-50 border-blue-200">
          <div className="space-y-2">
            <Text strong className="text-blue-700">
              使用说明：
            </Text>
            <ul className="text-sm text-blue-600 space-y-1 pl-4">
              <li>• 设置自定义后端服务器IP地址和端口</li>
              <li>• 点击"测试连接"验证服务器是否可用</li>
              <li>• 设置将自动保存到本地存储</li>
              <li>• 清除设置后将恢复默认配置</li>
            </ul>
          </div>
        </Card>
      </div>
    </Modal>
  );
};
