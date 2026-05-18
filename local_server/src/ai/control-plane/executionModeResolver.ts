import type {
  AiExecutionMode,
  AiExecutionModePreference,
} from "../../../../shared/ai";
import {
  AI_MANAGED_CLOUD_DISABLED,
  AiRuntimeError,
} from "../../../../shared/ai";

export interface ExecutionModeResolution {
  executionMode: AiExecutionMode;
  managedCloudEnabled: boolean;
  credentialSource: "byok" | "managed-lease";
  requiresOnlineLogin?: boolean;
  reason: string;
}

export interface ExecutionModeContext {
  hasActiveSubscription?: boolean;
  isOfflineUser?: boolean;
}

export class ExecutionModeResolver {
  resolve(
    mode: AiExecutionModePreference = "auto",
    context: ExecutionModeContext = {},
  ): ExecutionModeResolution {
    if (mode === "managed-cloud") {
      throw new AiRuntimeError(
        AI_MANAGED_CLOUD_DISABLED,
        "Managed cloud AI execution is reserved but not enabled.",
      );
    }
    if (context.isOfflineUser) {
      return {
        executionMode: "byok-local",
        managedCloudEnabled: false,
        credentialSource: "byok",
        requiresOnlineLogin: true,
        reason: "离线免登录模式不允许使用需要联网的 AI 功能。",
      };
    }
    if (mode === "managed-direct-unsafe") {
      if (!context.hasActiveSubscription) {
        return {
          executionMode: "byok-local",
          managedCloudEnabled: false,
          credentialSource: "byok",
          reason: "订阅未激活，无法使用平台临时 Key 租约。",
        };
      }
      return {
        executionMode: "managed-direct-unsafe",
        managedCloudEnabled: false,
        credentialSource: "managed-lease",
        reason: "订阅已激活，使用平台临时 Key 租约本地直连。",
      };
    }
    if (mode === "auto" && context.hasActiveSubscription) {
      return {
        executionMode: "managed-direct-unsafe",
        managedCloudEnabled: false,
        credentialSource: "managed-lease",
        reason: "订阅已激活，auto 解析为通用 AI 临时 Key 租约。",
      };
    }

    return {
      executionMode: "byok-local",
      managedCloudEnabled: false,
      credentialSource: "byok",
      reason:
        mode === "byok-local"
          ? "BYOK local execution requested explicitly."
          : "No active subscription; auto resolves to BYOK local.",
    };
  }
}
