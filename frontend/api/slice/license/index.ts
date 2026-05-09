import { myAxios } from "../../../common/utils";
import config from "../../../../config";
import type {
  InvitationActivation,
  InvitationActivationPayload,
  ModuleState,
} from "./types";

const { license: licenseApi } = config.apiPaths;

export const licenseApiService = {
  listActivations: async (): Promise<InvitationActivation[]> => {
    const response = await myAxios.get<{ data: InvitationActivation[] }>(
      licenseApi.getAll,
    );
    return response.data.data || [];
  },

  activateCode: async (
    payload: InvitationActivationPayload,
  ): Promise<InvitationActivation> => {
    const response = await myAxios.post<{ data: InvitationActivation }>(
      licenseApi.create,
      payload,
    );
    return response.data.data;
  },

  recalculate: async (): Promise<ModuleState[]> => {
    const response = await myAxios.post<{ data: ModuleState[] }>(
      licenseApi.recalculate,
    );
    return response.data.data || [];
  },

  getModuleStates: async (): Promise<ModuleState[]> => {
    const response = await myAxios.get<{ data: ModuleState[] }>(
      licenseApi.getModuleStates,
    );
    return response.data.data || [];
  },
};
