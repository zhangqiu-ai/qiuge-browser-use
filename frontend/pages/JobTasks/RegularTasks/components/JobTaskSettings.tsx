import { useState, memo } from "react";
import { Modal, Tabs, Button, Typography } from "antd";
import {
  SettingOutlined,
  TableOutlined,
  EyeOutlined,
  ApartmentOutlined,
  SnippetsOutlined,
  DownloadOutlined,
  BellOutlined,
} from "@ant-design/icons";
import { TableColumnSettings } from "./TableColumnSettings";
import { TemplateManagement } from "./TemplateManagement";
import { JobTaskExport } from "./JobTaskExport";
import { ReminderSettings } from "./ReminderSettings";

const { Title, Text } = Typography;

interface JobTaskSettingsProps {
  visible: boolean;
  onClose: () => void;
  onSettingsSaved?: () => void;
}

export const JobTaskSettings = memo(
  ({ visible, onClose, onSettingsSaved }: JobTaskSettingsProps) => {
    const [activeTab, setActiveTab] = useState("columns");

    const handleClose = () => {
      setActiveTab("columns");
      onClose();
    };

    const tabItems = [
      {
        key: "columns",
        label: (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <TableOutlined />
            <span>表格列设置</span>
          </div>
        ),
        children: (
          <div style={{ padding: "16px 0" }}>
            <Text
              type="secondary"
              style={{ marginBottom: 16, display: "block" }}
            >
              配置工作任务表格中显示的列及其顺序。
            </Text>
            <TableColumnSettings
              embedded={true}
              onSettingsSaved={onSettingsSaved}
            />
          </div>
        ),
      },
      {
        key: "reminder",
        label: (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <BellOutlined />
            <span>提醒设置</span>
          </div>
        ),
        children: (
          <div style={{ padding: "16px 0" }}>
            <Text
              type="secondary"
              style={{ marginBottom: 16, display: "block" }}
            >
              配置任务到期提醒的相关参数，包括检查周期、弹窗提醒和提醒时机。
            </Text>
            <ReminderSettings embedded={true} />
          </div>
        ),
      },
      {
        key: "templates",
        label: (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SnippetsOutlined />
            <span>任务模板</span>
          </div>
        ),
        children: (
          <div style={{ padding: "16px 0" }}>
            <TemplateManagement embedded={true} />
          </div>
        ),
      },
      {
        key: "export",
        label: (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <DownloadOutlined />
            <span>数据导出</span>
          </div>
        ),
        children: (
          <div style={{ padding: "16px 0" }}>
            <Text
              type="secondary"
              style={{ padding: "0 16px", marginBottom: 16, display: "block" }}
            >
              导出工作任务数据。选择要导出的列，预览数据，然后导出为 Excel
              文件。
            </Text>
            <JobTaskExport />
          </div>
        ),
      },
      {
        key: "view",
        label: (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <EyeOutlined />
            <span>视图设置</span>
          </div>
        ),
        children: (
          <div style={{ padding: "16px 0" }}>
            <Title level={5}>视图模式</Title>
            <Text
              type="secondary"
              style={{ marginBottom: 16, display: "block" }}
            >
              配置默认的视图模式。
            </Text>
            <div style={{ padding: "24px", textAlign: "center" }}>
              <Text type="secondary">视图设置功能开发中...</Text>
            </div>
          </div>
        ),
      },
      {
        key: "display",
        label: (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ApartmentOutlined />
            <span>显示设置</span>
          </div>
        ),
        children: (
          <div style={{ padding: "16px 0" }}>
            <Title level={5}>显示选项</Title>
            <Text
              type="secondary"
              style={{ marginBottom: 16, display: "block" }}
            >
              配置页面显示相关的选项。
            </Text>
            <div style={{ padding: "24px", textAlign: "center" }}>
              <Text type="secondary">显示设置功能开发中...</Text>
            </div>
          </div>
        ),
      },
    ];

    return (
      <Modal
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SettingOutlined />
            <span>工作任务设置</span>
          </div>
        }
        open={visible}
        onCancel={handleClose}
        width={1100}
        footer={[
          <Button key="close" onClick={handleClose}>
            关闭
          </Button>,
        ]}
      >
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          size="large"
        />
      </Modal>
    );
  },
);

JobTaskSettings.displayName = "JobTaskSettings";
