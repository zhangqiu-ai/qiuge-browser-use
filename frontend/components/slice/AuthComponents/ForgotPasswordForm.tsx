import { useState, useEffect } from "react";
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  Divider,
  Space,
  Steps,
  message,
} from "antd";
import {
  MailOutlined,
  LockOutlined,
  SafetyOutlined,
  KeyOutlined,
  UnlockOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import { useAuthStore } from "../../../stores";
import { ResetPasswordRequest } from "../../../api/slice/auth/types";

const { Title, Text } = Typography;

interface ForgotPasswordFormProps {
  onSwitchToLogin: () => void;
}

export const ForgotPasswordForm = ({
  onSwitchToLogin,
}: ForgotPasswordFormProps) => {
  const [form] = Form.useForm();
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [email, setEmail] = useState("");

  const requestResetCode = useAuthStore((state) => state.requestResetCode);
  const resetPassword = useAuthStore((state) => state.resetPassword);
  const verificationToken = useAuthStore((state) => state.verificationToken);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const onFinishStep1 = async (values: { email: string }) => {
    setLoading(true);
    try {
      setEmail(values.email);
      await requestResetCode(values.email);
      setCountdown(60);
      setCurrentStep(1);
    } catch (error) {
      console.error("Send verification code error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!email) return;
    setSendingCode(true);
    try {
      await requestResetCode(email);
      setCountdown(60);
    } catch (error) {
      console.error("Resend verification code error:", error);
    } finally {
      setSendingCode(false);
    }
  };

  const onFinishStep2 = async (values: {
    code: string;
    password: string;
    confirm: string;
  }) => {
    if (!verificationToken) {
      message.error("请重新获取验证码");
      return;
    }

    setLoading(true);
    try {
      const resetData: ResetPasswordRequest = {
        email,
        code: values.code,
        verification_token: verificationToken,
        new_password: values.password,
      };

      const success = await resetPassword(resetData);
      if (success) {
        setCurrentStep(2);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <Form
            form={form}
            name="forgotPasswordStep1"
            onFinish={onFinishStep1}
            size="large"
            layout="vertical"
          >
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

            <Form.Item className="mb-3">
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                className="w-full h-12 rounded-lg text-lg font-medium"
              >
                <Space>
                  <MailOutlined />
                  发送验证码
                </Space>
              </Button>
            </Form.Item>
          </Form>
        );
      case 1:
        return (
          <Form
            form={form}
            name="forgotPasswordStep2"
            onFinish={onFinishStep2}
            size="large"
            layout="vertical"
          >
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
                  onClick={handleResendCode}
                  className="min-w-24 rounded-r-lg"
                >
                  {countdown > 0 ? `${countdown}秒` : "重新获取"}
                </Button>
              </Space.Compact>
            </Form.Item>

            <Form.Item
              name="password"
              rules={[
                { required: true, message: "请输入新密码!" },
                { min: 8, message: "密码最少8个字符!" },
              ]}
              hasFeedback
            >
              <Input.Password
                prefix={
                  <LockOutlined className="site-form-item-icon text-gray-400" />
                }
                placeholder="新密码"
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
                  <KeyOutlined className="site-form-item-icon text-gray-400" />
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
                  <UnlockOutlined />
                  重置密码
                </Space>
              </Button>
            </Form.Item>
          </Form>
        );
      case 2:
        return (
          <div className="text-center py-8">
            <div className="flex justify-center mb-4">
              <div className="bg-green-500 text-white rounded-full p-6 shadow-lg">
                <CheckCircleOutlined style={{ fontSize: "32px" }} />
              </div>
            </div>
            <Title level={3}>密码重置成功!</Title>
            <Text type="secondary" className="block mb-6">
              您的密码已成功重置，请使用新密码登录
            </Text>
            <Button
              type="primary"
              onClick={onSwitchToLogin}
              size="large"
              className="h-12 rounded-lg text-lg font-medium px-8"
            >
              <Space>
                <UnlockOutlined />
                返回登录
              </Space>
            </Button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-md w-full mx-auto">
      <Card
        variant="borderless"
        className="shadow-xl rounded-lg overflow-hidden backdrop-blur-md bg-white/90"
        styles={{ body: { padding: "30px" } }}
      >
        <div className="text-center mb-4">
          <div className="flex justify-center mb-4">
            <div className="bg-amber-500 text-white rounded-full p-4 shadow-lg">
              <UnlockOutlined style={{ fontSize: "28px" }} />
            </div>
          </div>
          <Title level={2} className="m-0">
            找回密码
          </Title>
          <Text type="secondary">重置您的密码</Text>
        </div>

        <Steps
          current={currentStep}
          className="mb-8"
          items={[
            { title: "验证邮箱", icon: <MailOutlined /> },
            { title: "重置密码", icon: <LockOutlined /> },
            { title: "完成", icon: <CheckCircleOutlined /> },
          ]}
        />

        {renderStepContent()}

        {currentStep < 2 && (
          <>
            <Divider>
              <Text type="secondary">或者</Text>
            </Divider>

            <div className="text-center">
              <Button type="link" onClick={onSwitchToLogin} className="p-0">
                返回登录
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
