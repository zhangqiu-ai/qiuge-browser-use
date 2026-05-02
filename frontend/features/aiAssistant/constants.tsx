import {
  BarChartOutlined,
  BulbOutlined,
  FileSearchOutlined,
  MessageOutlined,
} from "@ant-design/icons";
import type { ReactNode } from "react";

export type AiAssistantCard = {
  key: string;
  icon: ReactNode;
  promptKey: string;
};

export const AI_ASSISTANT_CARDS: AiAssistantCard[] = [
  { key: "qa", icon: <MessageOutlined />, promptKey: "qa" },
  {
    key: "taskAnalysis",
    icon: <FileSearchOutlined />,
    promptKey: "taskAnalysis",
  },
  {
    key: "dataInsights",
    icon: <BarChartOutlined />,
    promptKey: "dataInsights",
  },
  { key: "inspiration", icon: <BulbOutlined />, promptKey: "inspiration" },
];
