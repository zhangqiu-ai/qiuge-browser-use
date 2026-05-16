import { useState } from "react";
import {
  Form,
  Input,
  Button,
  Checkbox,
  Card,
  Typography,
  Divider,
  Space,
} from "antd";
import {
  LockOutlined,
  LoginOutlined,
  UserOutlined,
  SettingOutlined,
  DisconnectOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../../stores";
import { UserLoginRequest } from "../../../api/slice/auth/types";
import { BackendServerSettings } from "./BackendServerSettings";

const { Title, Text } = Typography;

interface LoginFormProps {
  onSwitchToRegister: () => void;
  onSwitchToForgotPassword: () => void;
}

export const LoginForm = ({
  onSwitchToRegister,
  onSwitchToForgotPassword,
}: LoginFormProps) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [offlineLoading, setOfflineLoading] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);

  const login = useAuthStore((state) => state.login);
  const loginOffline = useAuthStore((state) => state.loginOffline);

  const onFinish = async (values: UserLoginRequest) => {
    setLoading(true);
    try {
      await login({
        username: values.username.trim(),
        password: values.password,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOfflineLogin = async () => {
    setOfflineLoading(true);
    try {
      await loginOffline();
    } finally {
      setOfflineLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto">
      <Card
        variant="borderless"
        className="shadow-xl rounded-lg overflow-hidden backdrop-blur-md bg-white/90"
        styles={{ body: { padding: "30px" } }}
      >
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="bg-blue-500 text-white rounded-full p-4 shadow-lg">
              <LoginOutlined style={{ fontSize: "28px" }} />
            </div>
          </div>
          <Title level={2} className="m-0">
            欢迎登录
          </Title>
          <Text type="secondary">使用平台账号邮箱登录</Text>
        </div>

        <Form
          form={form}
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          size="large"
          layout="vertical"
        >
          <Form.Item
            name="username"
            rules={[
              { required: true, message: "请输入邮箱!" },
              { type: "email", message: "请输入有效的邮箱地址!" },
            ]}
          >
            <Input
              prefix={
                <UserOutlined className="site-form-item-icon text-gray-400" />
              }
              placeholder="平台账号邮箱"
              autoComplete="email"
              className="rounded-lg py-2"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: "请输入密码!" }]}
          >
            <Input.Password
              prefix={
                <LockOutlined className="site-form-item-icon text-gray-400" />
              }
              placeholder="密码"
              autoComplete="current-password"
              className="rounded-lg py-2"
            />
          </Form.Item>

          <Form.Item>
            <div className="flex justify-between items-center">
              <Form.Item name="remember" valuePropName="checked" noStyle>
                <Checkbox>记住我</Checkbox>
              </Form.Item>

              <Button
                type="link"
                onClick={onSwitchToForgotPassword}
                className="p-0"
              >
                忘记密码?
              </Button>
            </div>
          </Form.Item>

          <Form.Item className="mb-3">
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              className="w-full h-12 rounded-lg text-lg font-medium"
            >
              <Space>
                <LoginOutlined />
                登录
              </Space>
            </Button>
          </Form.Item>
        </Form>

        <Button
          block
          size="large"
          icon={<DisconnectOutlined />}
          loading={offlineLoading}
          onClick={handleOfflineLogin}
          className="h-11 rounded-lg"
        >
          离线使用
        </Button>
        <Text type="secondary" className="mt-2 block text-center text-xs">
          {t("auth.offlineLicenseHint")}
        </Text>

        <Divider>
          <Text type="secondary">或者</Text>
        </Divider>

        <div className="text-center space-y-3">
          <div>
            <Text type="secondary" className="mr-2">
              还没有账号?
            </Text>
            <Button type="link" onClick={onSwitchToRegister} className="p-0">
              立即注册
            </Button>
          </div>

          <Divider className="my-2" />

          <div>
            <Button
              type="link"
              icon={<SettingOutlined />}
              onClick={() => setShowServerSettings(true)}
              className="p-0 text-gray-500"
              size="small"
            >
              工作台管理
            </Button>
          </div>
        </div>
      </Card>

      <BackendServerSettings
        visible={showServerSettings}
        onClose={() => setShowServerSettings(false)}
      />
    </div>
  );
};
