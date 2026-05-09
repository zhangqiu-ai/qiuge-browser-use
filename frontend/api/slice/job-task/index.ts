import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import type {
  CreateJobTaskRequest,
  JobTaskCardBoardState,
  JobTask,
  JobTaskQuery,
  JobTaskMoveRequest,
  JobTaskTreeResponse,
  UpdateJobTaskRequest,
  BatchUpdateJobTaskRequest,
  BatchUpdateJobTaskResponse,
} from "./types";
import config from "../../../../config";

const { JobTask } = config.apiPaths as any;

export const JobTaskService = {
  getJobTasks: async (params: JobTaskQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get<CountResponse<JobTask>>(JobTask.getAll, {
      params: { ...rest, skip, limit: size },
    });
    return response.data;
  },

  getJobTask: async (id: string) => {
    const url = JobTask.getOne.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<JobTask>>(url);
    return data.data;
  },

  createJobTask: async (data: CreateJobTaskRequest): Promise<JobTask> => {
    console.log("🌐 API creating task with data:", data);
    console.log("🖼️ API images data:", data.images);

    const res = await myAxios.post<JobTask>(JobTask.create, data);

    console.log("📡 API response:", res.data);
    return res.data;
  },

  updateJobTask: async (data: UpdateJobTaskRequest) => {
    const url = JobTask.update.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<JobTask>>(url, data);
    return res.data;
  },

  deleteJobTask: async (id: string) => {
    const url = JobTask.delete.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },

  getStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      JobTask.getStatuses,
    );
    return response.data;
  },

  getProductUpdateStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      JobTask.getProductUpdateStatuses,
    );
    return response.data;
  },

  getDrawingUploadStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      JobTask.getDrawingUploadStatuses,
    );
    return response.data;
  },

  getPriorities: async () => {
    const response = await myAxios.get<Record<string, string>>(
      JobTask.getPriorities,
    );
    return response.data;
  },

  getTaskTypes: async () => {
    const response = await myAxios.get<Record<string, string>>(
      JobTask.getTaskTypes,
    );
    return response.data;
  },

  accept: async (id: string) => {
    const url = JobTask.accept.replace("{id}", id);
    const res = await myAxios.post<ApiResponse<JobTask>>(url);
    return res.data;
  },

  complete: async (id: string) => {
    const url = JobTask.complete.replace("{id}", id);
    const res = await myAxios.post<ApiResponse<JobTask>>(url);
    return res.data;
  },

  archive: async (id: string) => {
    const url = JobTask.archive.replace("{id}", id);
    const res = await myAxios.post<ApiResponse<JobTask>>(url);
    return res.data;
  },

  getUnread: async () => {
    const res = await myAxios.get<JobTask[]>(JobTask.getUnread);
    return res.data;
  },

  markRead: async (id: string) => {
    const url = JobTask.markRead.replace("{id}", id);
    const res = await myAxios.post(url);
    return res.data;
  },

  // 新增的层级相关API
  getJobTasksTree: async (params?: {
    show_archived?: boolean | null;
    search?: string;
  }) => {
    const response = await myAxios.get<JobTaskTreeResponse>(JobTask.getTree, {
      params,
    });
    console.log("response", response);
    return response.data;
  },

  moveJobTask: async (id: string, moveRequest: JobTaskMoveRequest) => {
    const url = JobTask.move.replace("{id}", id);
    const res = await myAxios.post<ApiResponse<JobTask>>(url, moveRequest);
    return res.data;
  },

  // 批量更新任务
  batchUpdate: async (
    request: BatchUpdateJobTaskRequest,
  ): Promise<BatchUpdateJobTaskResponse> => {
    const res = await myAxios.post<BatchUpdateJobTaskResponse>(
      JobTask.batchUpdate || "/api/v1/job-tasks/batch-update",
      request,
    );
    return res.data;
  },

  getJobTaskCardBoardState: async (): Promise<JobTaskCardBoardState | null> => {
    const response = await myAxios.get<JobTaskCardBoardState | null>(
      config.apiPaths.jobTaskCardBoard.get,
    );
    return response.data;
  },

  updateJobTaskCardBoardState: async (
    state: JobTaskCardBoardState,
  ): Promise<JobTaskCardBoardState> => {
    const response = await myAxios.put<JobTaskCardBoardState>(
      config.apiPaths.jobTaskCardBoard.update,
      state,
    );
    return response.data;
  },
};
