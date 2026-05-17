import { useState, type FormEvent } from "react";
import {
  DisconnectOutlined,
  LockOutlined,
  LoginOutlined,
  SettingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../../stores";
import { BackendServerSettings } from "./BackendServerSettings";
import { UiButton, UiCard, UiInput } from "../../ui";

interface LoginFormProps {
  onSwitchToRegister: () => void;
  onSwitchToForgotPassword: () => void;
}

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
  const [showServerSettings, setShowServerSettings] = useState(false);

  const login = useAuthStore((state) => state.login);
  const loginOffline = useAuthStore((state) => state.loginOffline);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    try {
      await login({
        username: email.trim(),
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
    <div className="mx-auto w-full max-w-md">
      <UiCard className="overflow-hidden bg-content1/95 shadow-xl">
        <div className="p-7">
          <div className="mb-7 text-center">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-primary p-4 text-primary-foreground shadow-lg">
                <LoginOutlined style={{ fontSize: 28 }} />
              </div>
            </div>
            <h1 className="m-0 text-2xl font-semibold text-foreground">
              欢迎登录
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              使用平台账号邮箱登录
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <UiInput
              isRequired
              type="email"
              value={email}
              label="平台账号邮箱"
              placeholder="name@example.com"
              startContent={<UserOutlined className="text-default-400" />}
              autoComplete="email"
              onValueChange={setEmail}
            />
            <UiInput
              isRequired
              type="password"
              value={password}
              label="密码"
              placeholder="输入密码"
              startContent={<LockOutlined className="text-default-400" />}
              autoComplete="current-password"
              onValueChange={setPassword}
            />
            <UiInput
              value={joinCode}
              label="工作台邀请码"
              placeholder="首次加入局域网工作台时填写"
              description="已获批准的成员可留空。"
              onValueChange={(value) => setJoinCode(value.toUpperCase())}
            />

            <div className="flex items-center justify-end">
              <UiButton
                type="button"
                variant="light"
                size="sm"
                onPress={onSwitchToForgotPassword}
              >
                忘记密码?
              </UiButton>
            </div>

            <UiButton
              type="submit"
              color="primary"
              variant="solid"
              isLoading={loading}
              className="h-12 w-full text-base font-semibold"
              startContent={!loading ? <LoginOutlined /> : undefined}
            >
              登录
            </UiButton>
          </form>

          <UiButton
            variant="bordered"
            isLoading={offlineLoading}
            onPress={handleOfflineLogin}
            className="mt-3 h-11 w-full"
            startContent={!offlineLoading ? <DisconnectOutlined /> : undefined}
          >
            离线使用
          </UiButton>
          <p className="mt-2 text-center text-xs text-[var(--text-secondary)]">
            {t("auth.offlineLicenseHint")}
          </p>

          <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="h-px flex-1 bg-divider" />
            或者
            <span className="h-px flex-1 bg-divider" />
          </div>

          <div className="space-y-3 text-center text-sm">
            <div>
              <span className="mr-2 text-[var(--text-secondary)]">
                还没有账号?
              </span>
              <UiButton
                variant="light"
                size="sm"
                onPress={onSwitchToRegister}
                className="px-1"
              >
                立即注册
              </UiButton>
            </div>
            <UiButton
              variant="light"
              size="sm"
              startContent={<SettingOutlined />}
              onPress={() => setShowServerSettings(true)}
              className="text-[var(--text-secondary)]"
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
