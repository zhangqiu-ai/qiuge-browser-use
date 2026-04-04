import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import {
  CheckCircleFilled,
  DeleteOutlined,
  EditOutlined,
  LaptopOutlined,
  LinkOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useBackendServerStore, useChatStore } from "../../../stores";
import type { ServerProfile } from "../../../ipc/appIpc";
import { sysIpc } from "../../../ipc/sysIpc";
import {
  persistActiveAuthToCurrentServer,
  restoreAuthSnapshotForProfile,
} from "../../../common/utils/slice/serverSession";
import { myAxios } from "../../../common/utils";

const { Text, Title } = Typography;

interface BackendServerSettingsProps {
  visible?: boolean;
  onClose?: () => void;
  embedded?: boolean;
}

interface ServerFormData {
  id?: string;
  name: string;
  host: string;
  port: string;
}

const LOCAL_SERVER_PROFILE_ID = "local-server";

const Content = ({ onClose }: { onClose?: () => void }) => {
  const [form] = Form.useForm<ServerFormData>();
  const [localIPs, setLocalIPs] = useState<string[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ServerProfile | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [testingProfileId, setTestingProfileId] = useState<string>("");
  const [switchingProfileId, setSwitchingProfileId] = useState<string>("");

  const profiles = useBackendServerStore((state) => state.profiles);
  const activeServerProfileId = useBackendServerStore(
    (state) => state.activeServerProfileId,
  );
  const syncProfilesFromIpc = useBackendServerStore(
    (state) => state.syncProfilesFromIpc,
  );
  const saveServerProfile = useBackendServerStore(
    (state) => state.saveServerProfile,
  );
  const deleteServerProfile = useBackendServerStore(
    (state) => state.deleteServerProfile,
  );
  const activateServerProfile = useBackendServerStore(
    (state) => state.activateServerProfile,
  );
  const testServerProfile = useBackendServerStore(
    (state) => state.testServerProfile,
  );

  const activeProfile = useMemo(
    () =>
      profiles.find((profile) => profile.id === activeServerProfileId) ||
      profiles[0],
    [activeServerProfileId, profiles],
  );

  useEffect(() => {
    void syncProfilesFromIpc();
    void (async () => {
      try {
        const ips = await sysIpc.getLocalIP();
        setLocalIPs(Array.isArray(ips) ? ips : []);
      } catch (error) {
        console.error("获取本机IP地址失败:", error);
        setLocalIPs([]);
      }
    })();
  }, [syncProfilesFromIpc]);

  const openCreate = (host?: string) => {
    setEditingProfile(null);
    form.setFieldsValue({
      name: host ? `远程服务器 ${host}` : "",
      host: host || "",
      port: "8008",
    });
    setEditorOpen(true);
  };

  const openEdit = (profile: ServerProfile) => {
    if (profile.id === LOCAL_SERVER_PROFILE_ID) return;
    setEditingProfile(profile);
    form.setFieldsValue({
      id: profile.id,
      name: profile.name,
      host: profile.host,
      port: profile.port,
    });
    setEditorOpen(true);
  };

  const handleSave = async (values: ServerFormData) => {
    try {
      setSaving(true);
      await saveServerProfile({
        id: editingProfile?.id,
        name: values.name.trim(),
        mode: "remote",
        host: values.host.trim(),
        port: values.port.trim(),
        enabled: true,
      });
      message.success(editingProfile ? "服务器已更新" : "服务器已添加");
      setEditorOpen(false);
      setEditingProfile(null);
      form.resetFields();
    } catch (error) {
      console.error("保存服务器失败:", error);
      message.error("保存服务器失败");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (profile: ServerProfile) => {
    Modal.confirm({
      title: "删除服务器入口",
      content: `确定删除“${profile.name}”吗？`,
      okText: "删除",
      cancelText: "取消",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteServerProfile(profile.id);
          message.success("服务器已删除");
        } catch (error) {
          console.error("删除服务器失败:", error);
          message.error("删除服务器失败");
        }
      },
    });
  };

  const handleTest = async (profile: ServerProfile) => {
    try {
      setTestingProfileId(profile.id);
      const result = await testServerProfile(profile);
      if (result.ok) {
        message.success(result.message);
      } else {
        message.error(result.message);
      }
    } catch (error) {
      console.error("测试服务器失败:", error);
      message.error("测试服务器失败");
    } finally {
      setTestingProfileId("");
    }
  };

  const handleActivate = async (profile: ServerProfile) => {
    if (profile.id === activeServerProfileId) {
      message.info("当前已经是激活服务器");
      return;
    }

    try {
      setSwitchingProfileId(profile.id);
      await persistActiveAuthToCurrentServer();
      useChatStore.getState().disconnectWebSocket();
      const activated = await activateServerProfile(profile.id);
      const restoredToken = activated
        ? await restoreAuthSnapshotForProfile(activated.id)
        : null;

      if (restoredToken) {
        myAxios.defaults.headers.common["Authorization"] =
          `Bearer ${restoredToken}`;
      } else {
        delete myAxios.defaults.headers.common["Authorization"];
      }

      message.success(`已切换到 ${profile.name}`);
      onClose?.();
      window.location.reload();
    } catch (error) {
      console.error("切换服务器失败:", error);
      message.error("切换服务器失败");
    } finally {
      setSwitchingProfileId("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <Title level={5} className="!mb-0">
          服务器
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => openCreate()}
          className="rounded-xl"
        >
          新增服务器
        </Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {profiles.map((profile) => {
          const isActive = profile.id === activeServerProfileId;
          const healthText =
            profile.lastHealthStatus === "healthy"
              ? "可连接"
              : profile.lastHealthStatus === "unreachable"
                ? "不可达"
                : "未检测";

          return (
            <Card
              key={profile.id}
              variant="borderless"
              className={`rounded-[24px] border-2 transition-all duration-200 ${
                isActive
                  ? "border-emerald-400 bg-emerald-50/70 shadow-[0_20px_54px_rgba(16,185,129,0.16)]"
                  : "border-slate-200 bg-white shadow-[0_10px_35px_rgba(15,23,42,0.05)] hover:border-blue-200 hover:shadow-[0_16px_44px_rgba(59,130,246,0.08)]"
              }`}
            >
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <Text strong className="text-[18px]">
                      {profile.name}
                    </Text>
                    <Tag color={profile.mode === "local" ? "gold" : "blue"}>
                      {profile.mode === "local" ? "本机" : "远程"}
                    </Tag>
                    {profile.isBuiltIn && <Tag>内置</Tag>}
                    {isActive && (
                      <Tag
                        color="success"
                        className="rounded-full px-3 py-[2px] font-medium"
                      >
                        当前使用
                      </Tag>
                    )}
                  </div>
                  <Text type="secondary" className="block">
                    {profile.host}:{profile.port}
                  </Text>
                  <div className="mt-3">
                    <Tag
                      color={
                        profile.lastHealthStatus === "healthy"
                          ? "green"
                          : profile.lastHealthStatus === "unreachable"
                            ? "red"
                            : "default"
                      }
                    >
                      {healthText}
                    </Tag>
                  </div>
                </div>
                <div
                  className={`w-14 h-14 rounded-[18px] flex items-center justify-center text-xl ${
                    isActive
                      ? "bg-emerald-500 text-white shadow-[0_14px_26px_rgba(16,185,129,0.22)]"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {profile.mode === "local" ? (
                    <LaptopOutlined />
                  ) : (
                    <LinkOutlined />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  icon={<SyncOutlined />}
                  loading={testingProfileId === profile.id}
                  onClick={() => handleTest(profile)}
                  className="rounded-xl"
                >
                  测试
                </Button>
                <Button
                  type={isActive ? "primary" : "primary"}
                  icon={
                    isActive ? <CheckCircleFilled /> : <ThunderboltOutlined />
                  }
                  loading={switchingProfileId === profile.id}
                  onClick={() => handleActivate(profile)}
                  className={`rounded-xl min-w-[132px] h-11 border-0 font-semibold shadow-none ${
                    isActive
                      ? "!bg-emerald-500 hover:!bg-emerald-600"
                      : "!bg-blue-500 hover:!bg-blue-600"
                  }`}
                >
                  {isActive ? "当前使用" : "激活连接"}
                </Button>
                {!profile.isBuiltIn && (
                  <Button
                    icon={<EditOutlined />}
                    onClick={() => openEdit(profile)}
                    className="rounded-xl"
                  >
                    编辑
                  </Button>
                )}
                {!profile.isBuiltIn && (
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => handleDelete(profile)}
                    className="rounded-xl"
                  >
                    删除
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        title={editingProfile ? "编辑服务器" : "新增服务器"}
        open={editorOpen}
        onCancel={() => {
          setEditorOpen(false);
          setEditingProfile(null);
          form.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {!editingProfile && localIPs.length > 0 && (
          <div className="mb-4 rounded-2xl border border-black/5 bg-slate-50 px-4 py-3">
            <Text type="secondary" className="block mb-2">
              快速填入本机地址
            </Text>
            <Space wrap>
              {localIPs.map((ip) => (
                <Tag
                  key={ip}
                  color="blue"
                  className="cursor-pointer rounded-full px-3 py-1 text-sm"
                  onClick={() => form.setFieldValue("host", ip)}
                >
                  {ip}
                </Tag>
              ))}
            </Space>
          </div>
        )}

        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <Tag color="success" className="rounded-full px-3 py-0.5">
              当前使用
            </Tag>
            <Text strong>{activeProfile?.name || "本机服务器"}</Text>
          </div>
          <Text type="secondary">
            {activeProfile
              ? `${activeProfile.host}:${activeProfile.port}`
              : "localhost:8008"}
          </Text>
        </div>

        <Form
          form={form}
          layout="vertical"
          initialValues={{ port: "8008" }}
          onFinish={handleSave}
        >
          <Form.Item
            label="名称"
            name="name"
            rules={[{ required: true, message: "请输入服务器名称" }]}
          >
            <Input placeholder="例如：办公室服务器" />
          </Form.Item>
          <Form.Item
            label="主机地址"
            name="host"
            rules={[{ required: true, message: "请输入主机地址" }]}
          >
            <Input placeholder="例如：192.168.1.10 或 localhost" />
          </Form.Item>
          <Form.Item
            label="端口"
            name="port"
            rules={[
              { required: true, message: "请输入端口" },
              { pattern: /^[1-9]\d{0,4}$/, message: "请输入有效端口" },
            ]}
          >
            <Input placeholder="8008" maxLength={5} />
          </Form.Item>

          <div className="flex justify-end gap-2">
            <Button
              onClick={() => {
                setEditorOpen(false);
                setEditingProfile(null);
                form.resetFields();
              }}
            >
              取消
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              htmlType="submit"
              loading={saving}
            >
              保存
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export const BackendServerSettings = ({
  visible = true,
  onClose,
  embedded = false,
}: BackendServerSettingsProps) => {
  if (embedded) {
    return <Content onClose={onClose} />;
  }

  return (
    <Modal
      title={
        <Space>
          <SettingOutlined />
          服务器入口
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={880}
      destroyOnHidden
    >
      <Content onClose={onClose} />
    </Modal>
  );
};
