import { memo } from "react";
import { Modal, Button, Descriptions, Tag, Progress, Timeline } from "@/components/ui/antCompat";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import dayjs from "dayjs";

interface MoldDevelopmentModalsProps {
  // 开发详情Modal
  isDevelopmentModalVisible: boolean;
  selectedDevelopment: MoldDevelopment | null;
  molds: any[];
  users: any[];
  onDevelopmentModalClose: () => void;
}

export const MoldDevelopmentModals = memo(
  ({
    isDevelopmentModalVisible,
    selectedDevelopment,
    molds,
    users,
    onDevelopmentModalClose,
  }: MoldDevelopmentModalsProps) => {
    // 获取模具信息
    const getMoldInfo = (moldId: string) => {
      const mold = molds.find((m) => m.id === moldId);
      return mold ? `${mold.mold_name} (${mold.mold_number})` : moldId;
    };

    // 获取负责人信息
    const getAssignedToInfo = (assignedToId: string) => {
      if (!assignedToId) return "未分配";
      const user = users.find((u) => u.id === assignedToId);
      return user ? user.nickname || user.username || user.full_name : "未找到";
    };

    // 开发阶段中文映射
    const getStageText = (stage: string): string => {
      const stageMap: Record<string, string> = {
        design: "设计阶段",
        design_review: "设计评审",
        material_preparation: "材料准备",
        rough_machining: "粗加工",
        fine_machining: "精加工",
        heat_treatment: "热处理",
        assembly: "装配",
        trial_preparation: "试模准备",
        trial: "试模",
        modification: "修改",
        acceptance: "验收",
      };
      return stageMap[stage] || stage;
    };

    // 状态中文映射
    const getStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        not_started: "未开始",
        in_progress: "进行中",
        delayed: "延期",
        blocked: "阻塞",
        completed: "已完成",
      };
      return statusMap[status] || status;
    };

    const getStatusColor = (status: string): string => {
      const colorMap: Record<string, string> = {
        not_started: "default",
        in_progress: "blue",
        delayed: "orange",
        blocked: "red",
        completed: "green",
      };
      return colorMap[status] || "default";
    };

    const getStageColor = (stage: string): string => {
      const colorMap: Record<string, string> = {
        design: "purple",
        design_review: "geekblue",
        material_preparation: "cyan",
        rough_machining: "blue",
        fine_machining: "green",
        heat_treatment: "orange",
        assembly: "gold",
        trial_preparation: "lime",
        trial: "magenta",
        modification: "red",
        acceptance: "green",
      };
      return colorMap[stage] || "default";
    };

    return (
      <>
        {/* 开发详情 Modal */}
        <Modal
          title="模具开发详情"
          open={isDevelopmentModalVisible}
          onCancel={onDevelopmentModalClose}
          footer={[
            <Button key="close" onClick={onDevelopmentModalClose}>
              关闭
            </Button>,
          ]}
          width={900}
        >
          {selectedDevelopment && (
            <div>
              <Descriptions bordered column={2}>
                <Descriptions.Item label="模具" span={2}>
                  {getMoldInfo(selectedDevelopment.mold_id)}
                </Descriptions.Item>
                <Descriptions.Item label="开发阶段">
                  <Tag color={getStageColor(selectedDevelopment.stage)}>
                    {getStageText(selectedDevelopment.stage)}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={getStatusColor(selectedDevelopment.status)}>
                    {getStatusText(selectedDevelopment.status)}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="进度" span={2}>
                  <Progress
                    percent={selectedDevelopment.progress}
                    status={
                      selectedDevelopment.progress === 100
                        ? "success"
                        : "active"
                    }
                  />
                </Descriptions.Item>
                <Descriptions.Item label="延期天数">
                  <span
                    style={{
                      color:
                        selectedDevelopment.delay_days > 0
                          ? "#ff4d4f"
                          : "#52c41a",
                    }}
                  >
                    {selectedDevelopment.delay_days > 0
                      ? `+${selectedDevelopment.delay_days}天`
                      : "按时"}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="负责人">
                  {getAssignedToInfo(selectedDevelopment.assigned_to_id || "")}
                </Descriptions.Item>
                <Descriptions.Item label="计划开始日期">
                  {selectedDevelopment.planned_start_date
                    ? dayjs(selectedDevelopment.planned_start_date).format(
                        "YYYY-MM-DD",
                      )
                    : "-"}
                </Descriptions.Item>
                <Descriptions.Item label="计划结束日期">
                  {selectedDevelopment.planned_end_date
                    ? dayjs(selectedDevelopment.planned_end_date).format(
                        "YYYY-MM-DD",
                      )
                    : "-"}
                </Descriptions.Item>
                <Descriptions.Item label="实际开始日期">
                  {selectedDevelopment.actual_start_date
                    ? dayjs(selectedDevelopment.actual_start_date).format(
                        "YYYY-MM-DD",
                      )
                    : "-"}
                </Descriptions.Item>
                <Descriptions.Item label="实际结束日期">
                  {selectedDevelopment.actual_end_date
                    ? dayjs(selectedDevelopment.actual_end_date).format(
                        "YYYY-MM-DD",
                      )
                    : "-"}
                </Descriptions.Item>
                {selectedDevelopment.notes && (
                  <Descriptions.Item label="备注" span={2}>
                    {selectedDevelopment.notes}
                  </Descriptions.Item>
                )}
              </Descriptions>

              {/* 问题列表 */}
              {selectedDevelopment.issues &&
                selectedDevelopment.issues.length > 0 && (
                  <div style={{ marginTop: 24 }}>
                    <h4>相关问题</h4>
                    <Timeline>
                      {selectedDevelopment.issues.map((issue, index) => (
                        <Timeline.Item
                          key={index}
                          color={
                            issue.severity === "high"
                              ? "red"
                              : issue.severity === "medium"
                                ? "orange"
                                : "blue"
                          }
                        >
                          <div>
                            <strong>
                              {issue.description || `问题 ${index + 1}`}
                            </strong>
                            {issue.status && (
                              <Tag style={{ marginLeft: 8 }}>
                                {issue.status}
                              </Tag>
                            )}
                          </div>
                          {issue.solution && (
                            <div style={{ marginTop: 4, color: "#666" }}>
                              解决方案：{issue.solution}
                            </div>
                          )}
                        </Timeline.Item>
                      ))}
                    </Timeline>
                  </div>
                )}

              {/* 附件列表 */}
              {selectedDevelopment.attachments &&
                selectedDevelopment.attachments.length > 0 && (
                  <div style={{ marginTop: 24 }}>
                    <h4>相关附件</h4>
                    <div>
                      {selectedDevelopment.attachments.map(
                        (attachment, index) => (
                          <div key={index} style={{ marginBottom: 8 }}>
                            <a
                              href={attachment.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {attachment.name || `附件 ${index + 1}`}
                            </a>
                            {attachment.type && (
                              <Tag style={{ marginLeft: 8 }}>
                                {attachment.type}
                              </Tag>
                            )}
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}
            </div>
          )}
        </Modal>
      </>
    );
  },
);

MoldDevelopmentModals.displayName = "MoldDevelopmentModals";
