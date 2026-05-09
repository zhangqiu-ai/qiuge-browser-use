import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";

import {
  licenseApiService,
  type InvitationActivation,
  type ModuleState,
} from "../../api";
import { useAuthStore } from "../../stores";

const { Text, Title } = Typography;

const formatDateTime = (value?: string | null) =>
  value ? dayjs(value).format("YYYY-MM-DD HH:mm") : "-";

export const LicenseManagement = () => {
  const [form] = Form.useForm<{ invitation_code: string }>();
  const getUserInfo = useAuthStore((state) => state.getUserInfo);
  const [activations, setActivations] = useState<InvitationActivation[]>([]);
  const [moduleStates, setModuleStates] = useState<ModuleState[]>([]);
  const [loading, setLoading] = useState(false);
  const [activating, setActivating] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const activeActivation = useMemo(
    () => activations.find((item) => item.is_active) || null,
    [activations],
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const [activationRows, moduleRows] = await Promise.all([
        licenseApiService.listActivations(),
        licenseApiService.getModuleStates(),
      ]);
      setActivations(activationRows);
      setModuleStates(moduleRows);
    } catch (error: any) {
      message.error(error?.response?.data?.error || "加载邀请码授权信息失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleActivate = async () => {
    try {
      const values = await form.validateFields();
      setActivating(true);
      await licenseApiService.activateCode(values);
      await getUserInfo({ silent: true });
      form.resetFields();
      message.success("邀请码已激活，模块状态已同步");
      await loadData();
    } catch (error: any) {
      if (error?.errorFields) return;
      message.error(error?.response?.data?.error || "激活邀请码失败");
    } finally {
      setActivating(false);
    }
  };

  const handleRecalculate = async () => {
    try {
      setRecalculating(true);
      await licenseApiService.recalculate();
      await getUserInfo({ silent: true });
      message.success("模块状态已重新同步");
      await loadData();
    } catch (error: any) {
      message.error(error?.response?.data?.error || "刷新模块状态失败");
    } finally {
      setRecalculating(false);
    }
  };

  const activationColumns: ColumnsType<InvitationActivation> = [
    {
      title: "邀请码",
      dataIndex: "invitation_code",
      key: "invitation_code",
      width: 140,
    },
    {
      title: "模块包",
      dataIndex: "package_name",
      key: "package_name",
      width: 120,
      render: (value: string, record) => (
        <Space size={8}>
          <Text>{value}</Text>
          <Text type="secondary">{record.package_key}</Text>
        </Space>
      ),
    },
    {
      title: "模块",
      dataIndex: "granted_modules",
      key: "granted_modules",
      render: (modules: string[]) => (
        <Space size={[4, 4]} wrap>
          {modules.map((module) => (
            <Tag key={module}>{module}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: "状态",
      dataIndex: "is_active",
      key: "is_active",
      width: 100,
      render: (value: boolean) => (
        <Tag color={value ? "green" : "default"}>
          {value ? "当前生效" : "历史记录"}
        </Tag>
      ),
    },
    {
      title: "操作人",
      key: "operator",
      width: 200,
      render: (_, record) =>
        record.activated_by_email || record.activated_by_user_id || "-",
    },
    {
      title: "激活时间",
      dataIndex: "created_at",
      key: "created_at",
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
  ];

  const moduleColumns: ColumnsType<ModuleState> = [
    {
      title: "模块",
      dataIndex: "module_name",
      key: "module_name",
      width: 160,
    },
    {
      title: "状态",
      dataIndex: "enabled",
      key: "enabled",
      width: 110,
      render: (enabled: boolean) => (
        <Tag color={enabled ? "green" : "default"}>
          {enabled ? "已启用" : "未启用"}
        </Tag>
      ),
    },
    {
      title: "来源邀请码",
      dataIndex: "source_invitation_code",
      key: "source_invitation_code",
      width: 140,
      render: (value: string | null) => value || "-",
    },
    {
      title: "来源模块包",
      dataIndex: "source_package_name",
      key: "source_package_name",
      width: 120,
      render: (value: string | null) => value || "-",
    },
    {
      title: "路由",
      dataIndex: "route_keys",
      key: "route_keys",
      render: (routeKeys: string[]) => routeKeys.join(", "),
    },
  ];

  return (
    <div className="space-y-4 p-4">
      <Card
        title="当前邀请码授权"
        extra={
          <Button loading={recalculating} onClick={handleRecalculate}>
            重新同步
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="rounded-[var(--radius-lg)] border border-black/5 px-5 py-4">
            <Space direction="vertical" size={4}>
              <Title level={5} className="!mb-0">
                {activeActivation?.package_name || "未激活"}
              </Title>
              <Text type="secondary">
                当前邀请码：
                {activeActivation?.invitation_code || "未录入"}
              </Text>
              <Text type="secondary">
                最近激活：
                {formatDateTime(activeActivation?.created_at)}
              </Text>
            </Space>
          </div>

          <Form form={form} layout="inline" onFinish={handleActivate}>
            <Form.Item
              name="invitation_code"
              rules={[
                { required: true, message: "请输入邀请码" },
                {
                  pattern: /^[A-Z0-9]{12}$/,
                  message: "邀请码必须是12位字母或数字",
                },
              ]}
            >
              <Input
                placeholder="输入新邀请码"
                maxLength={12}
                onChange={(e) => {
                  const value = e.target.value
                    .replace(/[^a-zA-Z0-9]/g, "")
                    .toUpperCase();
                  form.setFieldValue("invitation_code", value);
                }}
              />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={activating}>
                激活并切换模块
              </Button>
            </Form.Item>
          </Form>
        </div>
      </Card>

      <Card title="当前模块状态">
        <Table
          rowKey="module_key"
          loading={loading}
          dataSource={moduleStates}
          columns={moduleColumns}
          pagination={false}
        />
      </Card>

      <Card title="邀请码激活历史">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={activations}
          columns={activationColumns}
          pagination={{ pageSize: 8 }}
        />
      </Card>
    </div>
  );
};
