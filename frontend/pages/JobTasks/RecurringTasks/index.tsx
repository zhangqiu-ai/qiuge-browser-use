import { memo } from "react";
import { Alert, Card, Typography } from "antd";
import { SyncOutlined } from "@ant-design/icons";

const { Title, Paragraph } = Typography;

export const RecurringTasks = memo(() => {
  return (
    <div
      style={{ padding: 24, backgroundColor: "#fafafa", minHeight: "100vh" }}
    >
      <Card
        style={{
          borderRadius: 12,
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
        }}
      >
        <div style={{ textAlign: "center", padding: "40px 20px" }}>
          <SyncOutlined
            style={{ fontSize: 64, color: "#52c41a", marginBottom: 24 }}
          />
          <Title level={3}>循环任务</Title>
          <Paragraph
            type="secondary"
            style={{ maxWidth: 400, margin: "0 auto" }}
          >
            循环任务模块用于管理周期性重复执行的任务。此功能正在开发中，敬请期待。
          </Paragraph>
          <Alert
            message="功能开发中"
            description="循环任务管理功能即将上线，将支持按日、周、月等周期自动创建和执行任务。"
            type="info"
            showIcon
            style={{ marginTop: 24, maxWidth: 500, margin: "24px auto 0" }}
          />
        </div>
      </Card>
    </div>
  );
});

RecurringTasks.displayName = "RecurringTasks";
