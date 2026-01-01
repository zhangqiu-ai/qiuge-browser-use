import { memo } from "react";
import { Modal, Descriptions, Tag, Image } from "antd";
import dayjs from "dayjs";
import { JobTask } from "../../../../api/slice/job-task/types";
import { getEnvironment } from "../../../../common/utils/slice/getEnvironment";
import { useAuthStore } from "../../../../stores/slice/useAuthStore";
import { myAxios } from "../../../../common/utils";

interface JobTaskModalsProps {
  isTaskModalVisible: boolean;
  selectedTask: JobTask | null;
  onCloseTaskModal: () => void;
  molds: any[];
  products: any[];
  users: any[];
}

export const JobTaskModals = memo(
  ({
    isTaskModalVisible,
    selectedTask,
    onCloseTaskModal,
    molds,
    products,
    users,
  }: JobTaskModalsProps) => {
    const tokenFromStore = useAuthStore((state) => state.token);
    const token =
      tokenFromStore ||
      (() => {
        try {
          const raw = localStorage.getItem("auth-storage");
          if (!raw) return "";
          const parsed = JSON.parse(raw);
          return parsed?.state?.token || "";
        } catch {
          return "";
        }
      })();

    const apiBaseUrl = (() => {
      const axiosBase = myAxios.defaults.baseURL;
      const envBase = getEnvironment.getUrl();
      const winBase =
        typeof window !== "undefined" ? window.location.origin : undefined;
      const base = axiosBase || envBase || winBase || "";
      return base.replace(/\/$/, "");
    })();
    const buildImageSrc = (img: any) => {
      if (!img) return undefined;
      const rawUrl = img.url
        ? img.url.startsWith("http")
          ? img.url
          : `${apiBaseUrl}${img.url}`
        : img.base64;
      if (!rawUrl) return undefined;
      if (img.url && token) {
        const sep = rawUrl.includes("?") ? "&" : "?";
        return `${rawUrl}${sep}token=${token}`;
      }
      return rawUrl;
    };

    if (!selectedTask) return null;

    const mold = molds.find((m) => m.id === selectedTask.mold_id);
    const product = products.find((p) => p.id === selectedTask.product_id);
    const assignedUser = users.find(
      (u) => u.id === selectedTask.assigned_to_id,
    );
    const handoverUser = users.find(
      (u) => u.id === selectedTask.handover_user_id,
    );

    // 状态颜色映射
    const getStatusColor = (status: string): string => {
      const colorMap: Record<string, string> = {
        in_progress: "blue",
        pending: "orange",
        paused: "red",
        completed: "green",
        archived: "default",
        discarded: "default",
        other: "purple",
      };
      return colorMap[status] || "default";
    };

    // 状态中文映射
    const getStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        in_progress: "进行中",
        pending: "等待中",
        paused: "暂停中",
        completed: "完成",
        archived: "已归档",
        discarded: "废弃",
        other: "其它",
      };
      return statusMap[status] || status;
    };

    // 产品更新状态中文映射
    const getProductUpdateStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        updated: "已更新",
        not_required: "无需更新",
        pending: "待更新",
      };
      return statusMap[status] || status;
    };

    // 图纸上传状态中文映射
    const getDrawingUploadStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        pending: "待上传",
        uploaded: "已上传",
      };
      return statusMap[status] || status;
    };

    // 优先级中文映射
    const getPriorityText = (priority: string): string => {
      const priorityMap: Record<string, string> = {
        low: "低",
        medium: "中",
        high: "高",
        urgent: "紧急",
      };
      return priorityMap[priority] || priority;
    };

    // 优先级颜色映射
    const getPriorityColor = (priority: string): string => {
      const colorMap: Record<string, string> = {
        low: "default",
        medium: "blue",
        high: "orange",
        urgent: "red",
      };
      return colorMap[priority] || "default";
    };

    return (
      <Modal
        title="任务详情"
        open={isTaskModalVisible}
        onCancel={onCloseTaskModal}
        footer={null}
        width={800}
      >
        <Descriptions bordered column={2} size="small">
          <Descriptions.Item label="任务标题" span={2}>
            {selectedTask.title}
          </Descriptions.Item>

          <Descriptions.Item label="任务内容" span={2}>
            {selectedTask.task_content}
          </Descriptions.Item>

          <Descriptions.Item label="优先级">
            <Tag color={getPriorityColor(selectedTask.priority)}>
              {getPriorityText(selectedTask.priority)}
            </Tag>
          </Descriptions.Item>

          <Descriptions.Item label="状态">
            <Tag color={getStatusColor(selectedTask.status)}>
              {getStatusText(selectedTask.status)}
            </Tag>
          </Descriptions.Item>

          {selectedTask.notes && (
            <Descriptions.Item label="备注" span={2}>
              {selectedTask.notes}
            </Descriptions.Item>
          )}

          <Descriptions.Item label="是否更新产品">
            <Tag
              color={
                selectedTask.product_update_status === "updated"
                  ? "green"
                  : "orange"
              }
            >
              {getProductUpdateStatusText(selectedTask.product_update_status)}
            </Tag>
          </Descriptions.Item>

          <Descriptions.Item label="是否上传图纸">
            <Tag
              color={
                selectedTask.drawing_upload_status === "uploaded"
                  ? "green"
                  : "orange"
              }
            >
              {getDrawingUploadStatusText(selectedTask.drawing_upload_status)}
            </Tag>
          </Descriptions.Item>

          <Descriptions.Item label="模具">
            {mold ? `${mold.mold_name} (${mold.mold_number})` : "未选择"}
          </Descriptions.Item>

          <Descriptions.Item label="产品">
            {product
              ? `${product.product_name} (${product.product_number})`
              : "未选择"}
          </Descriptions.Item>

          <Descriptions.Item label="负责人">
            {assignedUser?.nickname || assignedUser?.username || "未分配"}
          </Descriptions.Item>

          <Descriptions.Item label="交接人">
            {handoverUser?.nickname || handoverUser?.username || "无"}
          </Descriptions.Item>

          <Descriptions.Item label="接手时间">
            {dayjs(selectedTask.accepted_at).format("YYYY-MM-DD HH:mm:ss")}
          </Descriptions.Item>

          <Descriptions.Item label="要求完成时间">
            {selectedTask.required_completion_at
              ? dayjs(selectedTask.required_completion_at).format("YYYY-MM-DD")
              : "未设置"}
          </Descriptions.Item>

          <Descriptions.Item label="计划完成时间">
            {selectedTask.planned_completion_at
              ? dayjs(selectedTask.planned_completion_at).format("YYYY-MM-DD")
              : "未设置"}
          </Descriptions.Item>

          <Descriptions.Item label="实际完成时间">
            {selectedTask.actual_completion_at
              ? dayjs(selectedTask.actual_completion_at).format("YYYY-MM-DD")
              : "未完成"}
          </Descriptions.Item>

          <Descriptions.Item label="创建时间">
            {dayjs(selectedTask.created_at).format("YYYY-MM-DD HH:mm:ss")}
          </Descriptions.Item>

          <Descriptions.Item label="更新时间">
            {dayjs(selectedTask.updated_at).format("YYYY-MM-DD HH:mm:ss")}
          </Descriptions.Item>
        </Descriptions>

        {selectedTask.images && selectedTask.images.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <h4>相关文件：</h4>
            <Image.PreviewGroup>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {selectedTask.images
                  .map((img, index: number) => {
                    const src = buildImageSrc(img);
                    if (!src) return null;
                    return (
                      <div key={index} style={{ textAlign: "center" }}>
                        <Image
                          width={100}
                          height={100}
                          src={src}
                          style={{
                            objectFit: "cover",
                            border: "1px solid #d9d9d9",
                            borderRadius: 4,
                          }}
                          alt={img.name}
                        />
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#666",
                            marginTop: 4,
                            maxWidth: 100,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {img.name}
                        </div>
                        <div style={{ fontSize: "10px", color: "#999" }}>
                          {img.size ? `${(img.size / 1024).toFixed(1)}KB` : ""}
                          {img.upload_time &&
                            ` • ${new Date(img.upload_time).toLocaleString()}`}
                        </div>
                      </div>
                    );
                  })
                  .filter(Boolean)}
              </div>
            </Image.PreviewGroup>
          </div>
        )}
      </Modal>
    );
  },
);

JobTaskModals.displayName = "JobTaskModals";
