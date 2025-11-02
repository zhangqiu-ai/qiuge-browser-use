import { useState } from "react";
import { Form, DatePicker, Input } from "antd";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";

interface CompletionTimeInputProps {
  form: any;
  simpleMode?: boolean;
}

export const CompletionTimeInput = ({
  form,
  simpleMode = false,
}: CompletionTimeInputProps) => {
  const [isUpdatingTime, setIsUpdatingTime] = useState(false);

  const handleDateChange = (date: Dayjs | null) => {
    if (!isUpdatingTime && date) {
      setIsUpdatingTime(true);
      const now = dayjs();
      const diffHours = Math.round(date.diff(now, "hours", true));
      const diffDays = Math.round(date.diff(now, "days", true));

      form.setFieldsValue({
        required_completion_hours: diffHours > 0 ? diffHours : null,
        required_completion_days: diffDays > 0 ? diffDays : null,
      });
      setTimeout(() => setIsUpdatingTime(false), 100);
    }
  };

  const handleHoursChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isUpdatingTime && e.target.value) {
      setIsUpdatingTime(true);
      const hours = parseInt(e.target.value);
      if (hours > 0) {
        const targetDate = dayjs().add(hours, "hours");
        const days = Math.round(hours / 24);
        form.setFieldsValue({
          required_completion_at: targetDate,
          required_completion_days: days > 0 ? days : null,
        });
      }
      setTimeout(() => setIsUpdatingTime(false), 100);
    }
  };

  const handleDaysChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isUpdatingTime && e.target.value) {
      setIsUpdatingTime(true);
      const days = parseInt(e.target.value);
      if (days > 0) {
        const targetDate = dayjs().add(days, "days");
        const hours = days * 24;
        form.setFieldsValue({
          required_completion_at: targetDate,
          required_completion_hours: hours,
        });
      }
      setTimeout(() => setIsUpdatingTime(false), 100);
    }
  };

  if (simpleMode) {
    return (
      <Form.Item label="要求完成时间" style={{ marginBottom: "16px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <Form.Item name="required_completion_at" noStyle>
            <DatePicker
              style={{ width: "100%" }}
              placeholder="选择要求完成时间"
              size="middle"
              onChange={handleDateChange}
            />
          </Form.Item>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "#666" }}>或者:</span>
            <div
              style={{
                display: "flex",
                gap: 4,
                alignItems: "center",
              }}
            >
              <Form.Item name="required_completion_hours" noStyle>
                <Input
                  type="number"
                  placeholder="小时"
                  min={0}
                  max={8760}
                  style={{ width: 55 }}
                  size="small"
                  onChange={handleHoursChange}
                />
              </Form.Item>
              <span style={{ fontSize: "11px", color: "#666" }}>小时</span>
            </div>
            <div
              style={{
                display: "flex",
                gap: 4,
                alignItems: "center",
              }}
            >
              <Form.Item name="required_completion_days" noStyle>
                <Input
                  type="number"
                  placeholder="天"
                  min={0}
                  max={365}
                  style={{ width: 50 }}
                  size="small"
                  onChange={handleDaysChange}
                />
              </Form.Item>
              <span style={{ fontSize: "11px", color: "#666" }}>天</span>
            </div>
          </div>
        </div>
      </Form.Item>
    );
  }

  return (
    <Form.Item label="要求完成时间">
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <Form.Item name="required_completion_at" noStyle>
          <DatePicker
            style={{ flex: 1, minWidth: 140 }}
            placeholder="选择要求完成时间"
            onChange={handleDateChange}
          />
        </Form.Item>
        <span style={{ fontSize: "12px", color: "#666" }}>或</span>
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <Form.Item name="required_completion_hours" noStyle>
            <Input
              type="number"
              placeholder="小时"
              min={0}
              max={8760}
              style={{ width: 60 }}
              size="small"
              onChange={handleHoursChange}
            />
          </Form.Item>
          <span style={{ fontSize: "12px", color: "#666" }}>小时</span>
        </div>
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <Form.Item name="required_completion_days" noStyle>
            <Input
              type="number"
              placeholder="天"
              min={0}
              max={365}
              style={{ width: 60 }}
              size="small"
              onChange={handleDaysChange}
            />
          </Form.Item>
          <span style={{ fontSize: "12px", color: "#666" }}>天</span>
        </div>
      </div>
    </Form.Item>
  );
};
