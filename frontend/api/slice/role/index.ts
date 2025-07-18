import { myAxios } from "../../../common/utils/slice/myAxios";
import { Role, RoleCreate, RoleUpdate, Permission } from "./types";
import config from "../../../../config";

const { role: roleApi } = config.apiPaths;

export const listRoles = async (
  params: { skip?: number; limit?: number } = {},
) => {
  const response = await myAxios.get<Role[]>(roleApi.getAll, { params });
  return response.data;
};

export const createRole = async (role: RoleCreate) => {
  const response = await myAxios.post<Role>(roleApi.create, role);
  return response.data;
};

export const getRole = async (id: string) => {
  const url = roleApi.getOne.replace("{id}", id);
  const response = await myAxios.get<Role>(url);
  return response.data;
};

export const updateRole = async (id: string, role: RoleUpdate) => {
  const url = roleApi.update.replace("{id}", id);
  const response = await myAxios.put<Role>(url, role);
  return response.data;
};

export const deleteRole = async (id: string) => {
  const url = roleApi.delete.replace("{id}", id);
  const response = await myAxios.delete(url);
  return response.data;
};

export const listPermissions = async () => {
  const response = await myAxios.get<Permission[]>(roleApi.getPermissions);
  return response.data;
};
