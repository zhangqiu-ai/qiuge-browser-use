import type {
  AiExecutionPolicyResult,
  AiExecutionRequest,
} from "../../../../shared/ai";
import {
  ExecutionModeResolver,
  type ExecutionModeContext,
} from "./executionModeResolver";

export class AiPolicyResolver {
  private executionModeResolver = new ExecutionModeResolver();

  resolveExecutionPolicy(
    request: Pick<AiExecutionRequest, "mode" | "capability">,
    context: ExecutionModeContext = {},
  ): AiExecutionPolicyResult {
    const resolution = this.executionModeResolver.resolve(
      request.mode,
      context,
    );
    return {
      ...resolution,
      capability: request.capability,
      allowed: !resolution.requiresOnlineLogin,
    };
  }
}
