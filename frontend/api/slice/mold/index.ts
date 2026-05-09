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

  /**
   * 根据模具编号查找模具
   * @param moldNumber 模具编号
   * @returns 找到的模具或 null
   */
  findMoldByNumber: async (moldNumber: string): Promise<Mold | null> => {
    try {
      const response = await myAxios.get<CountResponse<Mold>>(
        moldApi.getMolds,
        {
          params: { q: moldNumber, page: 1, size: 100 },
        },
      );
      // 精确匹配模具编号
      const exactMatch = response.data.data.find(
        (mold) => mold.mold_number === moldNumber,
      );
      return exactMatch || null;
    } catch (error) {
      console.error("查找模具失败:", error);
      return null;
    }
  },

  getMold: async (id: string) => {
    const url = moldApi.getMold.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<Mold>>(url);
    return data.data;
  },

  createMold: async (data: CreateMoldRequest) => {
    const res = await myAxios.post<Mold>(moldApi.createMold, data);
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

  getMoldProducts: async (id: string) => {
    const url = moldApi.getMoldProducts.replace("{id}", id);
    const res = await myAxios.get<ApiResponse<any>>(url);
    return res.data;
  },

  // 获取枚举值
  getStatuses: async () => {
    const res = await myAxios.get<string[]>(moldApi.getStatuses);
    return res.data;
  },

  getRequirementLevels: async () => {
    const res = await myAxios.get<string[]>(moldApi.getRequirementLevels);
    return res.data;
  },

  getRunnerTypes: async () => {
    const res = await myAxios.get<string[]>(moldApi.getRunnerTypes);
    return res.data;
  },

  getGateTypes: async () => {
    const res = await myAxios.get<string[]>(moldApi.getGateTypes);
    return res.data;
  },

  getHotRunnerTypes: async () => {
    const res = await myAxios.get<string[]>(moldApi.getHotRunnerTypes);
    return res.data;
  },

  // ==================== Version Management ====================

  createVersion: async (
    moldId: string,
    params: { change_description?: string; change_type?: string },
  ) => {
    const url = moldApi.createVersion.replace("{id}", moldId);
    const response = await myAxios.post(url, params);
    return response.data;
  },

  getVersionHistory: async (moldId: string) => {
    const url = moldApi.getVersionHistory.replace("{id}", moldId);
    const response = await myAxios.get(url);
    return response.data;
  },

  getVersionDetail: async (moldId: string, versionId: string) => {
    const url = moldApi.getVersionDetail
      .replace("{id}", moldId)
      .replace("{versionId}", versionId);
    const response = await myAxios.get(url);
    return response.data;
  },

  restoreVersion: async (moldId: string, versionId: string) => {
    const url = moldApi.restoreVersion
      .replace("{id}", moldId)
      .replace("{versionId}", versionId);
    const response = await myAxios.post(url);
    return response.data;
  },
};
