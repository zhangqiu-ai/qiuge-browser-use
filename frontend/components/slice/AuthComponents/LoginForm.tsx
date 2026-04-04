import { useState, useEffect, useCallback } from "react";
import {
  Form,
  Input,
  Button,
  Checkbox,
  Card,
  Typography,
  Divider,
  Space,
  message,
} from "antd";
import {
  LockOutlined,
  LoginOutlined,
  MailOutlined,
  SettingOutlined,
  GiftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useAuthStore, useInvitationStore } from "../../../stores";
import { UserLoginRequest } from "../../../api/slice/auth/types";
import { BackendServerSettings } from "./BackendServerSettings";
import { authApi } from "../../../api";

const { Title, Text } = Typography;

interface LoginFormProps {
  onSwitchToRegister: () => void;
  onSwitchToForgotPassword: () => void;
}

// 防抖 hook
const useDebounce = <T,>(value: T, delay: number): T => {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

// 验证状态类型
type ValidationStatus = "idle" | "validating" | "success" | "error";

interface FieldValidation {
  status: ValidationStatus;
  message: string;
}

export const LoginForm = ({
  onSwitchToRegister,
  onSwitchToForgotPassword,
}: LoginFormProps) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);

  const login = useAuthStore((state) => state.login);

  // 邀请码相关状态
  const isActivated = useInvitationStore((state) => state.isActivated);
  const invitationCode = useInvitationStore((state) => state.invitationCode);
  const checkInvitationValidity = useInvitationStore(
    (state) => state.checkInvitationValidity,
  );
  const setInvitationCode = useInvitationStore(
    (state) => state.setInvitationCode,
  );

  // 检查是否需要输入邀请码
  const [needInvitationCode, setNeedInvitationCode] = useState(false);
  const [invitationInput, setInvitationInput] = useState("");
  const [invitationValidation, setInvitationValidation] =
    useState<FieldValidation>({
      status: "idle",
      message: "",
    });

  const debouncedInvitation = useDebounce(invitationInput, 300);

  // 检查本地邀请码状态
  useEffect(() => {
    if (!isActivated || !invitationCode) {
      setNeedInvitationCode(true);
    } else {
      const validity = checkInvitationValidity();
      if (!validity.valid) {
        setNeedInvitationCode(true);
      }
    }
  }, [isActivated, invitationCode, checkInvitationValidity]);

  // 验证邀请码（调用后端 API）
  const checkInvitationCodeApi = useCallback(async (code: string) => {
    if (!code) {
      setInvitationValidation({ status: "idle", message: "" });
      return;
    }

    // 前端基础格式验证
    if (!/^\d{8}$/.test(code)) {
      if (code.length < 8) {
        setInvitationValidation({ status: "idle", message: "" });
      } else {
        setInvitationValidation({
          status: "error",
          message: "邀请码格式不正确，必须是8位数字",
        });
      }
      return;
    }

    setInvitationValidation({ status: "validating", message: "验证中..." });

    try {
      const result = await authApi.validateInvitationCode(code);

      if (!result.valid) {
        setInvitationValidation({
          status: "error",
          message: result.message,
        });
        return;
      }

      if (!result.active) {
        setInvitationValidation({
          status: "error",
          message: result.message,
        });
        return;
      }

      setInvitationValidation({
        status: "success",
        message: result.message,
      });
    } catch (error: any) {
      console.error("验证邀请码错误:", error);
      setInvitationValidation({
        status: "idle",
        message: "",
      });
    }
  }, []);

  // 监听防抖后的邀请码变化
  useEffect(() => {
    if (needInvitationCode && debouncedInvitation) {
      checkInvitationCodeApi(debouncedInvitation);
    }
  }, [debouncedInvitation, needInvitationCode, checkInvitationCodeApi]);

  // 获取验证状态图标
  const getValidationIcon = (validation: FieldValidation) => {
    switch (validation.status) {
      case "validating":
        return <LoadingOutlined className="text-blue-500" spin />;
      case "success":
        return <CheckCircleOutlined className="text-green-500" />;
      case "error":
        return <CloseCircleOutlined className="text-red-500" />;
      default:
        return null;
    }
  };

  // 获取验证状态提示
  const getValidationHelp = (validation: FieldValidation) => {
    if (validation.status === "idle") return undefined;
    return (
      <span
        className={
          validation.status === "error"
            ? "text-red-500"
            : validation.status === "success"
              ? "text-green-500"
              : "text-blue-500"
        }
      >
        {validation.message}
      </span>
    );
  };

  // 获取验证状态
  const getValidateStatus = (validation: FieldValidation) => {
    switch (validation.status) {
      case "validating":
        return "validating";
      case "success":
        return "success";
      case "error":
        return "error";
      default:
        return undefined;
    }
  };

  const onFinish = async (
    values: UserLoginRequest & { invitationCode?: string },
  ) => {
    // 如果需要邀请码，先验证邀请码
    if (needInvitationCode) {
      if (invitationValidation.status !== "success") {
        message.error("请输入有效的邀请码");
        return;
      }

      // 保存邀请码
      const invitationResult = setInvitationCode(values.invitationCode!);
      if (!invitationResult.success) {
        message.error(invitationResult.message);
        return;
      }
    }

    setLoading(true);
    try {
      const success = await login({
        username: values.username,
        password: values.password,
      });
      if (!success) {
        // Error message already shown in the store logic
      }
    } finally {
      setLoading(false);
    }
  };

  // 判断是否可以提交
  const canSubmit =
    !needInvitationCode || invitationValidation.status === "success";

  return (
    <div className="max-w-md w-full mx-auto">
      <Card
        bordered={false}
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
          <Text type="secondary">请输入您的账号和密码</Text>
        </div>

        <Form
          form={form}
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          size="large"
          layout="vertical"
        >
          {/* 邀请码输入（仅当需要时显示） */}
          {needInvitationCode && (
            <Form.Item
              name="invitationCode"
              rules={[{ required: true, message: "请输入邀请码!" }]}
              validateStatus={getValidateStatus(invitationValidation)}
              help={getValidationHelp(invitationValidation)}
              hasFeedback={false}
            >
              <Input
                prefix={
                  <GiftOutlined className="site-form-item-icon text-gray-400" />
                }
                suffix={getValidationIcon(invitationValidation)}
                placeholder="邀请码（8位数字）"
                maxLength={8}
                className="rounded-lg py-2"
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "");
                  form.setFieldValue("invitationCode", value);
                  setInvitationInput(value);
                }}
              />
            </Form.Item>
          )}

          <Form.Item
            name="username"
            rules={[{ required: true, message: "请输入邮箱!" }]}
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
              disabled={!canSubmit}
              className="w-full h-12 rounded-lg text-lg font-medium"
            >
              <Space>
                <LoginOutlined />
                登录
              </Space>
            </Button>
          </Form.Item>
        </Form>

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
              服务器入口管理
            </Button>
          </div>
        </div>
      </Card>

      {/* 服务器入口管理弹窗 */}
      <BackendServerSettings
        visible={showServerSettings}
        onClose={() => setShowServerSettings(false)}
      />
    </div>
  );
};
