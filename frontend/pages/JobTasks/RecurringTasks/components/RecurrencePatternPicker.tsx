import { memo, useCallback } from "react";
import {
  Select,
  InputNumber,
  TimePicker,
  DatePicker,
  Checkbox,
  Radio,
  Space,
  Card,
  Typography,
  Row,
  Col,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import type { RecurrenceType } from "../../../../api/slice/recurring-task/types";
import {
  RECURRENCE_TYPE_LABELS,
  WEEKDAY_LABELS,
} from "../../../../api/slice/recurring-task/types";

const { Text } = Typography;

interface RecurrencePatternPickerProps {
  value?: RecurrencePattern;
  onChange?: (value: RecurrencePattern) => void;
  disabled?: boolean;
}

export interface RecurrencePattern {
  recurrence_type: RecurrenceType;
  recurrence_interval: number;
  recurrence_days: number[];
  recurrence_day_of_month?: number;
  recurrence_month?: number;
  countdown_seconds?: number;
  time_of_day: string;
  start_date: Dayjs;
  end_type: "never" | "date" | "count";
  end_date?: Dayjs;
  max_occurrences?: number;
}

const defaultPattern: RecurrencePattern = {
  recurrence_type: "daily",
  recurrence_interval: 1,
  recurrence_days: [],
  time_of_day: "09:00",
  start_date: dayjs(),
  end_type: "never",
};

export const RecurrencePatternPicker = memo(
  ({
    value = defaultPattern,
    onChange,
    disabled = false,
  }: RecurrencePatternPickerProps) => {
    const handleChange = useCallback(
      (partial: Partial<RecurrencePattern>) => {
        onChange?.({ ...value, ...partial });
      },
      [value, onChange],
    );

    const renderIntervalLabel = () => {
      switch (value.recurrence_type) {
        case "minute":
          return "分钟";
        case "hourly":
          return "小时";
        case "daily":
          return "天";
        case "weekly":
          return "周";
        case "monthly":
          return "月";
        case "yearly":
          return "年";
        case "countdown":
          return "秒";
        default:
          return "";
      }
    };

    const showTimeOfDay = !["minute", "hourly", "countdown"].includes(
      value.recurrence_type,
    );
    const showWeekdays = value.recurrence_type === "weekly";
    const showDayOfMonth =
      value.recurrence_type === "monthly" || value.recurrence_type === "yearly";
    const showMonth = value.recurrence_type === "yearly";
    const showCountdown = value.recurrence_type === "countdown";

    return (
      <Card size="small" title="循环规则" styles={{ body: { padding: 16 } }}>
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          {/* 循环类型 */}
          <Row gutter={16} align="middle">
            <Col span={6}>
              <Text>循环类型</Text>
            </Col>
            <Col span={18}>
              <Select
                value={value.recurrence_type}
                onChange={(v) => handleChange({ recurrence_type: v })}
                disabled={disabled}
                style={{ width: "100%" }}
                options={Object.entries(RECURRENCE_TYPE_LABELS).map(
                  ([key, label]) => ({
                    value: key,
                    label,
                  }),
                )}
              />
            </Col>
          </Row>

          {/* 间隔 */}
          {value.recurrence_type !== "custom" && (
            <Row gutter={16} align="middle">
              <Col span={6}>
                <Text>执行间隔</Text>
              </Col>
              <Col span={18}>
                <Space>
                  <Text>每</Text>
                  <InputNumber
                    min={1}
                    max={showCountdown ? 86400 : 365}
                    value={
                      showCountdown
                        ? value.countdown_seconds
                        : value.recurrence_interval
                    }
                    onChange={(v) =>
                      handleChange(
                        showCountdown
                          ? { countdown_seconds: v || 60 }
                          : { recurrence_interval: v || 1 },
                      )
                    }
                    disabled={disabled}
                    style={{ width: 80 }}
                  />
                  <Text>{renderIntervalLabel()}</Text>
                </Space>
              </Col>
            </Row>
          )}

          {/* 周几（仅周循环） */}
          {showWeekdays && (
            <Row gutter={16} align="top">
              <Col span={6}>
                <Text>选择星期</Text>
              </Col>
              <Col span={18}>
                <Checkbox.Group
                  value={value.recurrence_days}
                  onChange={(v) =>
                    handleChange({ recurrence_days: v as number[] })
                  }
                  disabled={disabled}
                >
                  <Space wrap>
                    {Object.entries(WEEKDAY_LABELS).map(([day, label]) => (
                      <Checkbox key={day} value={Number(day)}>
                        {label}
                      </Checkbox>
                    ))}
                  </Space>
                </Checkbox.Group>
              </Col>
            </Row>
          )}

          {/* 月份（仅年循环） */}
          {showMonth && (
            <Row gutter={16} align="middle">
              <Col span={6}>
                <Text>选择月份</Text>
              </Col>
              <Col span={18}>
                <Select
                  value={value.recurrence_month}
                  onChange={(v) => handleChange({ recurrence_month: v })}
                  disabled={disabled}
                  style={{ width: 120 }}
                  options={Array.from({ length: 12 }, (_, i) => ({
                    value: i + 1,
                    label: `${i + 1}月`,
                  }))}
                />
              </Col>
            </Row>
          )}

          {/* 日期（月/年循环） */}
          {showDayOfMonth && (
            <Row gutter={16} align="middle">
              <Col span={6}>
                <Text>选择日期</Text>
              </Col>
              <Col span={18}>
                <Select
                  value={value.recurrence_day_of_month}
                  onChange={(v) => handleChange({ recurrence_day_of_month: v })}
                  disabled={disabled}
                  style={{ width: 120 }}
                  options={Array.from({ length: 31 }, (_, i) => ({
                    value: i + 1,
                    label: `${i + 1}日`,
                  }))}
                />
              </Col>
            </Row>
          )}

          {/* 执行时间 */}
          {showTimeOfDay && (
            <Row gutter={16} align="middle">
              <Col span={6}>
                <Text>执行时间</Text>
              </Col>
              <Col span={18}>
                <TimePicker
                  value={dayjs(value.time_of_day, "HH:mm")}
                  onChange={(v) =>
                    handleChange({ time_of_day: v?.format("HH:mm") || "09:00" })
                  }
                  format="HH:mm"
                  disabled={disabled}
                  style={{ width: 120 }}
                />
              </Col>
            </Row>
          )}

          {/* 开始日期 */}
          <Row gutter={16} align="middle">
            <Col span={6}>
              <Text>开始日期</Text>
            </Col>
            <Col span={18}>
              <DatePicker
                value={value.start_date}
                onChange={(v) => handleChange({ start_date: v || dayjs() })}
                disabled={disabled}
                style={{ width: 150 }}
              />
            </Col>
          </Row>

          {/* 结束条件 */}
          <Row gutter={16} align="top">
            <Col span={6}>
              <Text>结束条件</Text>
            </Col>
            <Col span={18}>
              <Radio.Group
                value={value.end_type}
                onChange={(e) => handleChange({ end_type: e.target.value })}
                disabled={disabled}
              >
                <Space direction="vertical">
                  <Radio value="never">永不结束</Radio>
                  <Radio value="date">
                    <Space>
                      <span>指定日期</span>
                      {value.end_type === "date" && (
                        <DatePicker
                          value={value.end_date}
                          onChange={(v) =>
                            handleChange({ end_date: v || undefined })
                          }
                          disabled={disabled}
                          style={{ width: 150 }}
                        />
                      )}
                    </Space>
                  </Radio>
                  <Radio value="count">
                    <Space>
                      <span>执行</span>
                      {value.end_type === "count" && (
                        <InputNumber
                          min={1}
                          max={9999}
                          value={value.max_occurrences}
                          onChange={(v) =>
                            handleChange({ max_occurrences: v || 1 })
                          }
                          disabled={disabled}
                          style={{ width: 80 }}
                        />
                      )}
                      <span>次后停止</span>
                    </Space>
                  </Radio>
                </Space>
              </Radio.Group>
            </Col>
          </Row>
        </Space>
      </Card>
    );
  },
);

RecurrencePatternPicker.displayName = "RecurrencePatternPicker";
