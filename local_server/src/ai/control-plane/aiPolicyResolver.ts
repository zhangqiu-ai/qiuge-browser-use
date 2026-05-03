import type {
  AiExecutionPolicyResult,
  AiExecutionRequest,
} from "../../../../shared/ai";
import { ExecutionModeResolver } from "./executionModeResolver";

export class AiPolicyResolver {
  private executionModeResolver = new ExecutionModeResolver();

  resolveExecutionPolicy(
    request: Pick<AiExecutionRequest, "mode" | "capability">,
  ): AiExecutionPolicyResult {
    const resolution = this.executionModeResolver.resolve(request.mode);
    return {
      ...resolution,
      capability: request.capability,
      allowed: true,
    };
  }
}
