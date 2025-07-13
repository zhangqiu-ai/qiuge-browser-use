import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Position, PositionQuery } from "./types";
import config from "../../../../config";

const { position: positionApi } = config.apiPaths;

export const positionService = {
  getPositions: async (
    params: PositionQuery,
  ): Promise<CountResponse<Position>> => {
    const response = await myAxios.get<CountResponse<Position>>(
      positionApi.getAll,
      { params },
    );
    return response.data;
  },

  getPosition: async (id: string) => {
    const url = positionApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Position>>(url);
    return response.data;
  },

  createPosition: async (data: Partial<Position>) => {
    const response = await myAxios.post<ApiResponse<Position>>(
      positionApi.create,
      data,
    );
    return response.data;
  },

  updatePosition: async (id: string, data: Partial<Position>) => {
    const url = positionApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Position>>(url, data);
    return response.data;
  },

  deletePosition: async (id: string) => {
    const url = positionApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
