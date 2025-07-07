import { PlatformKey } from "./platformInfo";

// 矩阵账号类型
export type MatrixAccountType = {
  id: string;
  name: string;
  description: string;
  platforms: Record<PlatformKey, Record<string, string>>;
};
