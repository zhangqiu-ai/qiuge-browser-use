import { myAxios } from "../../../common/utils";
import config from "../../../../config";
import { cloudAuthApi } from "../cloud-auth";

import type {
  UserInfo,
  UpdateUserInfo,
  RegisterCodeRequest,
  SignupRequest,
  SignupUserInfoResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
  ResetPasswordCodeRequest,
  UserLoginRequest,
  UserLoginResponse,
  AvatarUpdateData,
  CheckAvailabilityResponse,
  ValidateInvitationResponse,
} from "./types";
import type { CloudMeResponse } from "../cloud-auth";

export const authApi = {
  // 登录
  login: async (data: UserLoginRequest) => {
    const formData = new FormData();
    formData.append("username", data.username);
    formData.append("password", data.password);
    if (data.invitation_code?.trim()) {
      formData.append("invitation_code", data.invitation_code.trim());
    }

    const response = await myAxios.post<UserLoginResponse>(
      config.apiPaths.auth.login,
      formData,
    );
    return response.data;
  },

  // 登出
  logout: async () => {
    const response = await myAxios.post(config.apiPaths.auth.logout);
    return response.data;
  },

  createCloudSession: async (data: {
    cloudSnapshot?: CloudMeResponse;
    cloudToken: string;
    joinCode?: string;
    deviceKey?: string;
    deviceName?: string;
    platform?: string;
    baseURL?: string;
  }) => {
    const response = await myAxios.post<UserLoginResponse>(
      "/api/v1/auth/cloud-session",
      {
        cloudSnapshot: data.cloudSnapshot,
        cloudToken: data.cloudToken,
        join_code: data.joinCode,
        device_key: data.deviceKey,
        device_name: data.deviceName,
        platform: data.platform,
      },
      data.baseURL ? { baseURL: data.baseURL } : undefined,
    );
    return response.data;
  },

  createOfflineSession: async (data?: {
    joinCode?: string;
    deviceKey?: string;
    deviceName?: string;
    platform?: string;
  }) => {
    const response = await myAxios.post<UserLoginResponse>(
      "/api/v1/auth/offline-session",
      {
        join_code: data?.joinCode,
        device_key: data?.deviceKey,
        device_name: data?.deviceName,
        platform: data?.platform,
      },
    );
    return response.data;
  },

  // 获取用户信息
  getUserInfoApi: async (options?: { timeoutMs?: number }) => {
    const response = await myAxios.get<UserInfo>(
      config.apiPaths.auth.getUserInfo,
      {
        timeout: options?.timeoutMs,
      },
    );
    return response.data;
  },

  // 更新用户信息
  updateUserInfoApi: async (data: UpdateUserInfo) => {
    const response = await myAxios.put<UserInfo>(
      config.apiPaths.auth.updateUserInfo,
      data,
    );
    return response.data;
  },

  // 获取头像
  getAvatarApi: async () => {
    const response = await myAxios.get(config.apiPaths.auth.getAvatar, {
      responseType: "arraybuffer",
      headers: {
        Accept: "image/*",
      },
    });

    if (!response.data) {
      throw new Error("No avatar data received");
    }

    const blob = new Blob([response.data], {
      type: response.headers?.["content-type"] || "image/png",
    });
    return URL.createObjectURL(blob);
  },

  // 更新头像
  updateAvatarApi: async (data: File | AvatarUpdateData) => {
    const formData = new FormData();

    if (data instanceof File) {
      formData.append("file", data);
    } else {
      // FastAPI expects the data in a specific format
      const avatarData = new Blob([JSON.stringify(data)], {
        type: "application/json",
      });
      formData.append("avatar_data", avatarData);
    }

    return myAxios.post(config.apiPaths.auth.updateAvatar, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  // 注册验证码
  getRegisterCodeApi: async (data: RegisterCodeRequest) => {
    void data;
    throw new Error("平台注册不需要验证码");
  },

  // 注册
  signupApi: async (data: SignupRequest) => {
    console.log("signupApi", data);
    const response = await myAxios.post<SignupUserInfoResponse>(
      config.apiPaths.auth.signup,
      data,
    );
    return response.data;
  },

  // 请求重置密码验证码
  getResetPasswordCodeApi: async (data: ResetPasswordCodeRequest) => {
    const response = await cloudAuthApi.requestPasswordReset(data);
    return {
      message: "验证码已发送",
      data: {
        verification_token: response.resetToken,
      },
    } satisfies ResetPasswordResponse;
  },

  // 重置密码
  resetPasswordApi: async (data: ResetPasswordRequest) => {
    await cloudAuthApi.confirmPasswordReset({
      email: data.email,
      code: data.code,
      resetToken: data.verification_token,
      newPassword: data.new_password,
    });
    return {
      message: "密码已重置",
      data: {
        verification_token: data.verification_token,
      },
    } satisfies ResetPasswordResponse;
  },

  // 检查邮箱可用性
  checkEmailAvailability: async (email: string) => {
    const response = await myAxios.get<CheckAvailabilityResponse>(
      `/api/v1/users/check-email?email=${encodeURIComponent(email)}`,
    );
    return response.data;
  },

  // 检查用户名可用性
  checkUsernameAvailability: async (username: string) => {
    const response = await myAxios.get<CheckAvailabilityResponse>(
      `/api/v1/users/check-username?username=${encodeURIComponent(username)}`,
    );
    return response.data;
  },

  // 验证邀请码
  validateInvitationCode: async (code: string) => {
    const response = await myAxios.get<ValidateInvitationResponse>(
      `/api/v1/users/validate-invitation?code=${encodeURIComponent(code)}`,
    );
    return response.data;
  },
};
