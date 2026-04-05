import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import {
  MoldModification,
  MoldModificationQuery,
  AssigneeInput,
  CreateMoldModificationRequest,
  UpdateMoldModificationRequest,
} from "./types";
import config from "../../../../config";

const { moldModification: moldModificationApi } = config.apiPaths;

export const moldModificationService = {
  getMoldModifications: async (
    params: MoldModificationQuery,
  ): Promise<CountResponse<MoldModification>> => {
    const response = await myAxios.get<CountResponse<MoldModification>>(
      moldModificationApi.getAll,
      { params },
    );
    return response.data;
  },

  getMoldModification: async (id: string) => {
    const url = moldModificationApi.getOne.replace("{id}", id);
    const response = await myAxios.get<MoldModification>(url);
    return response.data;
  },

  createMoldModification: async (
    data: CreateMoldModificationRequest & { assignees?: AssigneeInput[] },
  ) => {
    const response = await myAxios.post<MoldModification>(
      moldModificationApi.create,
      data,
    );
    return response.data;
  },

  updateMoldModification: async (
    id: string,
    data: UpdateMoldModificationRequest & { assignees?: AssigneeInput[] },
  ) => {
    const url = moldModificationApi.update.replace("{id}", id);
    const response = await myAxios.put<MoldModification>(url, data);
    return response.data;
  },

  deleteMoldModification: async (id: string) => {
    const url = moldModificationApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },

  getStatuses: async (): Promise<Record<string, string>> => {
    const response = await myAxios.get<Record<string, string>>(
      moldModificationApi.getStatuses,
    );
    return response.data;
  },

  getReasonTypes: async (): Promise<Record<string, string>> => {
    const response = await myAxios.get<Record<string, string>>(
      moldModificationApi.getReasonTypes,
    );
    return response.data;
  },

  getRoleTypes: async (): Promise<Record<string, string>> => {
    const response = await myAxios.get<Record<string, string>>(
      moldModificationApi.getRoleTypes,
    );
    return response.data;
  },
};
