import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { MoldDevelopment, MoldDevelopmentQuery } from "./types";
import config from "../../../../config";

const { moldDevelopment: moldDevelopmentApi } = config.apiPaths;

export const moldDevelopmentService = {
  getMoldDevelopments: async (
    params: MoldDevelopmentQuery,
  ): Promise<CountResponse<MoldDevelopment>> => {
    const response = await myAxios.get<CountResponse<MoldDevelopment>>(
      moldDevelopmentApi.getAll,
      { params },
    );
    return response.data;
  },

  getMoldDevelopment: async (id: string) => {
    const url = moldDevelopmentApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<MoldDevelopment>>(url);
    return response.data;
  },

  createMoldDevelopment: async (data: Partial<MoldDevelopment>) => {
    const response = await myAxios.post<ApiResponse<MoldDevelopment>>(
      moldDevelopmentApi.create,
      data,
    );
    return response.data;
  },

  updateMoldDevelopment: async (id: string, data: Partial<MoldDevelopment>) => {
    const url = moldDevelopmentApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<MoldDevelopment>>(url, data);
    return response.data;
  },

  deleteMoldDevelopment: async (id: string) => {
    const url = moldDevelopmentApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
