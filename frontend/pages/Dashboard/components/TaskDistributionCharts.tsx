import { Card, Col, Empty, Progress, Space, Typography } from "antd";
import { PieChartOutlined, BarChartOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

const { Text } = Typography;

interface TaskDistributionChartsProps {
  stats: {
    statusDist: {
      key: string;
      labelKey: string;
      color: string;
      count: number;
    }[];
    priorityDist: {
      key: string;
      labelKey: string;
      color: string;
      count: number;
    }[];
    total: number;
  };
}

export const TaskDistributionCharts = ({
  stats,
}: TaskDistributionChartsProps) => {
  const { t } = useTranslation();

  return (
    <>
      <Col xs={24} lg={12} xl={8}>
        <Card
          className="theme-page-panel"
          title={
            <Space>
              <PieChartOutlined />
              {t("dashboard.sections.statusDistribution")}
            </Space>
          }
          styles={{ body: { padding: "16px 20px" } }}
        >
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            {stats.statusDist.map((item) => {
              const percent = Math.round((item.count / stats.total) * 100) || 0;
              return (
                <div key={item.key} className="w-full">
                  <div className="flex justify-between mb-1">
                    <Text style={{ fontSize: "12px" }}>{t(item.labelKey)}</Text>
                    <Text
                      style={{ fontSize: "12px", color: "var(--text-muted)" }}
                    >
                      {item.count}{" "}
                      <span
                        style={{ fontSize: "10px", color: "var(--text-muted)" }}
                      >
                        ({percent}%)
                      </span>
                    </Text>
                  </div>
                  <Progress
                    percent={percent}
                    status="active"
                    strokeColor={item.color}
                    showInfo={false}
                    size="small"
                  />
                </div>
              );
            })}
            {stats.total === 0 && (
              <div className="col-span-2">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t("dashboard.empty.noData")}
                />
              </div>
            )}
          </div>
        </Card>
      </Col>

      <Col xs={24} lg={12} xl={8}>
        <Card
          className="theme-page-panel"
          title={
            <Space>
              <BarChartOutlined />
              {t("dashboard.sections.priorityDistribution")}
            </Space>
          }
          styles={{ body: { padding: "16px 20px" } }}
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
                          className="w-full h-full rounded-lg overflow-hidden relative"
                          style={{ borderRadius: "8px" }}
                        >
                          <div
                            className="absolute inset-0"
                            style={{
                              background:
                                "color-mix(in srgb, var(--surface-2) 94%, transparent)",
                            }}
                          />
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
                            color: "var(--text-secondary)",
                            textAlign: "center",
                          }}
                        >
                          {t(item.labelKey)}
                        </Text>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("dashboard.empty.noData")}
              />
            )}
          </div>
        </Card>
      </Col>
    </>
  );
};
