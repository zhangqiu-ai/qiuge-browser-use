import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { MoldModification, MoldModificationQuery } from "./types";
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
    const response = await myAxios.get<ApiResponse<MoldModification>>(url);
    return response.data;
  },

  createMoldModification: async (data: Partial<MoldModification>) => {
    const response = await myAxios.post<ApiResponse<MoldModification>>(
      moldModificationApi.create,
      data,
    );
    return response.data;
  },

  updateMoldModification: async (
    id: string,
    data: Partial<MoldModification>,
  ) => {
    const url = moldModificationApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<MoldModification>>(
      url,
      data,
    );
    return response.data;
  },

  deleteMoldModification: async (id: string) => {
    const url = moldModificationApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
