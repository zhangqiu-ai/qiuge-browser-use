import { myAxios } from "../../../common/utils";
import { CountResponse } from "../types";
import {
  Supplier,
  SupplierQuery,
  SupplierCreate,
  SupplierUpdate,
} from "./types";

export const listSuppliers = async (
  params?: SupplierQuery,
): Promise<CountResponse<Supplier>> => {
  const response = await myAxios.get<CountResponse<Supplier>>(
    "/api/v1/suppliers/",
    { params },
  );
  return response.data;
};

export const listSuppliersSimple = async (): Promise<Supplier[]> => {
  const response = await myAxios.get<Supplier[]>("/api/v1/suppliers/simple");
  return response.data;
};

export const getSupplier = async (id: string): Promise<Supplier> => {
  const response = await myAxios.get<Supplier>(`/api/v1/suppliers/${id}`);
  return response.data;
};

export const createSupplier = async (
  data: SupplierCreate,
): Promise<Supplier> => {
  const response = await myAxios.post<Supplier>("/api/v1/suppliers/", data);
  return response.data;
};

export const updateSupplier = async (
  id: string,
  data: SupplierUpdate,
): Promise<Supplier> => {
  const response = await myAxios.put<Supplier>(`/api/v1/suppliers/${id}`, data);
  return response.data;
};

export const deleteSupplier = async (id: string): Promise<void> => {
  await myAxios.delete(`/api/v1/suppliers/${id}`);
};
