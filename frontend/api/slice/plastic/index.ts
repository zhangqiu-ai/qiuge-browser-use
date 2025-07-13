import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Plastic, PlasticQuery } from "./types";
import config from "../../../../config";

const { plastic: plasticApi } = config.apiPaths;

export const plasticService = {
  getPlastics: async (
    params: PlasticQuery,
  ): Promise<CountResponse<Plastic>> => {
    const response = await myAxios.get<CountResponse<Plastic>>(
      plasticApi.getAll,
      { params },
    );
    return response.data;
  },

  getPlastic: async (id: string) => {
    const url = plasticApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Plastic>>(url);
    return response.data;
  },

  createPlastic: async (data: Partial<Plastic>) => {
    const response = await myAxios.post<ApiResponse<Plastic>>(
      plasticApi.create,
      data,
    );
    return response.data;
  },

  updatePlastic: async (id: string, data: Partial<Plastic>) => {
    const url = plasticApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Plastic>>(url, data);
    return response.data;
  },

  deletePlastic: async (id: string) => {
    const url = plasticApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
