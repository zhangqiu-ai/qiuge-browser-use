import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { PositionType, PositionTypeQuery } from "./types";
import config from "../../../../config";

const { positionType: positionTypeApi } = config.apiPaths;

export const positionTypeService = {
  getPositionTypes: async (
    params: PositionTypeQuery,
  ): Promise<CountResponse<PositionType>> => {
    const response = await myAxios.get<CountResponse<PositionType>>(
      positionTypeApi.getAll,
      { params },
    );
    return response.data;
  },

  getPositionType: async (id: string) => {
    const url = positionTypeApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<PositionType>>(url);
    return response.data;
  },

  createPositionType: async (data: Partial<PositionType>) => {
    const response = await myAxios.post<ApiResponse<PositionType>>(
      positionTypeApi.create,
      data,
    );
    return response.data;
  },

  updatePositionType: async (id: string, data: Partial<PositionType>) => {
    const url = positionTypeApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<PositionType>>(url, data);
    return response.data;
  },

  deletePositionType: async (id: string) => {
    const url = positionTypeApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
