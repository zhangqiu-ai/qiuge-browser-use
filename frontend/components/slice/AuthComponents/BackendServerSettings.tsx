import { useEffect, useMemo, useState, type CSSProperties } from "react";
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
import {
  UiButton,
  UiCard,
  UiConfirmDialog,
  UiInput,
  UiModal,
  UiStatusChip,
} from "../../../components/ui";
import { uiToast } from "../../../components/ui/toast";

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

const DEFAULT_FORM_DATA: ServerFormData = {
  name: "",
  host: "",
  port: "8008",
  iconKey: "global",
};

const Content = ({ onClose }: { onClose?: () => void }) => {
  const { t } = useTranslation();
  const [localIPs, setLocalIPs] = useState<string[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ServerProfile | null>(
    null,
  );
  const [formData, setFormData] = useState<ServerFormData>(DEFAULT_FORM_DATA);
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof ServerFormData, string>>
  >({});
  const [saving, setSaving] = useState(false);
  const [testingProfileId, setTestingProfileId] = useState<string>("");
  const [switchingProfileId, setSwitchingProfileId] = useState<string>("");
  const [profilePendingDelete, setProfilePendingDelete] =
    useState<ServerProfile | null>(null);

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
    setFormData(DEFAULT_FORM_DATA);
    setFormErrors({});
  };

  const openCreate = (host?: string) => {
    setEditingProfile(null);
    setFormErrors({});
    setFormData({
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
    setFormErrors({});
    setFormData({
      id: profile.id,
      name: profile.name,
      host: profile.host,
      port: profile.port,
      iconKey: (profile.iconKey as ServerProfileIconKey) || "global",
    });
    setEditorOpen(true);
  };

  const validateForm = () => {
    const nextErrors: Partial<Record<keyof ServerFormData, string>> = {};

    if (!formData.name.trim()) {
      nextErrors.name = t("settingsPage.serverEntry.validation.name");
    }

    if (!formData.host.trim()) {
      nextErrors.host = t("settingsPage.serverEntry.validation.host");
    }

    if (!formData.port.trim()) {
      nextErrors.port = t("settingsPage.serverEntry.validation.port");
    } else if (!/^[1-9]\d{0,4}$/.test(formData.port.trim())) {
      nextErrors.port = t("settingsPage.serverEntry.validation.portFormat");
    }

    if (!formData.iconKey) {
      nextErrors.iconKey = t("settingsPage.serverEntry.validation.icon");
    }

    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      setSaving(true);
      await saveServerProfile({
        id: editingProfile?.id,
        name: formData.name.trim(),
        mode: "remote",
        iconKey: formData.iconKey,
        host: formData.host.trim(),
        port: formData.port.trim(),
        enabled: true,
      });
      uiToast.success(
        editingProfile
          ? t("settingsPage.serverEntry.messages.updated")
          : t("settingsPage.serverEntry.messages.created"),
      );
      resetEditor();
    } catch (error) {
      console.error("保存服务器失败:", error);
      uiToast.error(t("settingsPage.serverEntry.messages.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!profilePendingDelete) return;

    try {
      await deleteServerProfile(profilePendingDelete.id);
      uiToast.success(t("settingsPage.serverEntry.messages.deleted"));
      setProfilePendingDelete(null);
    } catch (error) {
      console.error("删除服务器失败:", error);
      uiToast.error(t("settingsPage.serverEntry.messages.deleteFailed"));
    }
  };

  const handleTest = async (profile: ServerProfile) => {
    try {
      setTestingProfileId(profile.id);
      const result = await testServerProfile(profile);
      if (result.ok) {
        uiToast.success(t("settingsPage.serverEntry.messages.testSuccess"));
      } else {
        uiToast.error(
          t("settingsPage.serverEntry.messages.testFailed", {
            message: result.message,
          }),
        );
      }
    } catch (error) {
      console.error("测试服务器失败:", error);
      uiToast.error(t("settingsPage.serverEntry.messages.testRequestFailed"));
    } finally {
      setTestingProfileId("");
    }
  };

  const handleActivate = async (profile: ServerProfile) => {
    if (profile.id === activeServerProfileId) {
      uiToast.info(t("workspaceShell.serverAlreadyActive"));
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

      uiToast.success(
        t("workspaceShell.serverSwitched", { name: profile.name }),
      );
      onClose?.();
      window.location.reload();
    } catch (error) {
      console.error("切换服务器失败:", error);
      uiToast.error(t("workspaceShell.serverSwitchFailed"));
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
        <UiStatusChip tone={profile.mode === "local" ? "warning" : "primary"}>
          {profile.mode === "local"
            ? t("settingsPage.serverEntry.profile.local")
            : t("settingsPage.serverEntry.profile.remote")}
        </UiStatusChip>
        {profile.isBuiltIn ? (
          <UiStatusChip>
            {t("settingsPage.serverEntry.profile.builtIn")}
          </UiStatusChip>
        ) : null}
        <UiStatusChip
          tone={
            healthStatus === "healthy"
              ? "success"
              : healthStatus === "unreachable"
                ? "danger"
                : "default"
          }
        >
          {t(`workspaceShell.health.${healthStatus}`)}
        </UiStatusChip>
        {isActive ? (
          <UiStatusChip tone="success">
            {t("settingsPage.serverEntry.profile.active")}
          </UiStatusChip>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <UiButton
          color="primary"
          variant="solid"
          startContent={<PlusOutlined />}
          onPress={() => openCreate()}
          className="h-9 min-h-9 rounded-[var(--radius-pill)] px-4 text-[13px] font-semibold"
        >
          {t("settingsPage.serverEntry.actions.add")}
        </UiButton>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {orderedProfiles.map((profile) => {
          const isActive = profile.id === activeServerProfileId;
          const iconOption = getServerProfileIconOption(
            profile.iconKey,
            profile.mode,
          );

          return (
            <UiCard
              key={profile.id}
              className={`theme-panel theme-server-profile-card p-5 ${
                isActive ? "is-active" : ""
              } ${!isActive ? "is-inactive" : ""}`}
              style={
                getServerProfileIconStyle(
                  profile.iconKey,
                  profile.mode,
                ) as CSSProperties
              }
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
                    <div className="truncate text-[18px] font-semibold text-foreground">
                      {profile.name}
                    </div>
                    {isActive ? (
                      <UiStatusChip tone="success">
                        {t("settingsPage.serverEntry.profile.active")}
                      </UiStatusChip>
                    ) : null}
                  </div>
                  <div className="block text-[15px] text-[var(--text-secondary)]">
                    {profile.host}:{profile.port}
                  </div>
                  <div className="mt-3">
                    {renderProfileTags(profile, false)}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <UiButton
                  color={isActive ? "default" : "primary"}
                  variant={isActive ? "flat" : "solid"}
                  startContent={
                    isActive ? <CheckCircleFilled /> : <ThunderboltOutlined />
                  }
                  isLoading={switchingProfileId === profile.id}
                  isDisabled={isActive}
                  onPress={() => void handleActivate(profile)}
                  className="h-8 min-h-8 rounded-[var(--radius-pill)] px-3 text-[13px] font-semibold"
                >
                  {isActive
                    ? t("settingsPage.serverEntry.actions.active")
                    : t("settingsPage.serverEntry.actions.activate")}
                </UiButton>
                <div className="flex flex-wrap items-center gap-2">
                  <UiButton
                    isIconOnly
                    variant="light"
                    aria-label={t("settingsPage.serverEntry.actions.test")}
                    isLoading={testingProfileId === profile.id}
                    onPress={() => void handleTest(profile)}
                    className="h-8 min-h-8 w-8 min-w-8 rounded-full"
                  >
                    <SyncOutlined />
                  </UiButton>
                  {!profile.isBuiltIn ? (
                    <UiButton
                      isIconOnly
                      variant="light"
                      aria-label={t("common.actions.edit")}
                      onPress={() => openEdit(profile)}
                      className="h-8 min-h-8 w-8 min-w-8 rounded-full"
                    >
                      <EditOutlined />
                    </UiButton>
                  ) : null}
                  {!profile.isBuiltIn ? (
                    <UiButton
                      isIconOnly
                      variant="light"
                      color="danger"
                      aria-label={t("common.actions.delete")}
                      onPress={() => setProfilePendingDelete(profile)}
                      className="h-8 min-h-8 w-8 min-w-8 rounded-full"
                    >
                      <DeleteOutlined />
                    </UiButton>
                  ) : null}
                </div>
              </div>
            </UiCard>
          );
        })}
      </div>

      <UiModal
        isOpen={editorOpen}
        onOpenChange={(open) => {
          if (!open) resetEditor();
          else setEditorOpen(true);
        }}
        title={
          editingProfile
            ? t("settingsPage.serverEntry.dialog.editTitle")
            : t("settingsPage.serverEntry.dialog.createTitle")
        }
        size="3xl"
        footer={
          <>
            <UiButton variant="light" onPress={resetEditor}>
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              color="primary"
              variant="solid"
              startContent={<SaveOutlined />}
              isLoading={saving}
              onPress={() => void handleSave()}
            >
              {t("common.actions.save")}
            </UiButton>
          </>
        }
      >
        {!editingProfile && localIPs.length > 0 ? (
          <div className="theme-panel-subtle mb-4 px-4 py-3">
            <div className="mb-2 text-sm text-[var(--text-secondary)]">
              {t("settingsPage.serverEntry.localIps")}
            </div>
            <div className="flex flex-wrap gap-2">
              {localIPs.map((ip) => (
                <button
                  key={ip}
                  type="button"
                  className="rounded-full border border-divider px-3 py-1 text-sm text-primary transition-colors hover:bg-primary/10"
                  onClick={() =>
                    setFormData((current) => ({ ...current, host: ip }))
                  }
                >
                  {ip}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-4">
          <UiInput
            label={t("settingsPage.serverEntry.form.name")}
            placeholder={t("settingsPage.serverEntry.form.namePlaceholder")}
            value={formData.name}
            onValueChange={(value) =>
              setFormData((current) => ({ ...current, name: value }))
            }
            isInvalid={!!formErrors.name}
            errorMessage={formErrors.name}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <UiInput
              label={t("settingsPage.serverEntry.form.host")}
              placeholder={t("settingsPage.serverEntry.form.hostPlaceholder")}
              value={formData.host}
              onValueChange={(value) =>
                setFormData((current) => ({ ...current, host: value }))
              }
              isInvalid={!!formErrors.host}
              errorMessage={formErrors.host}
            />
            <UiInput
              label={t("settingsPage.serverEntry.form.port")}
              placeholder="8008"
              value={formData.port}
              onValueChange={(value) =>
                setFormData((current) => ({ ...current, port: value }))
              }
              isInvalid={!!formErrors.port}
              errorMessage={formErrors.port}
            />
          </div>

          <div>
            <div className="mb-3 text-sm font-medium text-foreground">
              {t("settingsPage.serverEntry.form.icon")}
            </div>
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {SERVER_PROFILE_ICON_OPTIONS.map((option) => {
                const isSelected = formData.iconKey === option.key;

                return (
                  <button
                    key={option.key}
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
                    onClick={() =>
                      setFormData((current) => ({
                        ...current,
                        iconKey: option.key,
                      }))
                    }
                  >
                    <span className="theme-server-icon-option__icon">
                      {option.icon}
                    </span>
                    <span className="sr-only">{t(option.labelKey)}</span>
                  </button>
                );
              })}
            </div>
            {formErrors.iconKey ? (
              <div className="mt-2 text-sm text-danger">
                {formErrors.iconKey}
              </div>
            ) : null}
          </div>
        </div>
      </UiModal>

      <UiConfirmDialog
        isOpen={!!profilePendingDelete}
        onOpenChange={(open) => {
          if (!open) setProfilePendingDelete(null);
        }}
        title={t("settingsPage.serverEntry.confirmDelete.title")}
        description={
          profilePendingDelete
            ? t("settingsPage.serverEntry.confirmDelete.content", {
                name: profilePendingDelete.name,
              })
            : undefined
        }
        confirmText={t("common.actions.delete")}
        cancelText={t("common.actions.cancel")}
        confirmColor="danger"
        onConfirm={handleDelete}
      />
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
    <UiModal
      isOpen={visible}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
      title={
        <div className="flex items-center gap-2">
          <SettingOutlined />
          <span>{t("settingsPage.workspace.title")}</span>
        </div>
      }
      size="5xl"
    >
      <Content onClose={onClose} />
    </UiModal>
  );
};
