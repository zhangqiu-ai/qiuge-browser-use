/**
 * 邀请码验证工具
 * 通过后端 API 验证邀请码，不在前端硬编码邀请码列表
 */

import { authApi } from "../api";

export interface InvitationValidationResult {
  valid: boolean;
  active: boolean;
  year: number | null;
  message: string;
}

/**
 * 验证邀请码是否有效（调用后端 API）
 * @param code 邀请码
 * @returns 验证结果
 */
export const validateInvitationCode = async (
  code: string,
): Promise<InvitationValidationResult> => {
  // 前端基础格式验证
  if (!/^\d{8}$/.test(code)) {
    return {
      valid: false,
      active: false,
      year: null,
      message: "邀请码格式不正确，必须是8位数字",
    };
  }

  try {
    // 调用后端 API 验证
    const result = await authApi.validateInvitationCode(code);
    return {
      valid: result.valid,
      active: result.active,
      year: result.year,
      message: result.message,
    };
  } catch (error) {
    console.error("验证邀请码失败:", error);
    return {
      valid: false,
      active: false,
      year: null,
      message: "验证邀请码失败，请稍后重试",
    };
  }
};

/**
 * 检查邀请码是否在有效期内（本地检查，用于应用启动时快速验证）
 * @param code 邀请码
 * @returns 是否在有效期内
 */
export const isInvitationCodeActiveLocal = (
  code: string,
): {
  active: boolean;
  message: string;
  expiredYear?: number;
} => {
  // 基础格式验证
  if (!/^\d{8}$/.test(code)) {
    return {
      active: false,
      message: "邀请码格式不正确",
    };
  }

  // 提取年份
  const year = parseInt(code.substring(0, 4), 10);
  const currentYear = new Date().getFullYear();

  if (currentYear > year) {
    return {
      active: false,
      message: `您的邀请码已过期，该邀请码仅在 ${year} 年有效`,
      expiredYear: year,
    };
  }

  return {
    active: true,
    message: `邀请码有效，可使用至 ${year} 年底`,
  };
};
