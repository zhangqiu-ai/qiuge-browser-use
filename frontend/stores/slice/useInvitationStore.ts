import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isInvitationCodeActiveLocal } from "../../config/invitationCodes";

interface InvitationState {
  // 已验证的邀请码
  invitationCode: string | null;
  // 邀请码对应的年份
  validYear: number | null;
  // 是否已激活
  isActivated: boolean;

  // 设置邀请码
  setInvitationCode: (code: string) => {
    success: boolean;
    message: string;
  };
  // 检查邀请码是否仍然有效（用于应用启动时检查）
  checkInvitationValidity: () => {
    valid: boolean;
    message: string;
    shouldLogout: boolean;
  };
  // 清除邀请码（过期时调用）
  clearInvitation: () => void;
}

export const useInvitationStore = create<InvitationState>()(
  persist(
    (set, get) => ({
      invitationCode: null,
      validYear: null,
      isActivated: false,

      setInvitationCode: (code: string) => {
        // 基础格式验证
        if (!/^\d{8}$/.test(code)) {
          return {
            success: false,
            message: "邀请码格式不正确，必须是8位数字",
          };
        }

        // 本地快速检查年份有效性
        const activeCheck = isInvitationCodeActiveLocal(code);
        if (!activeCheck.active) {
          return {
            success: false,
            message: activeCheck.message,
          };
        }

        // 提取年份
        const year = parseInt(code.substring(0, 4), 10);

        // 保存邀请码（后端注册时会再次验证完整有效性）
        set({
          invitationCode: code,
          validYear: year,
          isActivated: true,
        });

        return {
          success: true,
          message: activeCheck.message,
        };
      },

      checkInvitationValidity: () => {
        const { invitationCode, isActivated } = get();

        // 如果没有邀请码，需要重新注册
        if (!invitationCode || !isActivated) {
          return {
            valid: false,
            message: "请使用有效的邀请码注册",
            shouldLogout: true,
          };
        }

        // 本地快速检查邀请码年份是否仍在有效期内
        const activeCheck = isInvitationCodeActiveLocal(invitationCode);
        if (!activeCheck.active) {
          return {
            valid: false,
            message: activeCheck.message,
            shouldLogout: true,
          };
        }

        return {
          valid: true,
          message: activeCheck.message,
          shouldLogout: false,
        };
      },

      clearInvitation: () => {
        set({
          invitationCode: null,
          validYear: null,
          isActivated: false,
        });
      },
    }),
    {
      name: "invitation-storage",
      partialize: (state) => ({
        invitationCode: state.invitationCode,
        validYear: state.validYear,
        isActivated: state.isActivated,
      }),
    },
  ),
);
