import { useState, useEffect } from "react";
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  Divider,
  Space,
  message,
} from "antd";
import {
  UserOutlined,
  LockOutlined,
  MailOutlined,
  SafetyOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { useAuthStore } from "../../../stores";
import { SignupRequest } from "../../../api/slice/auth/types";

const { Title, Text } = Typography;

interface RegisterFormProps {
  onSwitchToLogin: () => void;
}

export const RegisterForm = ({ onSwitchToLogin }: RegisterFormProps) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const requestRegisterCode = useAuthStore(
    (state) => state.requestRegisterCode,
  );
  const register = useAuthStore((state) => state.register);
  const verificationToken = useAuthStore((state) => state.verificationToken);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const sendVerificationCode = async () => {
    try {
      const email = form.getFieldValue("email");
      if (!email) {
        message.error("请先输入邮箱");
        return;
      }

      setSendingCode(true);
      await requestRegisterCode(email);
      setCountdown(60);
    } catch (error) {
      console.error("Send verification code error:", error);
    } finally {
      setSendingCode(false);
    }
  };

  const onFinish = async (values: any) => {
    if (!verificationToken) {
      message.error("请先获取验证码");
      return;
    }

    setLoading(true);

    try {
      const registerData: SignupRequest = {
        user_in: {
          email: values.email,
          password: values.password,
          username: values.username,
        },
        verification: {
          email: values.email,
          code: values.code,
          verification_token: verificationToken,
        },
      };

      const success = await register(registerData);
      if (success) {
        onSwitchToLogin();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto">
      <Card
        bordered={false}
        className="shadow-xl rounded-lg overflow-hidden backdrop-blur-md bg-white/90"
        bodyStyle={{ padding: "30px" }}
      >
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="bg-green-500 text-white rounded-full p-4 shadow-lg">
              <UserAddOutlined style={{ fontSize: "28px" }} />
            </div>
          </div>
          <Title level={2} className="m-0">
            注册新账号
          </Title>
          <Text type="secondary">创建您的账号以使用所有功能</Text>
        </div>

        <Form
          form={form}
          name="register"
          onFinish={onFinish}
          size="large"
          layout="vertical"
        >
          <Form.Item
            name="username"
            rules={[
              { required: true, message: "请输入用户名!" },
              { min: 2, message: "用户名最少2个字符!" },
            ]}
          >
            <Input
              prefix={
                <UserOutlined className="site-form-item-icon text-gray-400" />
              }
              placeholder="用户名"
              autoComplete="username"
              className="rounded-lg py-2"
            />
          </Form.Item>

          <Form.Item
            name="email"
            rules={[
              { required: true, message: "请输入邮箱!" },
              { type: "email", message: "请输入有效的邮箱地址!" },
            ]}
          >
            <Input
              prefix={
                <MailOutlined className="site-form-item-icon text-gray-400" />
              }
              placeholder="邮箱"
              autoComplete="email"
              className="rounded-lg py-2"
            />
          </Form.Item>

          <Form.Item
            name="code"
            rules={[{ required: true, message: "请输入验证码!" }]}
          >
            <Space.Compact className="w-full">
              <Input
                prefix={
                  <SafetyOutlined className="site-form-item-icon text-gray-400" />
                }
                placeholder="验证码"
                className="flex-grow rounded-l-lg py-2"
              />
              <Button
                loading={sendingCode}
                disabled={countdown > 0}
                onClick={sendVerificationCode}
                className="min-w-24 rounded-r-lg"
              >
                {countdown > 0 ? `${countdown}秒` : "获取验证码"}
              </Button>
            </Space.Compact>
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: "请输入密码!" },
              { min: 8, message: "密码最少8个字符!" },
            ]}
            hasFeedback
          >
            <Input.Password
              prefix={
                <LockOutlined className="site-form-item-icon text-gray-400" />
              }
              placeholder="密码"
              autoComplete="new-password"
              className="rounded-lg py-2"
            />
          </Form.Item>

          <Form.Item
            name="confirm"
            dependencies={["password"]}
            hasFeedback
            rules={[
              { required: true, message: "请确认密码!" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("两次输入的密码不一致!"));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={
                <LockOutlined className="site-form-item-icon text-gray-400" />
              }
              placeholder="确认密码"
              autoComplete="new-password"
              className="rounded-lg py-2"
            />
          </Form.Item>

          <Form.Item className="mb-3">
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              className="w-full h-12 rounded-lg text-lg font-medium"
            >
              <Space>
                <UserAddOutlined />
                注册
              </Space>
            </Button>
          </Form.Item>
        </Form>

        <Divider>
          <Text type="secondary">或者</Text>
        </Divider>

        <div className="text-center">
          <Text type="secondary" className="mr-2">
            已有账号?
          </Text>
          <Button type="link" onClick={onSwitchToLogin} className="p-0">
            立即登录
          </Button>
        </div>
      </Card>
    </div>
  );
};
