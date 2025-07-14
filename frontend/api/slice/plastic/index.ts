import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import {
  CreatePlasticRequest,
  Plastic,
  PlasticQuery,
  UpdatePlasticRequest,
} from "./types";
import config from "../../../../config";

const { plastic: plasticApi } = config.apiPaths;

export const plasticService = {
  getPlastics: async (params: PlasticQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get<CountResponse<Plastic>>(
      plasticApi.getAll,
      {
        params: { ...rest, skip, limit: size },
      },
    );
    return response.data;
  },

  getPlastic: async (id: string) => {
    const url = plasticApi.getOne.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<Plastic>>(url);
    return data.data;
  },

  createPlastic: async (data: CreatePlasticRequest) => {
    const res = await myAxios.post<ApiResponse<Plastic>>(
      plasticApi.create,
      data,
    );
    return res.data;
  },

  updatePlastic: async (data: UpdatePlasticRequest) => {
    const url = plasticApi.update.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<Plastic>>(url, data);
    return res.data;
  },

  deletePlastic: async (id: string) => {
    const url = plasticApi.delete.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },
};
