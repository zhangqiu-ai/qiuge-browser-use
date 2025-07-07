import { CollectionType, videosToPlatformData } from "./collectionType";

// 视频数据类型
export interface videoWorkFileType {
  id: string;
  filename: string;
  videoPath: string;
  videoDirPath: string;
  coverPath: string;
  status: string;
  collectionTitle: string;
  collectionId: string;
  collectionData: CollectionType;
  collectionDirPath?: string;
}

// 视频合集数据类型
export interface videoWorkType {
  pending: videoWorkFileType[];
  published: videoWorkFileType[];
}

// 单个视频发布的数据类型
export interface oneVideoWorkPostType {
  filename: string;
  videoPath: string;
  videoDirPath: string;
  coverPath: string;
  status: string;
  collectionTitle: string;
  collectionId: string;
  videosToPlatformData: videosToPlatformData;
  matrixAccountId: string;
}
