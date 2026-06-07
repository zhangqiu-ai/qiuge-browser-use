import { Badge, Tooltip } from "@/components/ui/antCompat";
import { useTranslation } from "react-i18next";
import type { TaskStatus } from "../../../api/slice/cronTask/types";

interface StatusBadgeProps {
  status: TaskStatus;
}

const StatusBadge = ({ status }: StatusBadgeProps) => {
  const { t } = useTranslation();

  const getStatusConfig = (status: TaskStatus) => {
    switch (status) {
      case "running":
        return {
          color: "#52c41a",
          text: t("running"),
          dot: true,
          status: "processing" as const,
        };
      case "paused":
        return {
          color: "#faad14",
          text: t("paused"),
          dot: true,
          status: "warning" as const,
        };
      case "error":
        return {
          color: "#f5222d",
          text: t("error"),
          dot: true,
          status: "error" as const,
        };
      case "completed":
        return {
          color: "#1890ff",
          text: t("completed"),
          dot: true,
          status: "success" as const,
        };
      default:
        return {
          color: "#d9d9d9",
          text: status,
          dot: true,
          status: "default" as const,
        };
    }
  };

  const config = getStatusConfig(status);

  return (
    <Tooltip title={config.text}>
      <Badge status={config.status} text={config.text} />
    </Tooltip>
  );
};

export default StatusBadge;
