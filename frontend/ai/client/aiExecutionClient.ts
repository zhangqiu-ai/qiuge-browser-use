import { myAxios } from "../../common/utils";
import type {
  AiExecutionPolicyResult,
  AiExecutionRequest,
} from "../../../shared/ai";

export const aiExecutionClient = {
  resolvePolicy: async (
    request: Pick<AiExecutionRequest, "mode" | "capability">,
  ): Promise<AiExecutionPolicyResult> => {
    const response = await myAxios.post("/api/v1/ai/execution/policy", request);
    return response.data;
  },
};
