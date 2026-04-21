import { create } from "zustand";
import { persist } from "zustand/middleware";
import { message } from "antd";
import { authApi } from "../../api";
import {
  UserInfo,
  UserLoginRequest,
  ResetPasswordRequest,
  SignupRequest,
} from "../../api/slice/auth/types";
import { idbManager } from "../../db";
import { myAxios } from "../../common/utils";
import config from "../../../config";
import {
  clearActiveRuntimeAuth,
  clearAuthSnapshotForProfile,
  getActiveServerProfileIdFromStorage,
  persistActiveAuthToCurrentServer,
} from "../../common/utils/slice/serverSession";

interface AuthState {
  isLoggedIn: boolean;
  userInfo: UserInfo | null;
  token: string | null;
  verificationToken: string | null;

  // Login related actions
  login: (credentials: UserLoginRequest) => Promise<boolean>;
  logout: () => Promise<void>;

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
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // If auth is not required, default isLoggedIn to true for better UX
      isLoggedIn: !config.appConfig.requireAuth,
      userInfo: null,
      token: null,
      verificationToken: null,

      login: async (credentials) => {
        // Skip login if auth is not required
        if (!config.appConfig.requireAuth) {
          set({ isLoggedIn: true });
          return true;
        }

        try {
          const response = await authApi.login(credentials);

          if (response && response.access_token) {
            // Set token in axios headers for future requests
            myAxios.defaults.headers.common["Authorization"] =
              `Bearer ${response.access_token}`;

            set({
              isLoggedIn: false,
              token: response.access_token,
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
            error.response?.data?.error || "登录失败，请检查用户名和密码";
          message.error(errorMessage);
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
          const response = await authApi.getRegisterCodeApi({ email });

          if (response && response.data.verification_token) {
            set({ verificationToken: response.data.verification_token });
            message.success("验证码已发送到您的邮箱");
            return response.data.verification_token;
          }

          message.error("发送验证码失败");
          return null;
        } catch (error: any) {
          console.error("Request register code error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error || "发送验证码失败，请稍后重试";
          message.error(errorMessage);
          return null;
        }
      },

      register: async (data) => {
        try {
          const response = await authApi.signupApi(data);

          if (
            response &&
            (response.id || response.email || response.username)
          ) {
            message.success("注册成功，请登录");
            return true;
          }

          message.error("注册失败");
          return false;
        } catch (error: any) {
          console.error("Register error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error || "注册失败，请稍后重试";
          message.error(errorMessage);
          return false;
        }
      },

      requestResetCode: async (email) => {
        try {
          const response = await authApi.getResetPasswordCodeApi({ email });

          if (response && response.data.verification_token) {
            set({ verificationToken: response.data.verification_token });
            message.success("重置密码验证码已发送到您的邮箱");
            return response.data.verification_token;
          }

          message.error("发送验证码失败");
          return null;
        } catch (error: any) {
          console.error("Request reset code error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error || "发送验证码失败，请稍后重试";
          message.error(errorMessage);
          return null;
        }
      },

      resetPassword: async (data) => {
        try {
          const response = await authApi.resetPasswordApi(data);

          if (response && response.message) {
            message.success("密码重置成功，请使用新密码登录");
            return true;
          }

          message.error("密码重置失败");
          return false;
        } catch (error: any) {
          console.error("Reset password error:", error);
          // 提取后端返回的具体错误信息
          const errorMessage =
            error.response?.data?.error || "密码重置失败，请稍后重试";
          message.error(errorMessage);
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
            set({ isLoggedIn: false, userInfo: null, token: null });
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
        userInfo: state.userInfo,
      }),
    },
  ),
);
