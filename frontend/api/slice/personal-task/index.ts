import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import {
  CreatePersonalTaskRequest,
  PersonalTask,
  PersonalTaskQuery,
  UpdatePersonalTaskRequest,
} from "./types";
import config from "../../../../config";

const { personalTask } = config.apiPaths as any;

export const personalTaskService = {
  getPersonalTasks: async (params: PersonalTaskQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get<CountResponse<PersonalTask>>(
      personalTask.getAll,
      {
        params: { ...rest, skip, limit: size },
      },
    );
    return response.data;
  },

  getPersonalTask: async (id: string) => {
    const url = personalTask.getOne.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<PersonalTask>>(url);
    return data.data;
  },

  createPersonalTask: async (data: CreatePersonalTaskRequest) => {
    console.log("🌐 API creating task with data:", data);
    console.log("🖼️ API images data:", data.images);

    const res = await myAxios.post<ApiResponse<PersonalTask>>(
      personalTask.create,
      data,
    );

    console.log("📡 API response:", res.data);
    return res.data;
  },

  updatePersonalTask: async (data: UpdatePersonalTaskRequest) => {
    const url = personalTask.update.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<PersonalTask>>(url, data);
    return res.data;
  },

  deletePersonalTask: async (id: string) => {
    const url = personalTask.delete.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },

  getStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      personalTask.getStatuses,
    );
    return response.data;
  },

  getProductUpdateStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      personalTask.getProductUpdateStatuses,
    );
    return response.data;
  },

  getDrawingUploadStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      personalTask.getDrawingUploadStatuses,
    );
    return response.data;
  },
};
