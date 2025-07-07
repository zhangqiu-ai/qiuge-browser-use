import { Dayjs } from "dayjs";

export interface OneTimeValueType {
  datetime: Dayjs;
}

export interface FrequencyValueType {
  type: FrequencyType;
  values: {
    minutes?: number;
    hours?: number;
    days?: string[];
    month?: number;
    expression?: string;
  };
}

export type FrequencyType =
  | "每分"
  | "每时"
  | "每天"
  | "每周"
  | "每月"
  | "每年"
  | "高级";
