import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Space,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  CheckCircleFilled,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { useBackendServerStore, useChatStore } from "../../../stores";
import type { ServerProfile } from "../../../ipc/appIpc";
import { sysIpc } from "../../../ipc/sysIpc";
import {
  getServerProfileIconOption,
  getServerProfileIconStyle,
  SERVER_PROFILE_ICON_OPTIONS,
  type ServerProfileIconKey,
} from "../../../common/constants/serverProfileIcons";
import {
  persistActiveAuthToCurrentServer,
  restoreAuthSnapshotForProfile,
} from "../../../common/utils/slice/serverSession";
import { myAxios } from "../../../common/utils";

const { Text } = Typography;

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
  iconKey: ServerProfileIconKey;
}

const LOCAL_SERVER_PROFILE_ID = "local-server";

const Content = ({ onClose }: { onClose?: () => void }) => {
  const { t } = useTranslation();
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

  const orderedProfiles = useMemo(() => {
    if (!profiles.length) return [];

    const activeIndex = profiles.findIndex(
      (profile) => profile.id === activeServerProfileId,
    );

    if (activeIndex <= 0) return profiles;

    return [
      profiles[activeIndex],
      ...profiles.slice(0, activeIndex),
      ...profiles.slice(activeIndex + 1),
    ];
  }, [activeServerProfileId, profiles]);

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

  const resetEditor = () => {
    setEditorOpen(false);
    setEditingProfile(null);
    form.resetFields();
  };

  const openCreate = (host?: string) => {
    setEditingProfile(null);
    form.setFieldsValue({
      name: host
        ? `${t("settingsPage.serverEntry.defaults.remoteName")} ${host}`
        : "",
      host: host || "",
      port: "8008",
      iconKey: "global",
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
      iconKey: (profile.iconKey as ServerProfileIconKey) || "global",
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
        iconKey: values.iconKey,
        host: values.host.trim(),
        port: values.port.trim(),
        enabled: true,
      });
      message.success(
        editingProfile
          ? t("settingsPage.serverEntry.messages.updated")
          : t("settingsPage.serverEntry.messages.created"),
      );
      resetEditor();
    } catch (error) {
      console.error("保存服务器失败:", error);
      message.error(t("settingsPage.serverEntry.messages.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (profile: ServerProfile) => {
    Modal.confirm({
      title: t("settingsPage.serverEntry.confirmDelete.title"),
      content: t("settingsPage.serverEntry.confirmDelete.content", {
        name: profile.name,
      }),
      okText: t("common.actions.delete"),
      cancelText: t("common.actions.cancel"),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteServerProfile(profile.id);
          message.success(t("settingsPage.serverEntry.messages.deleted"));
        } catch (error) {
          console.error("删除服务器失败:", error);
          message.error(t("settingsPage.serverEntry.messages.deleteFailed"));
        }
      },
    });
  };

  const handleTest = async (profile: ServerProfile) => {
    try {
      setTestingProfileId(profile.id);
      const result = await testServerProfile(profile);
      if (result.ok) {
        message.success(t("settingsPage.serverEntry.messages.testSuccess"));
      } else {
        message.error(
          t("settingsPage.serverEntry.messages.testFailed", {
            message: result.message,
          }),
        );
      }
    } catch (error) {
      console.error("测试服务器失败:", error);
      message.error(t("settingsPage.serverEntry.messages.testRequestFailed"));
    } finally {
      setTestingProfileId("");
    }
  };

  const handleActivate = async (profile: ServerProfile) => {
    if (profile.id === activeServerProfileId) {
      message.info(t("workspaceShell.serverAlreadyActive"));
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

      message.success(
        t("workspaceShell.serverSwitched", { name: profile.name }),
      );
      onClose?.();
      window.location.reload();
    } catch (error) {
      console.error("切换服务器失败:", error);
      message.error(t("workspaceShell.serverSwitchFailed"));
    } finally {
      setSwitchingProfileId("");
    }
  };

  const renderProfileTags = (profile: ServerProfile, isActive: boolean) => {
    const healthStatus =
      profile.lastHealthStatus === "healthy"
        ? "healthy"
        : profile.lastHealthStatus === "unreachable"
          ? "unreachable"
          : "unknown";

    return (
      <div className="flex flex-wrap items-center gap-2">
        <Tag color={profile.mode === "local" ? "gold" : "blue"}>
          {profile.mode === "local"
            ? t("settingsPage.serverEntry.profile.local")
            : t("settingsPage.serverEntry.profile.remote")}
        </Tag>
        {profile.isBuiltIn ? (
          <Tag>{t("settingsPage.serverEntry.profile.builtIn")}</Tag>
        ) : null}
        <Tag
          color={
            healthStatus === "healthy"
              ? "green"
              : healthStatus === "unreachable"
                ? "red"
                : "default"
          }
        >
          {t(`workspaceShell.health.${healthStatus}`)}
        </Tag>
        {isActive ? (
          <Tag color="success">
            {t("settingsPage.serverEntry.profile.active")}
          </Tag>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => openCreate()}
          className="h-11 rounded-[var(--radius-md)] px-5 font-semibold"
        >
          {t("settingsPage.serverEntry.actions.add")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {orderedProfiles.map((profile) => {
          const isActive = profile.id === activeServerProfileId;
          const iconOption = getServerProfileIconOption(
            profile.iconKey,
            profile.mode,
          );

          return (
            <Card
              key={profile.id}
              variant="borderless"
              className={`theme-panel theme-server-profile-card ${
                isActive ? "is-active" : ""
              } ${!isActive ? "is-inactive" : ""}`}
              style={getServerProfileIconStyle(profile.iconKey, profile.mode)}
            >
              <div className="flex items-start gap-4">
                <div className="theme-server-profile-card__icon">
                  {switchingProfileId === profile.id ? (
                    <SyncOutlined spin />
                  ) : (
                    iconOption.icon
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Text strong className="truncate text-[18px]">
                      {profile.name}
                    </Text>
                    {isActive ? (
                      <Tag color="success">
                        {t("settingsPage.serverEntry.profile.active")}
                      </Tag>
                    ) : null}
                  </div>
                  <Text type="secondary" className="block text-[15px]">
                    {profile.host}:{profile.port}
                  </Text>
                  <div className="mt-3">
                    {renderProfileTags(profile, false)}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <Button
                  type={isActive ? "default" : "primary"}
                  icon={
                    isActive ? <CheckCircleFilled /> : <ThunderboltOutlined />
                  }
                  loading={switchingProfileId === profile.id}
                  disabled={isActive}
                  onClick={() => void handleActivate(profile)}
                  className={`h-10 rounded-[var(--radius-md)] px-4 font-semibold ${
                    isActive ? "" : "border-0"
                  }`}
                >
                  {isActive
                    ? t("settingsPage.serverEntry.actions.active")
                    : t("settingsPage.serverEntry.actions.activate")}
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                  <Tooltip title={t("settingsPage.serverEntry.actions.test")}>
                    <Button
                      shape="circle"
                      icon={<SyncOutlined />}
                      loading={testingProfileId === profile.id}
                      onClick={() => void handleTest(profile)}
                    />
                  </Tooltip>
                  {!profile.isBuiltIn ? (
                    <Tooltip title={t("common.actions.edit")}>
                      <Button
                        shape="circle"
                        icon={<EditOutlined />}
                        onClick={() => openEdit(profile)}
                      />
                    </Tooltip>
                  ) : null}
                  {!profile.isBuiltIn ? (
                    <Tooltip title={t("common.actions.delete")}>
                      <Button
                        danger
                        shape="circle"
                        icon={<DeleteOutlined />}
                        onClick={() => handleDelete(profile)}
                      />
                    </Tooltip>
                  ) : null}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        title={
          editingProfile
            ? t("settingsPage.serverEntry.dialog.editTitle")
            : t("settingsPage.serverEntry.dialog.createTitle")
        }
        open={editorOpen}
        onCancel={resetEditor}
        footer={null}
        destroyOnHidden
        width={680}
      >
        {!editingProfile && localIPs.length > 0 ? (
          <div className="theme-panel-subtle mb-4 px-4 py-3">
            <Text type="secondary" className="mb-2 block">
              {t("settingsPage.serverEntry.localIps")}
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
        ) : null}

        <Form
          form={form}
          layout="vertical"
          initialValues={{ port: "8008", iconKey: "global" }}
          onFinish={handleSave}
        >
          <Form.Item
            label={t("settingsPage.serverEntry.form.name")}
            name="name"
            rules={[
              {
                required: true,
                message: t("settingsPage.serverEntry.validation.name"),
              },
            ]}
          >
            <Input
              placeholder={t("settingsPage.serverEntry.form.namePlaceholder")}
            />
          </Form.Item>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Form.Item
              label={t("settingsPage.serverEntry.form.host")}
              name="host"
              rules={[
                {
                  required: true,
                  message: t("settingsPage.serverEntry.validation.host"),
                },
              ]}
            >
              <Input
                placeholder={t("settingsPage.serverEntry.form.hostPlaceholder")}
              />
            </Form.Item>
            <Form.Item
              label={t("settingsPage.serverEntry.form.port")}
              name="port"
              rules={[
                {
                  required: true,
                  message: t("settingsPage.serverEntry.validation.port"),
                },
                {
                  pattern: /^[1-9]\d{0,4}$/,
                  message: t("settingsPage.serverEntry.validation.portFormat"),
                },
              ]}
            >
              <Input placeholder="8008" maxLength={5} />
            </Form.Item>
          </div>

          <Form.Item
            label={t("settingsPage.serverEntry.form.icon")}
            name="iconKey"
            rules={[
              {
                required: true,
                message: t("settingsPage.serverEntry.validation.icon"),
              },
            ]}
          >
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {SERVER_PROFILE_ICON_OPTIONS.map((option) => (
                <Form.Item
                  key={option.key}
                  noStyle
                  shouldUpdate={(prevValues, currentValues) =>
                    prevValues.iconKey !== currentValues.iconKey
                  }
                >
                  {({ getFieldValue, setFieldValue }) => {
                    const isSelected = getFieldValue("iconKey") === option.key;
                    return (
                      <Tooltip key={option.key} title={t(option.labelKey)}>
                        <button
                          type="button"
                          aria-label={t(option.labelKey)}
                          className={`theme-server-icon-option min-h-[84px] justify-center ${
                            isSelected ? "is-selected" : ""
                          }`}
                          style={
                            {
                              "--workspace-chip-accent": option.accent,
                            } as CSSProperties
                          }
                          onClick={() => setFieldValue("iconKey", option.key)}
                        >
                          <span className="theme-server-icon-option__icon">
                            {option.icon}
                          </span>
                          <span className="sr-only">{t(option.labelKey)}</span>
                        </button>
                      </Tooltip>
                    );
                  }}
                </Form.Item>
              ))}
            </div>
          </Form.Item>

          <div className="mt-6 flex justify-end gap-2">
            <Button onClick={resetEditor}>{t("common.actions.cancel")}</Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              htmlType="submit"
              loading={saving}
            >
              {t("common.actions.save")}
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
  const { t } = useTranslation();

  if (embedded) {
    return <Content onClose={onClose} />;
  }

  return (
    <Modal
      title={
        <Space>
          <SettingOutlined />
          {t("settingsPage.workspace.title")}
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={960}
      destroyOnHidden
    >
      <Content onClose={onClose} />
    </Modal>
  );
};
