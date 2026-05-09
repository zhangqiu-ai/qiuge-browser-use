import { memo, useCallback } from "react";
import {
  Select,
  InputNumber,
  TimePicker,
  DatePicker,
  Checkbox,
  Radio,
  Space,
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

// 紧凑标签样式
const labelStyle: React.CSSProperties = {
  fontSize: 12,
  color: "#595959",
  minWidth: 56,
  textAlign: "right",
  marginRight: 8,
};

const rowStyle: React.CSSProperties = {
  marginBottom: 10,
  alignItems: "center",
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
      <div
        style={{
          background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)",
          borderRadius: 8,
          padding: "12px 16px",
          border: "1px solid #e2e8f0",
        }}
      >
        {/* 第一行：类型 + 间隔 + 时间 */}
        <Row gutter={12} style={rowStyle}>
          <Col flex="auto">
            <div style={{ display: "flex", alignItems: "center" }}>
              <span style={labelStyle}>类型</span>
              <Select
                value={value.recurrence_type}
                onChange={(v) => handleChange({ recurrence_type: v })}
                disabled={disabled}
                size="small"
                style={{ width: 100 }}
                options={Object.entries(RECURRENCE_TYPE_LABELS).map(
                  ([key, label]) => ({
                    value: key,
                    label,
                  }),
                )}
              />
            </div>
          </Col>

          {value.recurrence_type !== "custom" && (
            <Col flex="auto">
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={labelStyle}>间隔</span>
                <Space size={4}>
                  <span style={{ fontSize: 12, color: "#8c8c8c" }}>每</span>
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
                    size="small"
                    style={{ width: 60 }}
                  />
                  <span style={{ fontSize: 12, color: "#8c8c8c" }}>
                    {renderIntervalLabel()}
                  </span>
                </Space>
              </div>
            </Col>
          )}

          {showTimeOfDay && (
            <Col flex="auto">
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={labelStyle}>时间</span>
                <TimePicker
                  value={dayjs(value.time_of_day, "HH:mm")}
                  onChange={(v) =>
                    handleChange({ time_of_day: v?.format("HH:mm") || "09:00" })
                  }
                  format="HH:mm"
                  disabled={disabled}
                  size="small"
                  style={{ width: 90 }}
                />
              </div>
            </Col>
          )}
        </Row>

        {/* 周几选择（仅周循环） */}
        {showWeekdays && (
          <Row style={rowStyle}>
            <Col span={24}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={labelStyle}>星期</span>
                <Checkbox.Group
                  value={value.recurrence_days}
                  onChange={(v) =>
                    handleChange({ recurrence_days: v as number[] })
                  }
                  disabled={disabled}
                >
                  <Space size={2}>
                    {Object.entries(WEEKDAY_LABELS).map(([day, label]) => (
                      <Checkbox
                        key={day}
                        value={Number(day)}
                        style={{ fontSize: 12 }}
                      >
                        {label}
                      </Checkbox>
                    ))}
                  </Space>
                </Checkbox.Group>
              </div>
            </Col>
          </Row>
        )}

        {/* 月份 + 日期（月/年循环） */}
        {(showMonth || showDayOfMonth) && (
          <Row gutter={12} style={rowStyle}>
            {showMonth && (
              <Col flex="auto">
                <div style={{ display: "flex", alignItems: "center" }}>
                  <span style={labelStyle}>月份</span>
                  <Select
                    value={value.recurrence_month}
                    onChange={(v) => handleChange({ recurrence_month: v })}
                    disabled={disabled}
                    size="small"
                    style={{ width: 80 }}
                    options={Array.from({ length: 12 }, (_, i) => ({
                      value: i + 1,
                      label: `${i + 1}月`,
                    }))}
                  />
                </div>
              </Col>
            )}
            {showDayOfMonth && (
              <Col flex="auto">
                <div style={{ display: "flex", alignItems: "center" }}>
                  <span style={labelStyle}>日期</span>
                  <Select
                    value={value.recurrence_day_of_month}
                    onChange={(v) =>
                      handleChange({ recurrence_day_of_month: v })
                    }
                    disabled={disabled}
                    size="small"
                    style={{ width: 80 }}
                    options={Array.from({ length: 31 }, (_, i) => ({
                      value: i + 1,
                      label: `${i + 1}日`,
                    }))}
                  />
                </div>
              </Col>
            )}
          </Row>
        )}

        {/* 第二行：开始日期 + 结束条件 */}
        <Row gutter={12} style={{ ...rowStyle, marginBottom: 0 }}>
          <Col flex="none">
            <div style={{ display: "flex", alignItems: "center" }}>
              <span style={labelStyle}>开始</span>
              <DatePicker
                value={value.start_date}
                onChange={(v) => handleChange({ start_date: v || dayjs() })}
                disabled={disabled}
                size="small"
                style={{ width: 120 }}
              />
            </div>
          </Col>

          <Col flex="auto">
            <div style={{ display: "flex", alignItems: "center" }}>
              <span style={labelStyle}>结束</span>
              <Radio.Group
                value={value.end_type}
                onChange={(e) => handleChange({ end_type: e.target.value })}
                disabled={disabled}
                size="small"
              >
                <Space size={8}>
                  <Radio value="never" style={{ fontSize: 12 }}>
                    永不
                  </Radio>
                  <Radio value="date" style={{ fontSize: 12 }}>
                    <Space size={4}>
                      日期
                      {value.end_type === "date" && (
                        <DatePicker
                          value={value.end_date}
                          onChange={(v) =>
                            handleChange({ end_date: v || undefined })
                          }
                          disabled={disabled}
                          size="small"
                          style={{ width: 110 }}
                        />
                      )}
                    </Space>
                  </Radio>
                  <Radio value="count" style={{ fontSize: 12 }}>
                    <Space size={4}>
                      执行
                      {value.end_type === "count" && (
                        <InputNumber
                          min={1}
                          max={9999}
                          value={value.max_occurrences}
                          onChange={(v) =>
                            handleChange({ max_occurrences: v || 1 })
                          }
                          disabled={disabled}
                          size="small"
                          style={{ width: 60 }}
                        />
                      )}
                      次
                    </Space>
                  </Radio>
                </Space>
              </Radio.Group>
            </div>
          </Col>
        </Row>
      </div>
    );
  },
);

RecurrencePatternPicker.displayName = "RecurrencePatternPicker";
