import {
  useEffect,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";
import {
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  MailOutlined,
  SafetyOutlined,
  UserAddOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { uiToast } from "../../ui/toast";
import { useAuthStore } from "../../../stores";
import { SignupRequest } from "../../../api/slice/auth/types";
import { UiButton, UiCard, UiInput } from "../../ui";

interface RegisterFormProps {
  onSwitchToLogin: () => void;
}

const authInputClassNames = {
  inputWrapper:
    "h-10 min-h-10 border border-[var(--border-strong)] " +
    "bg-[var(--surface-1)] shadow-[inset_0_0_0_1px_var(--border-default)] " +
    "data-[hover=true]:border-[var(--border-strong)] " +
    "group-data-[focus=true]:border-[var(--text-primary)]",
  input:
    "border-0 bg-transparent shadow-none outline-none " +
    "focus:outline-none focus-visible:!outline-none focus-visible:outline-0",
};

type AuthInputProps = ComponentProps<typeof UiInput> & {
  description?: string;
  fieldClassName?: string;
  label: string;
};

const AuthInput = ({
  description,
  fieldClassName,
  isRequired,
  label,
  ...props
}: AuthInputProps) => (
  <div className={fieldClassName}>
    <div className="mb-1.5 flex items-center gap-1 text-sm font-medium leading-5 text-[var(--text-primary)]">
      <span>{label}</span>
      {isRequired ? <span className="text-[var(--danger)]">*</span> : null}
    </div>
    <UiInput
      aria-label={label}
      isRequired={isRequired}
      radius="sm"
      variant="bordered"
      classNames={authInputClassNames}
      {...props}
    />
    {description ? (
      <p className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">
        {description}
      </p>
    ) : null}
  </div>
);

export const RegisterForm = ({ onSwitchToLogin }: RegisterFormProps) => {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
    <div className="mx-auto w-full max-w-[560px]">
      <UiCard className="overflow-hidden border border-[var(--border-strong)] bg-[var(--surface-1)] shadow-sm">
        <div className="p-4 sm:p-5">
          <div className="mb-3 text-center">
            <div className="mb-2 flex justify-center">
              <div className="rounded-full bg-[var(--text-primary)] p-2 text-[var(--surface-1)] shadow-sm">
                <UserAddOutlined style={{ fontSize: 20 }} />
              </div>
            </div>
            <h1 className="m-0 text-[22px] font-semibold leading-tight text-foreground">
              注册平台账号
            </h1>
          </div>

          <form className="grid gap-2.5 sm:grid-cols-2" onSubmit={handleSubmit}>
            <AuthInput
              value={displayName}
              label="显示名称"
              placeholder="可选"
              maxLength={40}
              startContent={<UserOutlined className="text-default-400" />}
              autoComplete="name"
              onValueChange={setDisplayName}
            />
            <AuthInput
              isRequired
              type="email"
              value={email}
              label="邮箱"
              placeholder="name@example.com"
              startContent={<MailOutlined className="text-default-400" />}
              autoComplete="email"
              onValueChange={setEmail}
            />
            <div className="grid grid-cols-[1fr_auto] items-end gap-2 sm:col-span-2">
              <AuthInput
                isRequired
                value={code}
                label="邮箱验证码"
                placeholder="输入验证码"
                startContent={<SafetyOutlined className="text-default-400" />}
                className="flex-1"
                onValueChange={setCode}
              />
              <UiButton
                type="button"
                variant="bordered"
                isLoading={sendingCode}
                isDisabled={countdown > 0}
                onPress={sendVerificationCode}
                className="h-10 min-w-24 border-[var(--border-default)] text-sm text-[var(--text-primary)]"
              >
                {countdown > 0 ? `${countdown}秒` : "获取验证码"}
              </UiButton>
            </div>
            <AuthInput
              isRequired
              type={showPassword ? "text" : "password"}
              value={password}
              label="密码"
              placeholder="至少8个字符"
              startContent={<LockOutlined className="text-default-400" />}
              endContent={
                <UiButton
                  isIconOnly
                  type="button"
                  variant="light"
                  size="sm"
                  aria-label={
                    showPassword
                      ? t("auth.hidePassword")
                      : t("auth.showPassword")
                  }
                  aria-pressed={showPassword}
                  className="-mr-1 h-8 min-w-8 px-0 text-[var(--text-secondary)]"
                  onPress={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                </UiButton>
              }
              autoComplete="new-password"
              onValueChange={setPassword}
            />
            <AuthInput
              isRequired
              type={showConfirm ? "text" : "password"}
              value={confirm}
              label="确认密码"
              placeholder="再次输入密码"
              startContent={<LockOutlined className="text-default-400" />}
              endContent={
                <UiButton
                  isIconOnly
                  type="button"
                  variant="light"
                  size="sm"
                  aria-label={
                    showConfirm
                      ? t("auth.hidePassword")
                      : t("auth.showPassword")
                  }
                  aria-pressed={showConfirm}
                  className="-mr-1 h-8 min-w-8 px-0 text-[var(--text-secondary)]"
                  onPress={() => setShowConfirm((current) => !current)}
                >
                  {showConfirm ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                </UiButton>
              }
              autoComplete="new-password"
              onValueChange={setConfirm}
            />
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] bg-[var(--surface-2)] p-2 sm:col-span-2">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs leading-5 text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">
                  加入共享工作台
                </span>
                <span>可选</span>
              </div>
              <UiInput
                aria-label="工作台邀请码"
                radius="sm"
                variant="bordered"
                classNames={authInputClassNames}
                value={joinCode}
                placeholder="填写工作台邀请码"
                onValueChange={(value) => setJoinCode(value.toUpperCase())}
              />
            </div>

            <UiButton
              type="submit"
              variant="solid"
              isLoading={loading}
              className="h-10 w-full bg-[var(--text-primary)] text-sm font-semibold text-[var(--surface-1)] shadow-sm sm:col-span-2"
              startContent={!loading ? <UserAddOutlined /> : undefined}
            >
              注册并进入
            </UiButton>
          </form>

          <div className="mt-3 text-center text-sm">
            <span className="mr-2 text-[var(--text-secondary)]">已有账号?</span>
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
