import config from "../../../../config";
import { myAxios } from "../../../common/utils";
import type {
  FavoriteItemDto,
  FavoriteListResponse,
  FavoriteQuery,
} from "./types";

export const favoriteApi = {
  createFromMessage: async (messageId: string): Promise<FavoriteItemDto> => {
    const url = config.apiPaths.favorite.createFromMessage.replace(
      "{messageId}",
      messageId,
    );
    const response = await myAxios.post<FavoriteItemDto>(url);
    return response.data;
  },

  getList: async (params?: FavoriteQuery): Promise<FavoriteListResponse> => {
    const response = await myAxios.get<FavoriteListResponse>(
      config.apiPaths.favorite.list,
      {
        params,
      },
    );
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const url = config.apiPaths.favorite.delete.replace("{id}", id);
    const response = await myAxios.delete<{ message: string }>(url);
    return response.data;
  },
};

export type {
  FavoriteItemDto,
  FavoriteListResponse,
  FavoriteQuery,
  FavoriteType,
} from "./types";
