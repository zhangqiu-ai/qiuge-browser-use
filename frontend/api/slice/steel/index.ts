import { myAxios } from "../../../common/utils";
import { CountResponse } from "../types";
import {
  Steel,
  SteelQuery,
  SteelCreate,
  SteelUpdate,
  SteelStatus,
} from "./types";

export const listSteels = async (
  params?: SteelQuery,
): Promise<CountResponse<Steel>> => {
  const response = await myAxios.get<CountResponse<Steel>>("/api/v1/steels/", {
    params,
  });
  return response.data;
};

export const getSteel = async (id: string): Promise<Steel> => {
  const response = await myAxios.get<Steel>(`/api/v1/steels/${id}`);
  return response.data;
};

export const createSteel = async (data: SteelCreate): Promise<Steel> => {
  const response = await myAxios.post<Steel>("/api/v1/steels/", data);
  return response.data;
};

export const updateSteel = async (
  id: string,
  data: SteelUpdate,
): Promise<Steel> => {
  const response = await myAxios.put<Steel>(`/api/v1/steels/${id}`, data);
  return response.data;
};

export const deleteSteel = async (id: string): Promise<void> => {
  await myAxios.delete(`/api/v1/steels/${id}`);
};

export const getSteelTypes = async (): Promise<{ steel_types: string[] }> => {
  const response = await myAxios.get<{ steel_types: string[] }>(
    "/api/v1/steels/steel-types/list",
  );
  return response.data;
};

export const getSteelStatuses = async (): Promise<{
  statuses: SteelStatus[];
}> => {
  const response = await myAxios.get<{ statuses: SteelStatus[] }>(
    "/api/v1/steels/statuses/list",
  );
  return response.data;
};
