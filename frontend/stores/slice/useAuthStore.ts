import { create } from "zustand";
import { persist } from "zustand/middleware";
import { message } from "antd";
import { authApi } from "../../api";
import { cloudAuthApi } from "../../api/slice/cloud-auth";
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

interface AuthState {
  isLoggedIn: boolean;
  userInfo: UserInfo | null;
  token: string | null;
  cloudToken: string | null;
  verificationToken: string | null;

  // Login related actions
  login: (credentials: UserLoginRequest & { joinCode?: string }) => Promise<boolean>;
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
  actionLabel: "登录" | "注册",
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
      throw new Error(
        `平台账号${actionLabel}成功，但本地功能服务未启动，请重新打开应用或检查本地服务`,
      );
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
            "登录",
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

            message.error("无法获取用户信息，请检查服务器连接");
            return false;
          }

          message.error("登录失败");
          return false;
        } catch (error: any) {
          console.error("Login error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error ||
            error.message ||
            "登录失败，请检查邮箱和密码";
          message.error(errorMessage);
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
            message.error("离线会话创建失败");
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
          message.error(error.response?.data?.error || "离线使用入口不可用");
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

          message.error("发送验证码失败");
          return null;
        } catch (error: any) {
          console.error("Request register code error:", error);
          const errorMessage =
            error.response?.data?.error ||
            error.message ||
            "发送验证码失败，请稍后重试";
          message.error(errorMessage);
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
            "注册",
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

          message.error("注册失败");
          return false;
        } catch (error: any) {
          console.error("Register error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error ||
            error.message ||
            "注册失败，请稍后重试";
          message.error(errorMessage);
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
            "登录",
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

          message.error("发送验证码失败");
          return null;
        } catch (error: any) {
          console.error("Request reset code error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error ||
            error.message ||
            "发送验证码失败，请稍后重试";
          message.error(errorMessage);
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

          message.error("密码重置失败");
          return false;
        } catch (error: any) {
          console.error("Reset password error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error ||
            error.message ||
            "密码重置失败，请稍后重试";
          message.error(errorMessage);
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
          message.error("请先登录平台账号");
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
          message.error(error.message || "发送验证码失败");
          return null;
        }
      },

      confirmEmailChange: async (data) => {
        const cloudToken = get().cloudToken;
        if (!cloudToken) {
          message.error("请先登录平台账号");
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
            "登录",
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
          message.error(error.message || "邮箱修改失败");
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
              "登录",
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
          message.error(error.message || "头像更新失败");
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
              "登录",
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
            error.response?.data?.error || error.message || "个人资料更新失败",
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
