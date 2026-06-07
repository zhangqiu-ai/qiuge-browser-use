import { Modal, Descriptions, Tag } from "@/components/ui/antCompat";
import { MoldModification } from "../../../api";
import { Mold } from "../../../api/slice/mold/types";

interface MoldModificationModalsProps {
  isModificationModalVisible: boolean;
  selectedModification: MoldModification | null;
  onCloseModificationModal: () => void;
  molds: Mold[];
  users: any[];
}

export const MoldModificationModals = ({
  isModificationModalVisible,
  selectedModification,
  onCloseModificationModal,
  molds,
  users,
}: MoldModificationModalsProps) => {
  // 获取模具信息
  const getMoldInfo = (moldId: string): string => {
    const mold = molds.find((m) => m.id === moldId);
    return mold ? `${mold.mold_name} (${mold.mold_number})` : moldId;
  };

  // 获取负责人信息
  const getAssignedToInfo = (assignedToId: string) => {
    if (!assignedToId) return "未分配";
    const user = users.find((u) => u.id === assignedToId);
    return user ? user.nickname || user.username || user.full_name : "未找到";
  };

  // 改模原因类型中文映射
  const getReasonTypeText = (reasonType: string): string => {
    const reasonMap: Record<string, string> = {
      design_change: "设计变更",
      quality_issue: "质量问题",
      optimization: "优化改善",
      wear_repair: "磨损修复",
      customer_request: "客户要求",
      other: "其他原因",
    };
    return reasonMap[reasonType] || reasonType;
  };

  // 状态中文映射
  const getStatusText = (status: string): string => {
    const statusMap: Record<string, string> = {
      pending: "待处理",
      approved: "已批准",
      in_progress: "进行中",
      completed: "已完成",
      cancelled: "已取消",
      on_hold: "暂停",
    };
    return statusMap[status] || status;
  };

  // 状态颜色映射
  const getStatusColor = (status: string): string => {
    const colorMap: Record<string, string> = {
      pending: "default",
      approved: "processing",
      in_progress: "processing",
      completed: "success",
      cancelled: "error",
      on_hold: "warning",
    };
    return colorMap[status] || "default";
  };

  // 优先级中文映射
  const getPriorityText = (priority: number): string => {
    const priorityMap: Record<number, string> = {
      0: "低",
      1: "中",
      2: "高",
      3: "紧急",
    };
    return priorityMap[priority] || priority.toString();
  };

  // 优先级颜色映射
  const getPriorityColor = (priority: number): string => {
    const colorMap: Record<number, string> = {
      0: "default",
      1: "processing",
      2: "warning",
      3: "error",
    };
    return colorMap[priority] || "default";
  };

  return (
    <Modal
      title="改模记录详情"
      open={isModificationModalVisible}
      onCancel={onCloseModificationModal}
      footer={null}
      width={800}
    >
      {selectedModification && (
        <Descriptions bordered column={2}>
          <Descriptions.Item label="改模编号" span={2}>
            {selectedModification.modification_number}
          </Descriptions.Item>

          <Descriptions.Item label="模具" span={2}>
            {getMoldInfo(selectedModification.mold_id)}
          </Descriptions.Item>

          <Descriptions.Item label="改模原因类型">
            <Tag color="blue">
              {getReasonTypeText(selectedModification.reason_type)}
            </Tag>
          </Descriptions.Item>

          <Descriptions.Item label="状态">
            <Tag color={getStatusColor(selectedModification.status)}>
              {getStatusText(selectedModification.status)}
            </Tag>
          </Descriptions.Item>

          <Descriptions.Item label="优先级">
            <Tag color={getPriorityColor(selectedModification.priority)}>
              {getPriorityText(selectedModification.priority)}
            </Tag>
          </Descriptions.Item>

          <Descriptions.Item label="负责人">
            {getAssignedToInfo(selectedModification.assigned_to_id || "")}
          </Descriptions.Item>

          <Descriptions.Item label="预估成本">
            {selectedModification.estimated_cost
              ? `¥${selectedModification.estimated_cost}`
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="实际成本">
            {selectedModification.actual_cost
              ? `¥${selectedModification.actual_cost}`
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="计划开始日期">
            {selectedModification.planned_start_date
              ? new Date(
                  selectedModification.planned_start_date,
                ).toLocaleDateString()
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="计划结束日期">
            {selectedModification.planned_end_date
              ? new Date(
                  selectedModification.planned_end_date,
                ).toLocaleDateString()
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="实际开始日期">
            {selectedModification.actual_start_date
              ? new Date(
                  selectedModification.actual_start_date,
                ).toLocaleDateString()
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="实际结束日期">
            {selectedModification.actual_end_date
              ? new Date(
                  selectedModification.actual_end_date,
                ).toLocaleDateString()
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="改模原因描述" span={2}>
            {selectedModification.reason_description || "-"}
          </Descriptions.Item>

          <Descriptions.Item label="验证方法" span={2}>
            {selectedModification.verification_method || "-"}
          </Descriptions.Item>

          <Descriptions.Item label="备注" span={2}>
            {selectedModification.notes || "-"}
          </Descriptions.Item>

          <Descriptions.Item label="创建时间">
            {selectedModification.created_at
              ? new Date(selectedModification.created_at).toLocaleString()
              : "-"}
          </Descriptions.Item>

          <Descriptions.Item label="更新时间">
            {selectedModification.updated_at
              ? new Date(selectedModification.updated_at).toLocaleString()
              : "-"}
          </Descriptions.Item>
        </Descriptions>
      )}
    </Modal>
  );
};
