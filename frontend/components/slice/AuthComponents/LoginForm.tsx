import { useState, type ComponentProps, type FormEvent } from "react";
import {
  DisconnectOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  LoginOutlined,
  SettingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { message } from "antd";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../../stores";
import { BackendServerSettings } from "./BackendServerSettings";
import { UiButton, UiCard, UiInput } from "../../ui";

interface LoginFormProps {
  onSwitchToRegister: () => void;
  onSwitchToForgotPassword: () => void;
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

export const LoginForm = ({
  onSwitchToRegister,
  onSwitchToForgotPassword,
}: LoginFormProps) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [offlineLoading, setOfflineLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);

  const login = useAuthStore((state) => state.login);
  const loginOffline = useAuthStore((state) => state.loginOffline);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      message.error(t("auth.errors.emailRequired"));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      message.error(t("auth.errors.emailInvalid"));
      return;
    }
    if (!password) {
      message.error(t("auth.errors.passwordRequired"));
      return;
    }
    setLoading(true);
    try {
      await login({
        username: normalizedEmail,
        password,
        joinCode: joinCode.trim() || undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOfflineLogin = async () => {
    setOfflineLoading(true);
    try {
      await loginOffline(joinCode.trim() || undefined);
    } finally {
      setOfflineLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[390px]">
      <UiCard className="overflow-hidden border border-[var(--border-strong)] bg-[var(--surface-1)] shadow-sm">
        <div className="p-5 sm:p-6">
          <div className="mb-3.5 text-center">
            <div className="mb-2.5 flex justify-center">
              <div className="rounded-full bg-[var(--text-primary)] p-2.5 text-[var(--surface-1)] shadow-sm">
                <LoginOutlined style={{ fontSize: 22 }} />
              </div>
            </div>
            <h1 className="m-0 text-[22px] font-semibold leading-tight text-foreground">
              欢迎登录
            </h1>
          </div>

          <form className="space-y-3" onSubmit={handleSubmit}>
            <AuthInput
              isRequired
              type="email"
              value={email}
              label="邮箱"
              placeholder="name@example.com"
              startContent={<UserOutlined className="text-default-400" />}
              autoComplete="email"
              onValueChange={setEmail}
            />
            <AuthInput
              isRequired
              type={showPassword ? "text" : "password"}
              value={password}
              label="密码"
              placeholder="输入密码"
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
              autoComplete="current-password"
              onValueChange={setPassword}
            />

            <div className="-mt-1 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1 text-sm">
                <span className="text-[var(--text-secondary)]">
                  还没有账号?
                </span>
                <UiButton
                  variant="light"
                  size="sm"
                  onPress={onSwitchToRegister}
                  className="h-8 px-1 text-[var(--text-primary)]"
                >
                  立即注册
                </UiButton>
              </div>
              <UiButton
                type="button"
                variant="light"
                size="sm"
                onPress={onSwitchToForgotPassword}
                className="h-8 px-1 text-[var(--text-primary)]"
              >
                忘记密码?
              </UiButton>
            </div>

            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] bg-[var(--surface-2)] p-2.5">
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
              className="h-10 w-full bg-[var(--text-primary)] text-sm font-semibold text-[var(--surface-1)] shadow-sm"
              startContent={!loading ? <LoginOutlined /> : undefined}
            >
              登录
            </UiButton>
          </form>

          <UiButton
            variant="bordered"
            isLoading={offlineLoading}
            onPress={handleOfflineLogin}
            className="mt-2.5 h-10 w-full border-[var(--border-default)] text-sm font-medium text-[var(--text-primary)]"
            startContent={!offlineLoading ? <DisconnectOutlined /> : undefined}
          >
            离线使用
          </UiButton>
          <p className="mt-2 text-center text-xs text-[var(--text-secondary)]">
            {t("auth.offlineLicenseHint")}
          </p>

          <div className="mt-3 flex items-center justify-center text-center text-sm">
            <UiButton
              variant="light"
              size="sm"
              startContent={<SettingOutlined />}
              onPress={() => setShowServerSettings(true)}
              className="h-8 px-1 text-[var(--text-secondary)]"
            >
              工作台管理
            </UiButton>
          </div>
        </div>
      </UiCard>

      <BackendServerSettings
        visible={showServerSettings}
        onClose={() => setShowServerSettings(false)}
      />
    </div>
  );
};
