import { myAxios } from "../../../common/utils";
import { CountResponse } from "../types";
import {
  PositionType,
  PositionTypeQuery,
  PositionTypeCreate,
  PositionTypeUpdate,
} from "./types";

export const listPositionTypes = async (
  params?: PositionTypeQuery,
): Promise<CountResponse<PositionType>> => {
  const response = await myAxios.get<CountResponse<PositionType>>(
    "/api/v1/position-types",
    { params },
  );
  return response.data;
};

export const getPositionType = async (id: string): Promise<PositionType> => {
  const response = await myAxios.get<PositionType>(
    `/api/v1/position-types/${id}`,
  );
  return response.data;
};

export const createPositionType = async (
  data: PositionTypeCreate,
): Promise<PositionType> => {
  const response = await myAxios.post<PositionType>(
    "/api/v1/position-types",
    data,
  );
  return response.data;
};

export const updatePositionType = async (
  id: string,
  data: PositionTypeUpdate,
): Promise<PositionType> => {
  const response = await myAxios.put<PositionType>(
    `/api/v1/position-types/${id}`,
    data,
  );
  return response.data;
};

export const deletePositionType = async (id: string): Promise<void> => {
  await myAxios.delete(`/api/v1/position-types/${id}`);
};

export const initializePositionTypes = async (): Promise<void> => {
  await myAxios.post("/api/v1/position-types/initialize");
};
