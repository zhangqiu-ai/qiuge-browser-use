import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import {
  CreateMoldDevelopmentRequest,
  MoldDevelopment,
  MoldDevelopmentQuery,
  UpdateMoldDevelopmentRequest,
} from "./types";
import config from "../../../../config";

const { moldDevelopment: moldDevelopmentApi } = config.apiPaths;

export const moldDevelopmentService = {
  getMoldDevelopments: async (params: MoldDevelopmentQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get<CountResponse<MoldDevelopment>>(
      moldDevelopmentApi.getAll,
      {
        params: { ...rest, skip, limit: size },
      },
    );
    return response.data;
  },

  getMoldDevelopment: async (id: string) => {
    const url = moldDevelopmentApi.getOne.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<MoldDevelopment>>(url);
    return data.data;
  },

  createMoldDevelopment: async (data: CreateMoldDevelopmentRequest) => {
    const res = await myAxios.post<ApiResponse<MoldDevelopment>>(
      moldDevelopmentApi.create,
      data,
    );
    return res.data;
  },

  updateMoldDevelopment: async (data: UpdateMoldDevelopmentRequest) => {
    const url = moldDevelopmentApi.update.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<MoldDevelopment>>(url, data);
    return res.data;
  },

  deleteMoldDevelopment: async (id: string) => {
    const url = moldDevelopmentApi.delete.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },

  getDevelopmentStages: async () => {
    const response = await myAxios.get<Record<string, string>>(
      moldDevelopmentApi.getStages,
    );
    return response.data;
  },

  getDevelopmentStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      moldDevelopmentApi.getStatuses,
    );
    return response.data;
  },
};
