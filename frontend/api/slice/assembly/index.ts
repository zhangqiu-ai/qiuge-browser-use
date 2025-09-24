import { myAxios } from "../../../common/utils";
import {
  CreateAssemblyRequest,
  UpdateAssemblyRequest,
  AssemblyQuery,
} from "./types";
import config from "../../../../config";

const { assembly: assemblyApi } = config.apiPaths;

export const assemblyService = {
  getAssemblies: async (params: AssemblyQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get(assemblyApi.getAll, {
      params: { ...rest, skip, limit: size },
    });
    return response.data;
  },
  getAssembly: async (id: string) => {
    const url = assemblyApi.getOne.replace("{id}", id);
    const data = await myAxios.get(url);
    return data.data;
  },
  createAssembly: async (data: CreateAssemblyRequest) => {
    const res = await myAxios.post(assemblyApi.create, data);
    return res.data;
  },
  updateAssembly: async (data: UpdateAssemblyRequest) => {
    const url = assemblyApi.update.replace("{id}", data.id);
    const res = await myAxios.put(url, data);
    return res.data;
  },
  deleteAssembly: async (id: string) => {
    const url = assemblyApi.delete.replace("{id}", id);
    const res = await myAxios.delete(url);
    return res.data;
  },
};
