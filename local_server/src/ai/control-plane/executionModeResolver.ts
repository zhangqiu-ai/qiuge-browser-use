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
  reason: string;
}

export class ExecutionModeResolver {
  resolve(mode: AiExecutionModePreference = "auto"): ExecutionModeResolution {
    if (mode === "managed-cloud") {
      throw new AiRuntimeError(
        AI_MANAGED_CLOUD_DISABLED,
        "Managed cloud AI execution is reserved but not enabled.",
      );
    }

    return {
      executionMode: "byok-local",
      managedCloudEnabled: false,
      reason:
        mode === "byok-local"
          ? "BYOK local execution requested explicitly."
          : "Managed cloud execution is disabled; auto resolves to BYOK local.",
    };
  }
}
