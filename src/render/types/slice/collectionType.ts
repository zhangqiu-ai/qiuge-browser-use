import { MatrixAccountType } from "./matrixAccountType";

// 视频发送到平台的数据类型
export interface videosToPlatformData {
  xhs: {
    title: string;
    tags: string[];
    description: string;
    cover: string;
    collectionName: string;
    link: string;
    activityName: string;
    isOriginal: boolean;
  };
  wechat: {
    title: string;
    tags: string[];
    description: string;
    cover: string;
    collectionName: string;
    link: string;
    activityName: string;
    isOriginal: boolean;
  };
  douyin: {
    title: string;
    tags: string[];
    description: string;
    cover: string;
    collectionName: string;
    activityName: string;
    isOriginal: boolean;
    hotSpot: string;
    allowSave: boolean;
    whoCanSee: 0 | 1 | 2;
  };
  kuaishou: {
    title: string;
    tags: string[];
    description: string;
    cover: string;
    collectionName: string;
    activityName: string;
    isOriginal: boolean;
    hotSpot: string;
    allowSave: boolean;
    whoCanSee: 0 | 1 | 2;
  };
  bilibili: {
    title: string;
    tags: string[];
    description: string;
    cover: string;
    collectionName: string;
    activityName: string;
    isOriginal: boolean;
    hotSpot: string;
    allowSave: boolean;
    whoCanSee: 0 | 1 | 2;
  };
}

// 合集状态
export enum CollectionStatus {
  PENDING = "pending",
  PUBLISHED = "published",
  REJECTED = "rejected",
}

// 视频合集类型
export interface CollectionType {
  id: string;
  title: string;
  description: string;
  dirPath: string;
  status: CollectionStatus;
  createTime: string;
  updateTime: string;
  coverUrl: string;
  videosToPlatformData: videosToPlatformData;
  matrixAccountId?: string;
  matrixAccount?: MatrixAccountType;
}
