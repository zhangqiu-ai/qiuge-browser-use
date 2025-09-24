import { myAxios } from "../../../common/utils";
import { CountResponse } from "../types";
import {
  Position,
  PositionQuery,
  PositionCreate,
  PositionUpdate,
} from "./types";

export const listPositions = async (
  params?: PositionQuery,
): Promise<CountResponse<Position>> => {
  const response = await myAxios.get<CountResponse<Position>>(
    "/api/v1/positions",
    { params },
  );
  return response.data;
};

export const getPosition = async (id: string): Promise<Position> => {
  const response = await myAxios.get<Position>(`/api/v1/positions/${id}`);
  return response.data;
};

export const createPosition = async (
  data: PositionCreate,
): Promise<Position> => {
  const response = await myAxios.post<Position>("/api/v1/positions", data);
  return response.data;
};

export const updatePosition = async (
  id: string,
  data: PositionUpdate,
): Promise<Position> => {
  const response = await myAxios.put<Position>(`/api/v1/positions/${id}`, data);
  return response.data;
};

export const deletePosition = async (id: string): Promise<void> => {
  await myAxios.delete(`/api/v1/positions/${id}`);
};
