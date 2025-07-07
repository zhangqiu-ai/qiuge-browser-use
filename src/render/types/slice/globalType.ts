import { MatrixAccountType } from "./matrixAccountType";

// 平台数据类型
export interface PlatformsType {
  [key: string]: {
    phone: string;
    cookie: string;
  };
}
// 账号数据类型
// export interface DataType {
//   id: string;
//   name: string;
//   description: string;
//   platforms: PlatformsType;
// }

// 账号数据类型
export interface AccountType {
  [key: string]: MatrixAccountType;
}
