import { useEffect, useState, type FormEvent } from "react";
import {
  LockOutlined,
  MailOutlined,
  SafetyOutlined,
  UserAddOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { uiToast } from "../../ui/toast";
import { useAuthStore } from "../../../stores";
import { SignupRequest } from "../../../api/slice/auth/types";
import { UiButton, UiCard, UiInput } from "../../ui";

interface RegisterFormProps {
  onSwitchToLogin: () => void;
}

export const RegisterForm = ({ onSwitchToLogin }: RegisterFormProps) => {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const register = useAuthStore((state) => state.register);
  const requestRegisterCode = useAuthStore(
    (state) => state.requestRegisterCode,
  );
  const verificationToken = useAuthStore((state) => state.verificationToken);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const validateEmail = () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      uiToast.error("请输入邮箱");
      return null;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      uiToast.error("请输入有效的邮箱地址");
      return null;
    }
    return trimmedEmail;
  };

  const sendVerificationCode = async () => {
    const trimmedEmail = validateEmail();
    if (!trimmedEmail) return;

    try {
      setSendingCode(true);
      const token = await requestRegisterCode(trimmedEmail);
      if (token) {
        setCountdown(60);
      }
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = validateEmail();
    if (!trimmedEmail) return;
    if (!code.trim()) {
      uiToast.error("请输入验证码");
      return;
    }
    if (password.length < 8) {
      uiToast.error("密码最少8个字符");
      return;
    }
    if (password !== confirm) {
      uiToast.error("两次输入的密码不一致");
      return;
    }

    setLoading(true);
    try {
      const registerData: SignupRequest = {
        displayName: displayName.trim() || undefined,
        email: trimmedEmail,
        password,
        verification_code: code.trim(),
        verification_token: verificationToken || "",
        invitation_code: joinCode.trim() || undefined,
      };

      await register(registerData);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <UiCard className="overflow-hidden bg-content1/95 shadow-xl">
        <div className="p-7">
          <div className="mb-7 text-center">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-success p-4 text-success-foreground shadow-lg">
                <UserAddOutlined style={{ fontSize: 28 }} />
              </div>
            </div>
            <h1 className="m-0 text-2xl font-semibold text-foreground">
              注册平台账号
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              创建账号后将自动绑定当前工作台
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <UiInput
              value={displayName}
              label="显示名称"
              placeholder="可选"
              maxLength={40}
              startContent={<UserOutlined className="text-default-400" />}
              autoComplete="name"
              onValueChange={setDisplayName}
            />
            <UiInput
              isRequired
              type="email"
              value={email}
              label="邮箱"
              placeholder="name@example.com"
              startContent={<MailOutlined className="text-default-400" />}
              autoComplete="email"
              onValueChange={setEmail}
            />
            <div className="flex gap-2">
              <UiInput
                isRequired
                value={code}
                label="邮箱验证码"
                placeholder="输入验证码"
                startContent={
                  <SafetyOutlined className="text-default-400" />
                }
                className="flex-1"
                onValueChange={setCode}
              />
              <UiButton
                type="button"
                variant="bordered"
                isLoading={sendingCode}
                isDisabled={countdown > 0}
                onPress={sendVerificationCode}
                className="mt-6 h-10 min-w-24"
              >
                {countdown > 0 ? `${countdown}秒` : "获取验证码"}
              </UiButton>
            </div>
            <UiInput
              isRequired
              type="password"
              value={password}
              label="密码"
              placeholder="至少8个字符"
              startContent={<LockOutlined className="text-default-400" />}
              autoComplete="new-password"
              onValueChange={setPassword}
            />
            <UiInput
              isRequired
              type="password"
              value={confirm}
              label="确认密码"
              placeholder="再次输入密码"
              startContent={<LockOutlined className="text-default-400" />}
              autoComplete="new-password"
              onValueChange={setConfirm}
            />
            <UiInput
              value={joinCode}
              label="工作台邀请码"
              placeholder="首次加入局域网工作台时填写"
              description="已获批准的成员可留空。"
              onValueChange={(value) => setJoinCode(value.toUpperCase())}
            />

            <UiButton
              type="submit"
              color="primary"
              variant="solid"
              isLoading={loading}
              className="h-12 w-full text-base font-semibold"
              startContent={!loading ? <UserAddOutlined /> : undefined}
            >
              注册并进入
            </UiButton>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="h-px flex-1 bg-divider" />
            或者
            <span className="h-px flex-1 bg-divider" />
          </div>

          <div className="text-center text-sm">
            <span className="mr-2 text-[var(--text-secondary)]">
              已有账号?
            </span>
            <UiButton
              variant="light"
              size="sm"
              onPress={onSwitchToLogin}
              className="px-1"
            >
              立即登录
            </UiButton>
          </div>
        </div>
      </UiCard>
    </div>
  );
};
