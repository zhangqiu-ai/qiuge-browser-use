import { PlatformCode } from "..";

//TODO 请求参数类型

// 平台信息类型
export interface PlatformInfoType {
  publishTitle: string;
  description: string;
  platformCode: PlatformCode;
  xhs_tags: string[];
  xhs_collection: string;
}

// 发布请求参数类型
export interface PublishParams {
  publishId: string;
  filePath: string;
  platformInfos: PlatformInfoType[];
  matrixAccountId: string;
}

//TODO 响应参数类型

// 发布响应参数类型
export interface PublishResponse {
  data: {
    publish_id: string;
  };
}
