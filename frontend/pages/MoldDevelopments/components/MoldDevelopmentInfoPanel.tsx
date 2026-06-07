import { memo, useMemo } from "react";
import {
  Button,
  Descriptions,
  Empty,
  Progress,
  Space,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from "@/components/ui/antCompat";
import dayjs from "dayjs";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { Project } from "../../../api/slice/project/types";
import {
  developmentHistoryActionLabels,
  developmentStageColors,
  developmentStageLabels,
  developmentStatusColors,
  developmentStatusLabels,
} from "../../../common/constants/moldDevelopment";

interface MoldDevelopmentInfoPanelProps {
  development: MoldDevelopment;
  molds: Mold[];
  projects: Project[];
  users: any[];
  onOpenMold?: (mold: Mold) => void;
}

export const MoldDevelopmentInfoPanel = memo(
  ({
    development,
    molds,
    projects,
    users,
    onOpenMold,
  }: MoldDevelopmentInfoPanelProps) => {
    const mold = molds.find((item) => item.id === development.mold_id) || null;
    const project =
      projects.find((item) => item.id === development.project_id) || null;
    const assignedUser =
      users.find((item) => item.id === development.assigned_to_id) || null;

    const historyItems = useMemo(
      () =>
        (development.history || []).map((item) => ({
          key: item.id,
          children: (
            <div style={{ display: "grid", gap: 4 }}>
              <Typography.Text strong>
                {developmentHistoryActionLabels[item.action] || item.summary}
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
      [development.history],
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
                  <Tag color="blue">{development.development_number}</Tag>
                  <Tag
                    color={
                      developmentStageColors[development.stage] || "default"
                    }
                  >
                    {developmentStageLabels[development.stage] ||
                      development.stage}
                  </Tag>
                  <Tag
                    color={
                      developmentStatusColors[development.status] || "default"
                    }
                  >
                    {developmentStatusLabels[development.status] ||
                      development.status}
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
                      development.mold_id
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="项目">
                    {project
                      ? `${project.project_number} ${project.name}`
                      : "未关联"}
                  </Descriptions.Item>
                  <Descriptions.Item label="负责人">
                    {assignedUser
                      ? assignedUser.nickname ||
                        assignedUser.username ||
                        assignedUser.full_name
                      : "未分配"}
                  </Descriptions.Item>
                  <Descriptions.Item label="进度">
                    <Progress
                      percent={development.progress}
                      size="small"
                      status={
                        development.status === "completed"
                          ? "success"
                          : "active"
                      }
                    />
                  </Descriptions.Item>
                  <Descriptions.Item label="计划开始时间">
                    {renderDate(development.planned_start_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="计划完成时间">
                    {renderDate(development.planned_end_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="实际开始时间">
                    {renderDate(development.actual_start_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="实际完成时间">
                    {renderDate(development.actual_end_date)}
                  </Descriptions.Item>
                  <Descriptions.Item label="延期天数">
                    {development.delay_days || 0}
                  </Descriptions.Item>
                  <Descriptions.Item label="备注">
                    {development.notes || "无"}
                  </Descriptions.Item>
                </Descriptions>
              </div>
            ),
          },
          {
            key: "process",
            label: "过程记录",
            children: (
              <div style={{ display: "grid", gap: 16 }}>
                <div style={{ display: "grid", gap: 8 }}>
                  <Typography.Text strong>问题记录</Typography.Text>
                  {development.issues?.length ? (
                    development.issues.map((issue, index) => (
                      <div
                        key={`${issue.description || "issue"}-${index}`}
                        style={{
                          padding: 12,
                          borderRadius: 16,
                          border: "1px solid var(--border-default)",
                          background: "var(--surface-2)",
                        }}
                      >
                        <Space wrap size={[8, 8]}>
                          <Typography.Text strong>
                            {issue.description || `问题 ${index + 1}`}
                          </Typography.Text>
                          {issue.severity ? (
                            <Tag>{String(issue.severity)}</Tag>
                          ) : null}
                          {issue.status ? (
                            <Tag>{String(issue.status)}</Tag>
                          ) : null}
                        </Space>
                        {issue.solution ? (
                          <Typography.Paragraph
                            style={{ marginTop: 8, marginBottom: 0 }}
                          >
                            {String(issue.solution)}
                          </Typography.Paragraph>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <Empty
                      description="暂无问题记录"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                  )}
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  <Typography.Text strong>附件</Typography.Text>
                  {development.attachments?.length ? (
                    development.attachments.map((attachment, index) => (
                      <div
                        key={`${attachment.name || "attachment"}-${index}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: 12,
                          borderRadius: 16,
                          border: "1px solid var(--border-default)",
                          background: "var(--surface-2)",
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

MoldDevelopmentInfoPanel.displayName = "MoldDevelopmentInfoPanel";
