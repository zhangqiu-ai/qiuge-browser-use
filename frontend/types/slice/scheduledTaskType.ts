import { FrequencyValueType } from "./timerType";
import { OneTimeValueType } from "./timerType";
import { videoWorkFileType } from "./videoWorkType";
import { CollectionType } from "./collectionType";

export interface ScheduledTaskType {
  id?: string;
  key: string;
  name: string;
  type: "周期性" | "一次性";
  application?: string;
  video?: string | videoWorkFileType;
  collection?: CollectionType;
  frequency?: FrequencyValueType;
  oneTime?: OneTimeValueType;
  status: "运行中" | "待执行" | "已停止";
  enabled: boolean;
  publishCount?: number;
}
