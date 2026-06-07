import { create } from "zustand";
import { persist } from "zustand/middleware";
import { message } from "../../components/ui/antCompat";
import { authApi } from "../../api";
import { cloudAuthApi } from "../../api/slice/cloud-auth";
import { i18n } from "../../i18n";
import {
  UserInfo,
  UserLoginRequest,
  UserLoginResponse,
  ResetPasswordRequest,
  SignupRequest,
  UpdateUserInfo,
} from "../../api/slice/auth/types";
import type { CloudAuthResponse } from "../../api/slice/cloud-auth";
import { idbManager } from "../../db";
import { myAxios } from "../../common/utils";
import config from "../../../config";
import { getDefaultAvatarDataUrl } from "../../utils/avatar";
import {
  clearActiveRuntimeAuth,
  clearAuthSnapshotForProfile,
  getActiveServerProfileIdFromStorage,
  getLanWorkspaceDeviceKey,
  getLanWorkspaceDeviceName,
  persistActiveAuthToCurrentServer,
} from "../../common/utils/slice/serverSession";

const AUTH_ERROR_CODE_KEYS: Record<string, string> = {
  CLOUD_ACCOUNT_EXISTS: "auth.errors.accountExists",
  CLOUD_ACCOUNT_NOT_FOUND: "auth.errors.accountNotFound",
  CLOUD_AUTH_REQUIRED: "auth.errors.authRequired",
  CLOUD_EMAIL_CHANGE_INVALID: "auth.errors.verificationInvalid",
  CLOUD_EMAIL_REQUIRED: "auth.errors.emailRequired",
  CLOUD_EMAIL_UNCHANGED: "auth.errors.emailUnchanged",
  CLOUD_EMAIL_VERIFICATION_EXPIRED: "auth.errors.verificationExpired",
  CLOUD_EMAIL_VERIFICATION_INVALID: "auth.errors.verificationInvalid",
  CLOUD_EMAIL_VERIFICATION_LOCKED: "auth.errors.verificationLocked",
  CLOUD_LOGIN_FAILED: "auth.errors.cloudLoginFailed",
  CLOUD_MAIL_NOT_CONFIGURED: "auth.errors.mailNotConfigured",
  CLOUD_MAIL_SEND_FAILED: "auth.errors.mailSendFailed",
  CLOUD_PASSWORD_RESET_EXPIRED: "auth.errors.passwordResetExpired",
  CLOUD_PASSWORD_RESET_INVALID: "auth.errors.passwordResetInvalid",
  CLOUD_PASSWORD_RESET_LOCKED: "auth.errors.passwordResetLocked",
  CLOUD_REGISTER_FAILED: "auth.errors.registerFailed",
  CLOUD_REGISTER_INVALID: "auth.errors.registerInvalid",
  CLOUD_SESSION_INVALID: "auth.errors.sessionInvalid",
  CLOUD_TOKEN_INVALID: "auth.errors.tokenInvalid",
  CLOUD_USERNAME_EXISTS: "auth.errors.usernameExists",
  CLOUD_WORKSPACE_FORBIDDEN: "auth.errors.workspaceForbidden",
  DEVICE_KEY_REQUIRED: "auth.errors.deviceKeyRequired",
  ERR_NETWORK: "auth.errors.network",
  JOIN_PENDING: "auth.errors.joinPending",
  JOIN_REQUIRED: "auth.errors.joinRequired",
  LOCAL_SERVICE_UNAVAILABLE: "auth.errors.localServiceUnavailable",
  LOCAL_SERVICE_UNAVAILABLE_LOGIN: "auth.errors.localServiceUnavailableLogin",
  LOCAL_SERVICE_UNAVAILABLE_REGISTER:
    "auth.errors.localServiceUnavailableRegister",
  MEMBER_DISABLED: "auth.errors.memberDisabled",
  OFFLINE_DISABLED: "auth.errors.offlineDisabled",
};

const AUTH_ERROR_TEXT_KEYS: Record<string, string> = {
  "Account already exists.": "auth.errors.accountExists",
  "Account creation failed.": "auth.errors.registerFailed",
  "Account not found.": "auth.errors.accountNotFound",
  "Email is required.": "auth.errors.emailRequired",
  "Failed to fetch": "auth.errors.cloudUnavailable",
  "Failed to send verification email.": "auth.errors.mailSendFailed",
  "Invalid email or password": "auth.errors.cloudLoginFailed",
  "Invalid email or password.": "auth.errors.cloudLoginFailed",
  "Invalid credentials": "auth.errors.cloudLoginFailed",
  "Invalid or expired reset code.": "auth.errors.passwordResetInvalid",
  "Invalid or expired token.": "auth.errors.tokenInvalid",
  "Invalid or expired verification code.": "auth.errors.verificationInvalid",
  "Network Error": "auth.errors.network",
  "Password reset code has expired.": "auth.errors.passwordResetExpired",
  "Session is no longer active.": "auth.errors.sessionInvalid",
  "Too many password reset attempts.": "auth.errors.passwordResetLocked",
  "Too many verification attempts.": "auth.errors.verificationLocked",
  "Username is already in use.": "auth.errors.usernameExists",
  "Verification code has expired.": "auth.errors.verificationExpired",
  "Verification email is not configured.": "auth.errors.mailNotConfigured",
};

const AUTH_ERROR_NORMALIZED_TEXT_KEYS: Record<string, string> = {
  accountnotfound: "auth.errors.accountNotFound",
  emailisrequired: "auth.errors.emailRequired",
  failedtofetch: "auth.errors.cloudUnavailable",
  invalidemailorpassword: "auth.errors.cloudLoginFailed",
  invalidcredentials: "auth.errors.cloudLoginFailed",
  networkerror: "auth.errors.network",
  sessionisnolongeractive: "auth.errors.sessionInvalid",
  unauthorized: "auth.errors.authRequired",
};

const hasChineseText = (value?: string) => /[\u3400-\u9fff]/.test(value || "");

const normalizeAuthErrorText = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^error:\s*/i, "")
    .replace(/[。.!?？\s_-]+/g, "");

const translateAuthKey = (key: string) =>
  i18n.exists(key) ? i18n.t(key) : i18n.t("auth.errors.loginFailed");

const getAuthErrorCode = (error: any): string | undefined => {
  const responseError = error?.response?.data?.error;
  return (
    error?.response?.data?.code ||
    (typeof responseError === "object" ? responseError?.code : undefined) ||
    error?.code
  );
};

const getAuthErrorRawMessage = (error: any): string | undefined => {
  const responseError = error?.response?.data?.error;
  if (typeof responseError === "string") return responseError;
  return (
    responseError?.message || error?.response?.data?.message || error?.message
  );
};

const getAuthErrorMessage = (error: any, fallbackKey: string): string => {
  const code = getAuthErrorCode(error);
  if (code && AUTH_ERROR_CODE_KEYS[code]) {
    return translateAuthKey(AUTH_ERROR_CODE_KEYS[code]);
  }

  const rawMessage = getAuthErrorRawMessage(error)?.trim();
  if (rawMessage && AUTH_ERROR_TEXT_KEYS[rawMessage]) {
    return translateAuthKey(AUTH_ERROR_TEXT_KEYS[rawMessage]);
  }
  if (rawMessage) {
    const normalizedKey =
      AUTH_ERROR_NORMALIZED_TEXT_KEYS[normalizeAuthErrorText(rawMessage)];
    if (normalizedKey) {
      return translateAuthKey(normalizedKey);
    }
  }
  if (
    rawMessage &&
    (/failed to fetch/i.test(rawMessage) || /network/i.test(rawMessage))
  ) {
    return translateAuthKey("auth.errors.cloudUnavailable");
  }
  if (error?.response?.status === 401) {
    return translateAuthKey("auth.errors.authRequired");
  }
  if (error?.response?.status === 403) {
    return translateAuthKey("auth.errors.workspaceForbidden");
  }
  if (rawMessage && hasChineseText(rawMessage)) return rawMessage;

  return translateAuthKey(fallbackKey);
};

interface AuthState {
  isLoggedIn: boolean;
  userInfo: UserInfo | null;
  token: string | null;
  cloudToken: string | null;
  verificationToken: string | null;

  // Login related actions
  login: (
    credentials: UserLoginRequest & { joinCode?: string },
  ) => Promise<boolean>;
  loginOffline: (joinCode?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshCloudSession: () => Promise<boolean>;

  // Registration related actions
  requestRegisterCode: (email: string) => Promise<string | null>;
  register: (data: SignupRequest) => Promise<boolean>;

  // Password reset related actions
  requestResetCode: (email: string) => Promise<string | null>;
  resetPassword: (data: ResetPasswordRequest) => Promise<boolean>;

  // User info related actions
  getUserInfo: (options?: {
    silent?: boolean;
    preserveSessionOnNetworkError?: boolean;
    timeoutMs?: number;
  }) => Promise<boolean>;
  getAvatarUrl: () => Promise<string>;
  requestEmailChangeCode: (email: string) => Promise<string | null>;
  confirmEmailChange: (data: {
    code: string;
    email: string;
    verification_token: string;
  }) => Promise<boolean>;
  updateAvatar: (file: File) => Promise<boolean>;
  updateProfile: (data: UpdateUserInfo) => Promise<boolean>;
}

const createLocalCloudSession = async (
  cloudSession: CloudAuthResponse,
  action: "login" | "register",
  joinCode?: string,
): Promise<UserLoginResponse> => {
  const cloudSnapshot = await cloudAuthApi
    .me(cloudSession.token)
    .catch((error) => {
      console.warn("Fetch cloud account snapshot failed:", error);
      return undefined;
    });

  try {
    return await authApi.createCloudSession({
      cloudSnapshot,
      cloudToken: cloudSession.token,
      joinCode,
      deviceKey: getLanWorkspaceDeviceKey(),
      deviceName: getLanWorkspaceDeviceName(),
      platform: navigator.platform,
    });
  } catch (error: any) {
    if (error?.code === "ERR_NETWORK") {
      const localServiceError = new Error(
        i18n.t(
          action === "login"
            ? "auth.errors.localServiceUnavailableLogin"
            : "auth.errors.localServiceUnavailableRegister",
        ),
      );
      (localServiceError as any).code =
        action === "login"
          ? "LOCAL_SERVICE_UNAVAILABLE_LOGIN"
          : "LOCAL_SERVICE_UNAVAILABLE_REGISTER";
      throw localServiceError;
    }
    throw error;
  }
};

const applyLocalSession = async (response: UserLoginResponse) => {
  myAxios.defaults.headers.common["Authorization"] =
    `Bearer ${response.access_token}`;
  await idbManager.putData("settings", "auth_token", response.access_token);
  await persistActiveAuthToCurrentServer();
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // If auth is not required, default isLoggedIn to true for better UX
      isLoggedIn: !config.appConfig.requireAuth,
      userInfo: null,
      token: null,
      cloudToken: null,
      verificationToken: null,

      login: async (credentials) => {
        // Skip login if auth is not required
        if (!config.appConfig.requireAuth) {
          set({ isLoggedIn: true });
          return true;
        }

        try {
          const cloudSession = await cloudAuthApi.login({
            email: credentials.username,
            password: credentials.password,
          });
          const response = await createLocalCloudSession(
            cloudSession,
            "login",
            credentials.joinCode,
          );

          if (response && response.access_token) {
            // Set token in axios headers for future requests
            myAxios.defaults.headers.common["Authorization"] =
              `Bearer ${response.access_token}`;

            set({
              isLoggedIn: false,
              token: response.access_token,
              cloudToken: cloudSession.token,
              userInfo: null, // Will be loaded with getUserInfo
            });

            // Store token in IndexedDB for persistence
            await idbManager.putData(
              "settings",
              "auth_token",
              response.access_token,
            );
            await persistActiveAuthToCurrentServer();

            // Get user info after successful login
            await get().getUserInfo();
            const latestState = get();
            if (latestState.isLoggedIn && latestState.userInfo) {
              return true;
            }

            message.error(i18n.t("auth.errors.userInfoFailed"));
            return false;
          }

          message.error(i18n.t("auth.errors.loginFailed"));
          return false;
        } catch (error: any) {
          console.error("Login error:", error);
          message.error(getAuthErrorMessage(error, "auth.errors.loginFailed"));
          return false;
        }
      },

      loginOffline: async (joinCode) => {
        try {
          const response = await authApi.createOfflineSession({
            joinCode,
            deviceKey: getLanWorkspaceDeviceKey(),
            deviceName: getLanWorkspaceDeviceName(),
            platform: navigator.platform,
          });
          if (!response?.access_token) {
            message.error(i18n.t("auth.errors.offlineSessionFailed"));
            return false;
          }

          myAxios.defaults.headers.common["Authorization"] =
            `Bearer ${response.access_token}`;
          set({
            isLoggedIn: false,
            token: response.access_token,
            cloudToken: null,
            userInfo: null,
            verificationToken: null,
          });
          await idbManager.putData(
            "settings",
            "auth_token",
            response.access_token,
          );
          await persistActiveAuthToCurrentServer();
          await get().getUserInfo();
          return get().isLoggedIn;
        } catch (error: any) {
          console.error("Offline login error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.offlineUnavailable"),
          );
          return false;
        }
      },

      logout: async () => {
        // If auth is not required, do nothing
        if (!config.appConfig.requireAuth) {
          return;
        }

        try {
          await authApi.logout();

          // Remove Authorization header
          delete myAxios.defaults.headers.common["Authorization"];

          // Clear auth data
          set({
            isLoggedIn: false,
            userInfo: null,
            token: null,
            cloudToken: null,
            verificationToken: null,
          });

          // Remove token from IndexedDB
          await idbManager.deleteData("settings", "auth_token");
          await clearAuthSnapshotForProfile(
            getActiveServerProfileIdFromStorage(),
          );
          await clearActiveRuntimeAuth();

          message.success("已退出登录");
        } catch (error) {
          console.error("Logout error:", error);
          message.error("退出登录失败");

          // Force logout even if API call fails
          delete myAxios.defaults.headers.common["Authorization"];
          set({
            isLoggedIn: false,
            userInfo: null,
            token: null,
            cloudToken: null,
            verificationToken: null,
          });
          await idbManager.deleteData("settings", "auth_token");
          await clearAuthSnapshotForProfile(
            getActiveServerProfileIdFromStorage(),
          );
          await clearActiveRuntimeAuth();
        }
      },

      requestRegisterCode: async (email) => {
        try {
          const response = await cloudAuthApi.requestRegisterVerification({
            email,
          });

          if (response?.verificationToken) {
            set({ verificationToken: response.verificationToken });
            message.success("注册验证码已发送到您的邮箱");
            return response.verificationToken;
          }

          message.error(i18n.t("auth.errors.registerCodeSendFailed"));
          return null;
        } catch (error: any) {
          console.error("Request register code error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.registerCodeSendFailed"),
          );
          return null;
        }
      },

      register: async (data) => {
        try {
          const cloudSession = await cloudAuthApi.register({
            displayName: data.displayName || data.username,
            email: data.email,
            password: data.password,
            verificationCode: data.verification_code || "",
            verificationToken: data.verification_token || "",
          });
          const response = await createLocalCloudSession(
            cloudSession,
            "register",
            data.invitation_code,
          );

          if (response && response.access_token) {
            myAxios.defaults.headers.common["Authorization"] =
              `Bearer ${response.access_token}`;
            set({
              isLoggedIn: false,
              token: response.access_token,
              cloudToken: cloudSession.token,
              userInfo: null,
            });
            await idbManager.putData(
              "settings",
              "auth_token",
              response.access_token,
            );
            await persistActiveAuthToCurrentServer();
            await get().getUserInfo();
            message.success("注册成功");
            return true;
          }

          message.error(i18n.t("auth.errors.registerFailed"));
          return false;
        } catch (error: any) {
          console.error("Register error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.registerFailed"),
          );
          return false;
        }
      },

      refreshCloudSession: async () => {
        const cloudToken = get().cloudToken;
        if (!cloudToken) return false;
        try {
          const response = await createLocalCloudSession(
            {
              account: {
                id: "",
                email: "",
                status: "",
              },
              expiresAt: "",
              token: cloudToken,
            },
            "login",
          );
          if (!response?.access_token) return false;
          myAxios.defaults.headers.common["Authorization"] =
            `Bearer ${response.access_token}`;
          set({
            token: response.access_token,
          });
          await idbManager.putData(
            "settings",
            "auth_token",
            response.access_token,
          );
          await persistActiveAuthToCurrentServer();
          await get().getUserInfo({ silent: true });
          return get().isLoggedIn;
        } catch (error) {
          console.error("Refresh cloud session error:", error);
          return false;
        }
      },

      requestResetCode: async (email) => {
        try {
          const response = await cloudAuthApi.requestPasswordReset({ email });

          if (response?.resetToken) {
            set({ verificationToken: response.resetToken });
            message.success("重置密码验证码已发送到您的邮箱");
            return response.resetToken;
          }

          message.error(i18n.t("auth.errors.resetCodeSendFailed"));
          return null;
        } catch (error: any) {
          console.error("Request reset code error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.resetCodeSendFailed"),
          );
          return null;
        }
      },

      resetPassword: async (data) => {
        try {
          const response = await cloudAuthApi.confirmPasswordReset({
            code: data.code,
            email: data.email,
            newPassword: data.new_password,
            resetToken: data.verification_token,
          });

          if (response?.ok) {
            message.success("密码重置成功，请使用新密码登录");
            return true;
          }

          message.error(i18n.t("auth.errors.resetPasswordFailed"));
          return false;
        } catch (error: any) {
          console.error("Reset password error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.resetPasswordFailed"),
          );
          return false;
        }
      },

      getAvatarUrl: async () => {
        const { cloudToken, userInfo } = get();
        const label =
          userInfo?.nickname || userInfo?.username || userInfo?.email || "QG";

        if (userInfo?.identity_source === "cloud" && cloudToken) {
          try {
            return await cloudAuthApi.avatarUrl(cloudToken);
          } catch (error) {
            console.error("Cloud avatar load error:", error);
            return getDefaultAvatarDataUrl(label);
          }
        }

        if (userInfo?.identity_source === "offline") {
          return getDefaultAvatarDataUrl(label);
        }

        try {
          return await authApi.getAvatarApi();
        } catch (error) {
          console.error("Local avatar load error:", error);
          return getDefaultAvatarDataUrl(label);
        }
      },

      requestEmailChangeCode: async (email) => {
        const cloudToken = get().cloudToken;
        if (!cloudToken) {
          message.error(i18n.t("auth.errors.authRequired"));
          return null;
        }
        try {
          const response = await cloudAuthApi.requestEmailChange(cloudToken, {
            email,
          });
          if (response?.verificationToken) {
            set({ verificationToken: response.verificationToken });
            return response.verificationToken;
          }
          return null;
        } catch (error: any) {
          console.error("Request email change code error:", error);
          message.error(getAuthErrorMessage(error, "auth.errors.sendCodeFailed"));
          return null;
        }
      },

      confirmEmailChange: async (data) => {
        const cloudToken = get().cloudToken;
        if (!cloudToken) {
          message.error(i18n.t("auth.errors.authRequired"));
          return false;
        }
        try {
          await cloudAuthApi.confirmEmailChange(cloudToken, {
            code: data.code,
            email: data.email,
            verificationToken: data.verification_token,
          });
          const response = await createLocalCloudSession(
            {
              account: { id: "", email: data.email, status: "active" },
              expiresAt: "",
              token: cloudToken,
            },
            "login",
          );
          await applyLocalSession(response);
          set({
            isLoggedIn: false,
            token: response.access_token,
            userInfo: null,
          });
          await get().getUserInfo({ silent: true });
          return get().isLoggedIn;
        } catch (error: any) {
          console.error("Confirm email change error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.emailChangeFailed"),
          );
          return false;
        }
      },

      updateAvatar: async (file) => {
        const { cloudToken, userInfo } = get();
        try {
          if (userInfo?.identity_source === "cloud" && cloudToken) {
            await cloudAuthApi.updateAvatar(cloudToken, file);
            const response = await createLocalCloudSession(
              {
                account: {
                  id: userInfo.account_id || "",
                  email: userInfo.email,
                  status: "active",
                },
                expiresAt: "",
                token: cloudToken,
              },
              "login",
            );
            await applyLocalSession(response);
            set({
              isLoggedIn: false,
              token: response.access_token,
              userInfo: null,
            });
            await get().getUserInfo({ silent: true });
            return true;
          }

          await authApi.updateAvatarApi(file);
          await get().getUserInfo({ silent: true });
          return true;
        } catch (error: any) {
          console.error("Update avatar error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.avatarUpdateFailed"),
          );
          return false;
        }
      },

      updateProfile: async (data) => {
        const { cloudToken, userInfo } = get();
        try {
          if (userInfo?.identity_source === "cloud" && cloudToken) {
            await cloudAuthApi.updateMe(cloudToken, {
              displayName: data.nickname ?? null,
              username: data.username ?? null,
              wechatId: data.wxid ?? null,
            });
            const response = await createLocalCloudSession(
              {
                account: {
                  id: userInfo.account_id || "",
                  email: userInfo.email,
                  status: "active",
                },
                expiresAt: "",
                token: cloudToken,
              },
              "login",
            );
            await applyLocalSession(response);
            set({
              isLoggedIn: false,
              token: response.access_token,
              userInfo: null,
            });
            await get().getUserInfo({ silent: true });
            return true;
          }

          await authApi.updateUserInfoApi(data);
          await get().getUserInfo({ silent: true });
          return true;
        } catch (error: any) {
          console.error("Update profile error:", error);
          message.error(
            getAuthErrorMessage(error, "auth.errors.profileUpdateFailed"),
          );
          return false;
        }
      },

      getUserInfo: async (options) => {
        try {
          // Skip user info fetching if auth is not required
          if (!config.appConfig.requireAuth) {
            return true;
          }

          const response = await authApi.getUserInfoApi({
            timeoutMs: options?.timeoutMs,
          });

          if (response) {
            set({
              userInfo: response,
              isLoggedIn: true, // Ensure user is marked as logged in when we get their info
            });
            await persistActiveAuthToCurrentServer();
            return true;
          }
          return false;
        } catch (error: any) {
          console.error("Get user info error:", error);
          if (!options?.silent) {
            const errorMessage =
              error?.code === "ERR_NETWORK"
                ? "无法连接当前服务器，请检查服务器入口配置"
                : "获取用户信息失败";
            message.error(errorMessage);
          }

          const isUnauthorized =
            error?.response?.status === 401 || error?.response?.status === 403;
          const isNetworkError = error?.code === "ERR_NETWORK";
          const shouldClearSession =
            isUnauthorized ||
            (!options?.silent &&
              !isNetworkError &&
              !options?.preserveSessionOnNetworkError);

          if (shouldClearSession) {
            set({
              isLoggedIn: false,
              userInfo: null,
              token: null,
              cloudToken: null,
            });
            delete myAxios.defaults.headers.common["Authorization"];
            await idbManager.deleteData("settings", "auth_token");
            await clearAuthSnapshotForProfile(
              getActiveServerProfileIdFromStorage(),
            );
            await clearActiveRuntimeAuth();
            return false;
          }

          return false;
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        isLoggedIn: state.isLoggedIn,
        token: state.token,
        cloudToken: state.cloudToken,
        userInfo: state.userInfo,
      }),
    },
  ),
);
