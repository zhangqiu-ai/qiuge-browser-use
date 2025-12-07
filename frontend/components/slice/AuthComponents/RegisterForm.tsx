import { useState, useEffect, useCallback, useRef } from "react";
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
  CheckCircleOutlined,
  CloseCircleOutlined,
  LoadingOutlined,
  GiftOutlined,
} from "@ant-design/icons";
import { useAuthStore, useInvitationStore } from "../../../stores";
import { SignupRequest } from "../../../api/slice/auth/types";
import { authApi } from "../../../api";

const { Title, Text } = Typography;

interface RegisterFormProps {
  onSwitchToLogin: () => void;
}

// 防抖函数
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

export const RegisterForm = ({ onSwitchToLogin }: RegisterFormProps) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // 字段验证状态
  const [usernameValidation, setUsernameValidation] = useState<FieldValidation>(
    {
      status: "idle",
      message: "",
    },
  );
  const [emailValidation, setEmailValidation] = useState<FieldValidation>({
    status: "idle",
    message: "",
  });
  const [invitationValidation, setInvitationValidation] =
    useState<FieldValidation>({
      status: "idle",
      message: "",
    });

  // 输入值用于防抖
  const [usernameInput, setUsernameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [invitationInput, setInvitationInput] = useState("");

  // 防抖后的值
  const debouncedUsername = useDebounce(usernameInput, 500);
  const debouncedEmail = useDebounce(emailInput, 500);
  const debouncedInvitation = useDebounce(invitationInput, 300);

  // 用于跟踪最新的请求
  const usernameAbortRef = useRef<AbortController | null>(null);
  const emailAbortRef = useRef<AbortController | null>(null);

  const requestRegisterCode = useAuthStore(
    (state) => state.requestRegisterCode,
  );
  const register = useAuthStore((state) => state.register);
  const verificationToken = useAuthStore((state) => state.verificationToken);
  const setInvitationCode = useInvitationStore(
    (state) => state.setInvitationCode,
  );

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // 检查用户名可用性
  const checkUsernameAvailability = useCallback(async (username: string) => {
    if (!username || username.length < 2) {
      setUsernameValidation({ status: "idle", message: "" });
      return;
    }

    // 取消之前的请求
    if (usernameAbortRef.current) {
      usernameAbortRef.current.abort();
    }
    usernameAbortRef.current = new AbortController();

    setUsernameValidation({ status: "validating", message: "检查中..." });

    try {
      const result = await authApi.checkUsernameAvailability(username);
      if (result.available) {
        setUsernameValidation({ status: "success", message: "用户名可用" });
      } else {
        setUsernameValidation({
          status: "error",
          message: result.message || "用户名已被占用",
        });
      }
    } catch (error: any) {
      // 忽略取消的请求
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        return;
      }
      // 网络错误时不阻止用户继续填写
      setUsernameValidation({ status: "idle", message: "" });
    }
  }, []);

  // 检查邮箱可用性
  const checkEmailAvailability = useCallback(async (email: string) => {
    if (!email) {
      setEmailValidation({ status: "idle", message: "" });
      return;
    }

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setEmailValidation({ status: "idle", message: "" });
      return;
    }

    // 取消之前的请求
    if (emailAbortRef.current) {
      emailAbortRef.current.abort();
    }
    emailAbortRef.current = new AbortController();

    setEmailValidation({ status: "validating", message: "检查中..." });

    try {
      const result = await authApi.checkEmailAvailability(email);
      if (result.available) {
        setEmailValidation({ status: "success", message: "邮箱可用" });
      } else {
        setEmailValidation({
          status: "error",
          message: result.message || "邮箱已被注册",
        });
      }
    } catch (error: any) {
      // 忽略取消的请求
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        return;
      }
      // 网络错误时不阻止用户继续填写
      setEmailValidation({ status: "idle", message: "" });
    }
  }, []);

  // 验证邀请码（调用后端 API）
  const checkInvitationCode = useCallback(async (code: string) => {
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
      // 调用后端 API 验证邀请码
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
      // 网络错误时允许继续（后端注册时还会再验证）
      setInvitationValidation({
        status: "idle",
        message: "",
      });
    }
  }, []);

  // 监听防抖后的用户名变化
  useEffect(() => {
    if (debouncedUsername) {
      checkUsernameAvailability(debouncedUsername);
    }
  }, [debouncedUsername, checkUsernameAvailability]);

  // 监听防抖后的邮箱变化
  useEffect(() => {
    if (debouncedEmail) {
      checkEmailAvailability(debouncedEmail);
    }
  }, [debouncedEmail, checkEmailAvailability]);

  // 监听防抖后的邀请码变化
  useEffect(() => {
    checkInvitationCode(debouncedInvitation);
  }, [debouncedInvitation, checkInvitationCode]);

  // 清理 abort controllers
  useEffect(() => {
    return () => {
      usernameAbortRef.current?.abort();
      emailAbortRef.current?.abort();
    };
  }, []);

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

  const sendVerificationCode = async () => {
    try {
      const email = form.getFieldValue("email");
      if (!email) {
        message.error("请先输入邮箱");
        return;
      }

      // 检查邮箱是否已被注册
      if (emailValidation.status === "error") {
        message.error("该邮箱已被注册，请使用其他邮箱");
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
    // 检查邀请码
    if (invitationValidation.status !== "success") {
      message.error("请输入有效的邀请码");
      return;
    }

    // 检查用户名和邮箱是否可用
    if (usernameValidation.status === "error") {
      message.error("用户名已被占用，请使用其他用户名");
      return;
    }

    if (emailValidation.status === "error") {
      message.error("邮箱已被注册，请使用其他邮箱");
      return;
    }

    if (!verificationToken) {
      message.error("请先获取验证码");
      return;
    }

    setLoading(true);

    try {
      const registerData: SignupRequest = {
        email: values.email,
        password: values.password,
        username: values.username,
        verification_code: values.code,
        verification_token: verificationToken,
        invitation_code: values.invitationCode,
      };

      const success = await register(registerData);
      if (success) {
        // 注册成功后保存邀请码
        const invitationResult = setInvitationCode(values.invitationCode);
        if (invitationResult.success) {
          message.success("注册成功，邀请码已激活");
        }
        onSwitchToLogin();
      }
    } finally {
      setLoading(false);
    }
  };

  // 判断是否可以发送验证码
  const canSendCode =
    emailValidation.status !== "error" &&
    emailValidation.status !== "validating" &&
    countdown === 0;

  // 判断是否可以提交
  const canSubmit =
    usernameValidation.status !== "error" &&
    emailValidation.status !== "error" &&
    invitationValidation.status === "success";

  return (
    <div className="max-w-md w-full mx-auto">
      <Card
        bordered={false}
        className="shadow-xl rounded-lg overflow-hidden backdrop-blur-md bg-white/90"
        styles={{ body: { padding: "30px" } }}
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
          {/* 邀请码输入 */}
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
                // 只允许输入数字
                const value = e.target.value.replace(/\D/g, "");
                form.setFieldValue("invitationCode", value);
                setInvitationInput(value);
              }}
            />
          </Form.Item>

          <Form.Item
            name="username"
            rules={[
              { required: true, message: "请输入用户名!" },
              { min: 2, message: "用户名最少2个字符!" },
            ]}
            validateStatus={getValidateStatus(usernameValidation)}
            help={getValidationHelp(usernameValidation)}
            hasFeedback={false}
          >
            <Input
              prefix={
                <UserOutlined className="site-form-item-icon text-gray-400" />
              }
              suffix={getValidationIcon(usernameValidation)}
              placeholder="用户名"
              autoComplete="username"
              className="rounded-lg py-2"
              onChange={(e) => {
                setUsernameInput(e.target.value);
                if (!e.target.value || e.target.value.length < 2) {
                  setUsernameValidation({ status: "idle", message: "" });
                }
              }}
            />
          </Form.Item>

          <Form.Item
            name="email"
            rules={[
              { required: true, message: "请输入邮箱!" },
              { type: "email", message: "请输入有效的邮箱地址!" },
            ]}
            validateStatus={getValidateStatus(emailValidation)}
            help={getValidationHelp(emailValidation)}
            hasFeedback={false}
          >
            <Input
              prefix={
                <MailOutlined className="site-form-item-icon text-gray-400" />
              }
              suffix={getValidationIcon(emailValidation)}
              placeholder="邮箱"
              autoComplete="email"
              className="rounded-lg py-2"
              onChange={(e) => {
                setEmailInput(e.target.value);
                // 邮箱格式验证
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!e.target.value || !emailRegex.test(e.target.value)) {
                  setEmailValidation({ status: "idle", message: "" });
                }
              }}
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
                disabled={!canSendCode}
                onClick={sendVerificationCode}
                className="min-w-24 rounded-r-lg"
                title={
                  emailValidation.status === "error"
                    ? "该邮箱已被注册"
                    : undefined
                }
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
              disabled={!canSubmit}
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
