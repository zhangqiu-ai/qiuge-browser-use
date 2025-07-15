import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { CreateMoldRequest, Mold, MoldQuery, UpdateMoldRequest } from "./types";
import config from "../../../../config";

const { mold: moldApi } = config.apiPaths;

export const moldService = {
  getMolds: async (params: MoldQuery) => {
    const response = await myAxios.get<CountResponse<Mold>>(moldApi.getMolds, {
      params,
    });
    console.log(response.data);
    return response.data;
  },

  getMold: async (id: string) => {
    const url = moldApi.getMold.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<Mold>>(url);
    return data.data;
  },

  createMold: async (data: CreateMoldRequest) => {
    const res = await myAxios.post<ApiResponse<Mold>>(moldApi.createMold, data);
    return res.data;
  },

  updateMold: async (data: UpdateMoldRequest) => {
    const url = moldApi.updateMold.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<Mold>>(url, data);
    return res.data;
  },

  deleteMold: async (id: string) => {
    const url = moldApi.deleteMold.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },
};
