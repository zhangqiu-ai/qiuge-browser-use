import { Card, Col, Empty, Progress, Space, Typography } from "antd";
import { PieChartOutlined, BarChartOutlined } from "@ant-design/icons";

const { Text } = Typography;

interface TaskDistributionChartsProps {
  stats: {
    statusDist: {
      key: string;
      label: string;
      color: string;
      count: number;
    }[];
    priorityDist: {
      key: string;
      label: string;
      color: string;
      count: number;
    }[];
    total: number;
  };
}

export const TaskDistributionCharts = ({
  stats,
}: TaskDistributionChartsProps) => {
  const cardStyle = {
    borderRadius: "12px",
    boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.02), 0 0 0 1px rgba(0, 0, 0, 0.02)",
    height: "100%",
    border: "none",
  };

  return (
    <>
      {/* 状态分布 */}
      <Col xs={24} lg={12} xl={8}>
        <Card
          title={
            <Space>
              <PieChartOutlined />
              任务状态分布
            </Space>
          }
          style={cardStyle}
          bodyStyle={{ padding: "16px 20px" }}
        >
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            {stats.statusDist.map((item) => {
              const percent = Math.round((item.count / stats.total) * 100) || 0;
              return (
                <div key={item.key} className="w-full">
                  <div className="flex justify-between mb-1">
                    <Text style={{ fontSize: "12px" }}>{item.label}</Text>
                    <Text type="secondary" style={{ fontSize: "12px" }}>
                      {item.count}{" "}
                      <span style={{ fontSize: "10px", color: "#999" }}>
                        ({percent}%)
                      </span>
                    </Text>
                  </div>
                  <Progress
                    percent={percent}
                    status="active"
                    strokeColor={
                      item.key === "in_progress"
                        ? "#1890ff"
                        : item.key === "completed"
                          ? "#52c41a"
                          : item.key === "pending"
                            ? "#faad14"
                            : item.key === "overdue"
                              ? "#ff4d4f"
                              : "#d9d9d9"
                    }
                    showInfo={false}
                    size="small"
                    strokeWidth={6}
                  />
                </div>
              );
            })}
            {stats.total === 0 && (
              <div className="col-span-2">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="暂无数据"
                />
              </div>
            )}
          </div>
        </Card>
      </Col>

      {/* 优先级分布 (模拟柱状图) */}
      <Col xs={24} lg={12} xl={8}>
        <Card
          title={
            <Space>
              <BarChartOutlined />
              优先级分布
            </Space>
          }
          style={cardStyle}
          bodyStyle={{ padding: "16px 20px" }}
        >
          <div
            className="flex flex-col justify-center relative"
            style={{ minHeight: "280px", padding: "24px 0 16px" }}
          >
            {stats.total > 0 ? (
              <div
                className="flex justify-around items-end px-8 gap-4"
                style={{ height: "240px" }}
              >
                {stats.priorityDist.map((item) => {
                  const maxCount = Math.max(
                    ...stats.priorityDist.map((p) => p.count),
                    1,
                  );
                  const heightPercent = (item.count / maxCount) * 100;
                  const barHeight = Math.max(heightPercent, 8);

                  return (
                    <div
                      key={item.key}
                      className="flex flex-col items-center justify-end flex-1 group"
                      style={{
                        height: "100%",
                        maxWidth: "80px",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        className="w-full flex flex-col items-center justify-end relative"
                        style={{ height: "190px" }}
                      >
                        {/* 数字提示 (Hover显示) */}
                        <div
                          className="absolute -top-8 transition-all duration-300 opacity-0 transform translate-y-2 group-hover:opacity-100 group-hover:translate-y-0"
                          style={{ zIndex: 10 }}
                        >
                          <Text
                            style={{
                              fontSize: 16,
                              fontWeight: 600,
                              color: item.color,
                            }}
                          >
                            {item.count}
                          </Text>
                        </div>

                        {/* 柱状图背景槽 */}
                        <div
                          className="w-full h-full bg-gray-50 rounded-lg overflow-hidden relative"
                          style={{ borderRadius: "8px" }}
                        >
                          {/* 进度条 */}
                          <div
                            className="w-full absolute bottom-0 transition-all duration-500 ease-out"
                            style={{
                              height: `${barHeight}%`,
                              backgroundColor: item.color,
                              borderRadius: "4px 4px 0 0",
                            }}
                          />
                        </div>
                      </div>
                      <div
                        style={{
                          height: "32px",
                          display: "flex",
                          alignItems: "center",
                          marginTop: "8px",
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: 500,
                            color: "#595959",
                            textAlign: "center",
                          }}
                        >
                          {item.label}
                        </Text>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无数据"
              />
            )}
          </div>
        </Card>
      </Col>
    </>
  );
};
