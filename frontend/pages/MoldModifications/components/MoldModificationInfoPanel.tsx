import { memo, useMemo } from "react";
import {
  Button,
  Descriptions,
  Empty,
  Space,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from "@/components/ui/antCompat";
import dayjs from "dayjs";
import type { MoldModification } from "../../../api";
import type { Mold } from "../../../api/slice/mold/types";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import {
  modificationHistoryActionLabels,
  modificationPriorityColors,
  modificationPriorityLabels,
  modificationReasonLabels,
  modificationStatusColors,
  modificationStatusLabels,
} from "../../../common/constants/moldModification";

interface MoldModificationInfoPanelProps {
  modification: MoldModification;
  molds: Mold[];
  developments: MoldDevelopment[];
  users: any[];
  positions: any[];
  onOpenMold?: (mold: Mold) => void;
  onOpenDevelopment?: (development: MoldDevelopment) => void;
}

export const MoldModificationInfoPanel = memo(
  ({
    modification,
    molds,
    developments,
    users,
    positions,
    onOpenMold,
    onOpenDevelopment,
  }: MoldModificationInfoPanelProps) => {
    const mold = molds.find((item) => item.id === modification.mold_id) || null;
    const development =
      developments.find((item) => item.id === modification.development_id) ||
      null;
    const assignedUser =
      users.find((item) => item.id === modification.assigned_to_id) || null;

    const historyItems = useMemo(
      () =>
        (modification.history || []).map((item) => ({
          key: item.id,
          children: (
            <div style={{ display: "grid", gap: 4 }}>
              <Typography.Text strong>
                {modificationHistoryActionLabels[item.action] || item.summary}
              </Typography.Text>
              <Typography.Text style={{ color: "var(--text-secondary)" }}>
                {item.summary}
              </Typography.Text>
              <Typography.Text
                style={{ color: "var(--text-muted)", fontSize: 12 }}
              >
                {dayjs(item.created_at).format("YYYY-MM-DD HH:mm")}
              </Typography.Text>
            </div>
          ),
        })),
      [modification.history],
    );

    const renderDate = (value?: string | null) =>
      value ? dayjs(value).format("YYYY-MM-DD HH:mm") : "未设置";

    return (
      <Tabs
        defaultActiveKey="basic"
        items={[
          {
            key: "basic",
            label: "基本信息",
            children: (
              <div style={{ display: "grid", gap: 16 }}>
                <Space wrap size={[8, 8]}>
                  <Tag color="blue">{modification.modification_number}</Tag>
                  <Tag
                    color={
                      modificationStatusColors[modification.status] || "default"
                    }
                  >
                    {modificationStatusLabels[modification.status] ||
                      modification.status}
                  </Tag>
                  <Tag
                    color={
                      modificationPriorityColors[modification.priority] ||
                      "default"
                    }
                  >
                    {modificationPriorityLabels[modification.priority] ||
                      modification.priority}
                  </Tag>
                </Space>
                <Descriptions bordered column={2} size="small">
                  <Descriptions.Item label="模具">
                    {mold ? (
                      onOpenMold ? (
                        <Button
                          type="link"
                          size="small"
                          style={{ paddingInline: 0 }}
                          onClick={() => onOpenMold(mold)}
                        >
                          {mold.mold_number} {mold.mold_name}
                        </Button>
                      ) : (
                        `${mold.mold_number} ${mold.mold_name}`
                      )
                    ) : (
                      modification.mold_id
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="关联开发单">
                    {development ? (
                      onOpenDevelopment ? (
                        <Button
                          type="link"
                          size="small"
                          style={{ paddingInline: 0 }}
                          onClick={() => onOpenDevelopment(development)}
                        >
                          {development.development_number}
                        </Button>
                      ) : (
                        development.development_number
                      )
                    ) : (
                      "未关联"
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="修模原因">
                    {modificationReasonLabels[modification.reason_type] ||
                      modification.reason_type}
                  </Descriptions.Item>
                  <Descriptions.Item label="负责人">
                    {assignedUser
                      ? assignedUser.nickname ||
                        assignedUser.username ||
                        assignedUser.full_name
                      : "未分配"}
                  </Descriptions.Item>
                  <Descriptions.Item label="计划开始时间">
                    {renderDate(modification.planned_start_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="计划完成时间">
                    {renderDate(modification.planned_end_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="实际开始时间">
                    {renderDate(modification.actual_start_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="实际完成时间">
                    {renderDate(modification.actual_end_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="预估成本">
                    {modification.estimated_cost
                      ? `¥${modification.estimated_cost}`
                      : "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="实际成本">
                    {modification.actual_cost
                      ? `¥${modification.actual_cost}`
                      : "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="原因说明" span={2}>
                    {modification.reason_description}
                  </Descriptions.Item>
                  <Descriptions.Item label="备注" span={2}>
                    {modification.notes || "无"}
                  </Descriptions.Item>
                </Descriptions>
              </div>
            ),
          },
          {
            key: "proposal",
            label: "修模方案",
            children: (
              <div style={{ display: "grid", gap: 16 }}>
                <Descriptions bordered column={1} size="small">
                  <Descriptions.Item label="技术要求">
                    {modification.technical_requirements || "无"}
                  </Descriptions.Item>
                  <Descriptions.Item label="质量标准">
                    {modification.quality_standards || "无"}
                  </Descriptions.Item>
                  <Descriptions.Item label="验证方式">
                    {modification.verification_method || "无"}
                  </Descriptions.Item>
                  <Descriptions.Item label="验证结果">
                    {typeof modification.verification_result === "object"
                      ? modification.verification_result?.summary || "无"
                      : modification.verification_result || "无"}
                  </Descriptions.Item>
                </Descriptions>
                <div style={{ display: "grid", gap: 8 }}>
                  <Typography.Text strong>修模内容</Typography.Text>
                  {modification.modification_details?.length ? (
                    modification.modification_details.map((item, index) => (
                      <div
                        key={`${item.title || "detail"}-${index}`}
                        style={{
                          padding: 12,
                          borderRadius: 16,
                          border: "1px solid var(--border-default)",
                          background: "var(--surface-2)",
                        }}
                      >
                        <Typography.Text strong>
                          {String(item.title || `内容 ${index + 1}`)}
                        </Typography.Text>
                        <Typography.Paragraph
                          style={{ marginBottom: 0, marginTop: 8 }}
                        >
                          {String(item.description || "无描述")}
                        </Typography.Paragraph>
                      </div>
                    ))
                  ) : (
                    <Empty
                      description="暂无修模内容"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                  )}
                </div>
              </div>
            ),
          },
          {
            key: "execution",
            label: "执行与验证",
            children: (
              <div style={{ display: "grid", gap: 16 }}>
                <div style={{ display: "grid", gap: 8 }}>
                  <Typography.Text strong>协作人</Typography.Text>
                  {modification.assignees?.length ? (
                    modification.assignees.map((assignee) => {
                      const user = users.find(
                        (item) => item.id === assignee.user_id,
                      );
                      const position = positions.find(
                        (item) => item.id === assignee.position_id,
                      );
                      return (
                        <div
                          key={assignee.id}
                          style={{
                            padding: 12,
                            borderRadius: 16,
                            border: "1px solid var(--border-default)",
                            background: "var(--surface-2)",
                          }}
                        >
                          <Space wrap size={[8, 8]}>
                            <Typography.Text strong>
                              {user
                                ? user.nickname ||
                                  user.username ||
                                  user.full_name
                                : assignee.user_id}
                            </Typography.Text>
                            <Tag>{position?.name || assignee.position_id}</Tag>
                            {assignee.is_primary ? (
                              <Tag color="blue">主协作人</Tag>
                            ) : null}
                          </Space>
                          {assignee.notes ? (
                            <Typography.Paragraph
                              style={{ marginTop: 8, marginBottom: 0 }}
                            >
                              {assignee.notes}
                            </Typography.Paragraph>
                          ) : null}
                        </div>
                      );
                    })
                  ) : (
                    <Empty
                      description="暂无协作人"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                  )}
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  <Typography.Text strong>附件</Typography.Text>
                  {modification.attachments?.length ? (
                    modification.attachments.map((attachment, index) => (
                      <div
                        key={`${attachment.name || "attachment"}-${index}`}
                        style={{
                          padding: 12,
                          borderRadius: 16,
                          border: "1px solid var(--border-default)",
                          background: "var(--surface-2)",
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                        }}
                      >
                        <div style={{ display: "grid", gap: 4 }}>
                          <Typography.Text strong>
                            {String(attachment.name || `附件 ${index + 1}`)}
                          </Typography.Text>
                          <Typography.Text
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {String(attachment.type || "未分类")}
                          </Typography.Text>
                        </div>
                        {attachment.url ? (
                          <Button
                            type="link"
                            href={String(attachment.url)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            打开
                          </Button>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <Empty
                      description="暂无附件"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                  )}
                </div>
              </div>
            ),
          },
          {
            key: "history",
            label: "流程历史",
            children: historyItems.length ? (
              <Timeline items={historyItems} />
            ) : (
              <Empty
                description="暂无流程历史"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          },
        ]}
      />
    );
  },
);

MoldModificationInfoPanel.displayName = "MoldModificationInfoPanel";
