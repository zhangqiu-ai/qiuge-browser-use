import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import {
  CheckCircleFilled,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import {
  useAuthStore,
  useBackendServerStore,
  useChatStore,
} from "../../../stores";
import { authApi, lanWorkspaceApi } from "../../../api";
import { cloudAuthApi } from "../../../api/slice/cloud-auth";
import { idbManager } from "../../../db";
import type { ServerProfile } from "../../../ipc/appIpc";
import { sysIpc } from "../../../ipc/sysIpc";
import {
  getServerProfileIconOption,
  getServerProfileIconStyle,
  SERVER_PROFILE_ICON_OPTIONS,
  type ServerProfileIconKey,
} from "../../../common/constants/serverProfileIcons";
import {
  clearAuthSnapshotForProfile,
  clearActiveRuntimeAuth,
  getLanWorkspaceDeviceKey,
  getLanWorkspaceDeviceName,
  persistActiveAuthToCurrentServer,
  restoreAuthSnapshotForProfile,
} from "../../../common/utils/slice/serverSession";
import { myAxios } from "../../../common/utils";
import {
  UiButton,
  UiCard,
  UiConfirmDialog,
  UiModal,
  UiStatusChip,
} from "../../../components/ui";
import { uiToast } from "../../../components/ui/toast";
import type { PendingWorkspaceJoinDraft } from "./workspaceJoinDraft";

interface BackendServerSettingsProps {
  authEntryMode?: boolean;
  pendingWorkspaceJoin?: PendingWorkspaceJoinDraft | null;
  onPendingWorkspaceJoinChange?: (
    draft: PendingWorkspaceJoinDraft | null,
  ) => void;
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

const parseWorkspaceConnection = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`,
    );
    const host = url.hostname.trim();
    const port = (url.port || "8008").trim();
    if (!host || !/^\d{1,5}$/.test(port)) return null;
    return {
      baseURL: `${url.protocol}//${host}:${port}`,
      host,
      port,
    };
  } catch {
    return null;
  }
};

type ServerEditorInputProps = {
  errorMessage?: string;
  isInvalid?: boolean;
  label: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  value: string;
};

const ServerEditorInput = ({
  errorMessage,
  isInvalid,
  label,
  onValueChange,
  placeholder,
  value,
}: ServerEditorInputProps) => {
  return (
    <div>
      <div className="mb-1.5 text-sm font-medium leading-5 text-[var(--text-primary)]">
        {label}
      </div>
      <input
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onValueChange(event.target.value)}
        className={`h-10 w-full rounded-[var(--radius-sm)] border bg-[var(--surface-1)] px-3 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] ${
          isInvalid
            ? "border-[var(--danger)]"
            : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
        }`}
      />
      {isInvalid && errorMessage ? (
        <div className="mt-1.5 text-xs leading-5 text-[var(--danger)]">
          {errorMessage}
        </div>
      ) : null}
    </div>
  );
};

interface ContentProps {
  authEntryMode?: boolean;
  pendingWorkspaceJoin?: PendingWorkspaceJoinDraft | null;
  onPendingWorkspaceJoinChange?: (
    draft: PendingWorkspaceJoinDraft | null,
  ) => void;
  onClose?: () => void;
}

type LanWorkspaceModalType = "share" | "requests" | "members" | null;

const Content = ({
  authEntryMode = false,
  pendingWorkspaceJoin,
  onPendingWorkspaceJoinChange,
  onClose,
}: ContentProps) => {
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
  const [joinRequests, setJoinRequests] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [invitationCode, setInvitationCode] = useState("");
  const [shareHostOverride, setShareHostOverride] = useState("");
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [joinConnectionUrl, setJoinConnectionUrl] = useState("");
  const [joinInvitationCode, setJoinInvitationCode] = useState("");
  const [joiningWorkspace, setJoiningWorkspace] = useState(false);
  const [lanWorkspaceModal, setLanWorkspaceModal] =
    useState<LanWorkspaceModalType>(null);

  const userInfo = useAuthStore((state) => state.userInfo);
  const cloudToken = useAuthStore((state) => state.cloudToken);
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

  const activeProfile = useMemo(
    () =>
      profiles.find((profile) => profile.id === activeServerProfileId) ||
      profiles.find((profile) => profile.id === LOCAL_SERVER_PROFILE_ID),
    [activeServerProfileId, profiles],
  );

  const suggestedShareHost = useMemo(() => {
    if (activeProfile?.mode === "local") {
      return localIPs[0] || activeProfile.host || "localhost";
    }

    return activeProfile?.host || "localhost";
  }, [activeProfile, localIPs]);

  const shareHost = shareHostOverride || suggestedShareHost;
  const sharePort = activeProfile?.port || "8008";
  const shareUrl = `http://${shareHost}:${sharePort}`;

  const invitationShareText = useMemo(
    () =>
      t("settingsPage.serverEntry.lanMembers.shareText", {
        url: shareUrl,
        host: shareHost,
        port: sharePort,
        code: invitationCode,
      }),
    [invitationCode, shareHost, sharePort, shareUrl, t],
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

  const canManageWorkspace = !!userInfo?.is_admin || !!userInfo?.is_superuser;
  const canJoinSharedWorkspace =
    userInfo?.identity_source === "cloud" && !!cloudToken;
  const showJoinSharedWorkspace = authEntryMode || canJoinSharedWorkspace;

  const refreshWorkspaceMembers = useCallback(async () => {
    if (!canManageWorkspace) return;
    try {
      setLoadingMembers(true);
      const [nextRequests, nextMembers] = await Promise.all([
        lanWorkspaceApi.joinRequests(),
        lanWorkspaceApi.members(),
      ]);
      setJoinRequests(nextRequests);
      setMembers(nextMembers);
    } catch (error) {
      console.error("加载工作台成员失败:", error);
    } finally {
      setLoadingMembers(false);
    }
  }, [canManageWorkspace]);

  useEffect(() => {
    void refreshWorkspaceMembers();
  }, [refreshWorkspaceMembers]);

  const openLanWorkspaceModal = (
    type: Exclude<LanWorkspaceModalType, null>,
  ) => {
    setLanWorkspaceModal(type);
    if (type === "requests" || type === "members") {
      void refreshWorkspaceMembers();
    }
  };

  const handleRegenerateInvitation = async () => {
    try {
      const result = await lanWorkspaceApi.regenerateInvitation();
      setInvitationCode(result.invitationCode);
      setShareHostOverride("");
      uiToast.success(
        t("settingsPage.serverEntry.lanMembers.messages.generated"),
      );
    } catch (error) {
      console.error("生成工作台邀请码失败:", error);
      uiToast.error(
        t("settingsPage.serverEntry.lanMembers.messages.generateFailed"),
      );
    }
  };

  const handleCopyInvitationShare = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(invitationShareText);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = invitationShareText;
        textarea.setAttribute("readonly", "true");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      uiToast.success(t("settingsPage.serverEntry.lanMembers.messages.copied"));
    } catch (error) {
      console.error("复制工作台连接信息失败:", error);
      uiToast.error(
        t("settingsPage.serverEntry.lanMembers.messages.copyFailed"),
      );
    }
  };

  const handlePrepareSharedWorkspaceForAuth = async () => {
    const connection = parseWorkspaceConnection(joinConnectionUrl);
    if (!connection) {
      uiToast.error(
        t("settingsPage.serverEntry.joinShared.messages.invalidUrl"),
      );
      return;
    }

    const code = joinInvitationCode.trim().toUpperCase();
    if (!code) {
      uiToast.error(
        t("settingsPage.serverEntry.joinShared.messages.codeRequired"),
      );
      return;
    }

    try {
      setJoiningWorkspace(true);
      const identity = await lanWorkspaceApi.identity(connection.baseURL);
      const existingProfile = profiles.find(
        (profile) =>
          profile.mode === "remote" &&
          ((identity.workspaceInstanceId &&
            profile.workspaceInstanceId === identity.workspaceInstanceId) ||
            (profile.host === connection.host &&
              profile.port === connection.port)),
      );
      const nextProfiles = await saveServerProfile({
        id: existingProfile?.id,
        name: identity.name || t("settingsPage.serverEntry.joinShared.name"),
        mode: "remote",
        iconKey: "global",
        host: connection.host,
        port: connection.port,
        enabled: true,
        isBuiltIn: false,
        lastHealthStatus: "healthy",
        workspaceInstanceId: identity.workspaceInstanceId,
        workspaceFingerprint: identity.fingerprint,
        trustedAt: existingProfile?.trustedAt || new Date().toISOString(),
        lastVerifiedAt: new Date().toISOString(),
      });
      const savedProfile =
        nextProfiles.find((profile) => profile.id === existingProfile?.id) ||
        nextProfiles.find(
          (profile) =>
            profile.mode === "remote" &&
            profile.host === connection.host &&
            profile.port === connection.port,
        );

      if (!savedProfile) {
        uiToast.error(t("settingsPage.serverEntry.joinShared.messages.failed"));
        return;
      }

      await clearActiveRuntimeAuth();
      delete myAxios.defaults.headers.common["Authorization"];
      const activated = await activateServerProfile(savedProfile.id);
      if (!activated) {
        uiToast.error(t("workspaceShell.serverSwitchFailed"));
        return;
      }

      onPendingWorkspaceJoinChange?.({
        baseURL: connection.baseURL,
        host: connection.host,
        port: connection.port,
        invitationCode: code,
        workspaceInstanceId: identity.workspaceInstanceId,
        fingerprint: identity.fingerprint,
        profileId: savedProfile.id,
        name: savedProfile.name || identity.name,
      });
      uiToast.success(
        t("settingsPage.serverEntry.joinShared.messages.prepared"),
      );
      setJoinConnectionUrl("");
      setJoinInvitationCode("");
      onClose?.();
    } catch (error) {
      console.error("选择共享工作台失败:", error);
      uiToast.error(t("settingsPage.serverEntry.joinShared.messages.failed"));
    } finally {
      setJoiningWorkspace(false);
    }
  };

  const handleJoinSharedWorkspace = async () => {
    if (!cloudToken) {
      uiToast.error(
        t("settingsPage.serverEntry.joinShared.messages.loginRequired"),
      );
      return;
    }

    const connection = parseWorkspaceConnection(joinConnectionUrl);
    if (!connection) {
      uiToast.error(
        t("settingsPage.serverEntry.joinShared.messages.invalidUrl"),
      );
      return;
    }

    const code = joinInvitationCode.trim().toUpperCase();
    if (!code) {
      uiToast.error(
        t("settingsPage.serverEntry.joinShared.messages.codeRequired"),
      );
      return;
    }

    try {
      setJoiningWorkspace(true);
      const identity = await lanWorkspaceApi.identity(connection.baseURL);
      const existingProfile = profiles.find(
        (profile) =>
          profile.mode === "remote" &&
          ((identity.workspaceInstanceId &&
            profile.workspaceInstanceId === identity.workspaceInstanceId) ||
            (profile.host === connection.host &&
              profile.port === connection.port)),
      );
      const nextProfiles = await saveServerProfile({
        id: existingProfile?.id,
        name: identity.name || t("settingsPage.serverEntry.joinShared.name"),
        mode: "remote",
        iconKey: "global",
        host: connection.host,
        port: connection.port,
        enabled: true,
        isBuiltIn: false,
        lastHealthStatus: "healthy",
        workspaceInstanceId: identity.workspaceInstanceId,
        workspaceFingerprint: identity.fingerprint,
        trustedAt: existingProfile?.trustedAt || new Date().toISOString(),
        lastVerifiedAt: new Date().toISOString(),
      });
      const savedProfile =
        nextProfiles.find((profile) => profile.id === existingProfile?.id) ||
        nextProfiles.find(
          (profile) =>
            profile.mode === "remote" &&
            profile.host === connection.host &&
            profile.port === connection.port,
        );

      const cloudSnapshot = await cloudAuthApi.me(cloudToken).catch((error) => {
        console.warn("Fetch cloud account snapshot failed:", error);
        return undefined;
      });
      const response = await authApi.createCloudSession({
        baseURL: connection.baseURL,
        cloudSnapshot,
        cloudToken,
        joinCode: code,
        deviceKey: getLanWorkspaceDeviceKey(),
        deviceName: getLanWorkspaceDeviceName(),
        platform: navigator.platform,
      });

      if (!response?.access_token || !savedProfile) {
        uiToast.error(t("settingsPage.serverEntry.joinShared.messages.failed"));
        return;
      }

      await persistActiveAuthToCurrentServer();
      const activated = await activateServerProfile(savedProfile.id);
      if (!activated) {
        uiToast.error(t("workspaceShell.serverSwitchFailed"));
        return;
      }

      myAxios.defaults.headers.common["Authorization"] =
        `Bearer ${response.access_token}`;
      useAuthStore.setState((state) => ({
        ...state,
        isLoggedIn: false,
        token: response.access_token,
        userInfo: null,
      }));
      await idbManager.putData("settings", "auth_token", response.access_token);
      await persistActiveAuthToCurrentServer();
      await useAuthStore.getState().getUserInfo({ silent: true });
      uiToast.success(t("settingsPage.serverEntry.joinShared.messages.joined"));
      setJoinConnectionUrl("");
      setJoinInvitationCode("");
      onClose?.();
      window.location.reload();
    } catch (error: any) {
      const code = error?.response?.data?.code || error?.code;
      if (code === "JOIN_PENDING") {
        uiToast.success(
          t("settingsPage.serverEntry.joinShared.messages.pending"),
        );
        return;
      }
      if (code === "JOIN_REQUIRED") {
        uiToast.error(
          t("settingsPage.serverEntry.joinShared.messages.invalidCode"),
        );
        return;
      }
      console.error("加入共享工作台失败:", error);
      uiToast.error(t("settingsPage.serverEntry.joinShared.messages.failed"));
    } finally {
      setJoiningWorkspace(false);
    }
  };

  const handleApproveRequest = async (id: string) => {
    await lanWorkspaceApi.approveJoinRequest(id);
    uiToast.success(t("settingsPage.serverEntry.lanMembers.messages.approved"));
    await refreshWorkspaceMembers();
  };

  const handleRejectRequest = async (id: string) => {
    await lanWorkspaceApi.rejectJoinRequest(id);
    uiToast.success(t("settingsPage.serverEntry.lanMembers.messages.rejected"));
    await refreshWorkspaceMembers();
  };

  const handleToggleMember = async (member: any) => {
    await lanWorkspaceApi.updateMember(member.id, {
      status: member.status === "active" ? "disabled" : "active",
    });
    uiToast.success(
      member.status === "active"
        ? t("settingsPage.serverEntry.lanMembers.messages.disabled")
        : t("settingsPage.serverEntry.lanMembers.messages.enabled"),
    );
    await refreshWorkspaceMembers();
  };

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
      const hostChanged =
        editingProfile &&
        (editingProfile.host !== formData.host.trim() ||
          editingProfile.port !== formData.port.trim());
      if (editingProfile?.id && hostChanged) {
        await clearAuthSnapshotForProfile(editingProfile.id);
      }
      await saveServerProfile({
        id: editingProfile?.id,
        name: formData.name.trim(),
        mode: "remote",
        iconKey: formData.iconKey,
        host: formData.host.trim(),
        port: formData.port.trim(),
        enabled: true,
        workspaceInstanceId: hostChanged
          ? undefined
          : editingProfile?.workspaceInstanceId,
        workspaceFingerprint: hostChanged
          ? undefined
          : editingProfile?.workspaceFingerprint,
        trustedAt: hostChanged ? undefined : editingProfile?.trustedAt,
        lastVerifiedAt: hostChanged
          ? undefined
          : editingProfile?.lastVerifiedAt,
      });
      if (
        authEntryMode &&
        hostChanged &&
        editingProfile?.id &&
        pendingWorkspaceJoin?.profileId === editingProfile.id
      ) {
        onPendingWorkspaceJoinChange?.(null);
      }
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
      const deletedProfileId = profilePendingDelete.id;
      await deleteServerProfile(profilePendingDelete.id);
      if (
        authEntryMode &&
        pendingWorkspaceJoin?.profileId === deletedProfileId
      ) {
        onPendingWorkspaceJoinChange?.(null);
      }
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
        const identity = await lanWorkspaceApi.identity(
          `http://${profile.host}:${profile.port}`,
        );
        await saveServerProfile({
          ...profile,
          workspaceInstanceId: identity.workspaceInstanceId,
          workspaceFingerprint: identity.fingerprint,
          trustedAt: profile.trustedAt || new Date().toISOString(),
          lastVerifiedAt: new Date().toISOString(),
        });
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
      if (!authEntryMode) {
        await persistActiveAuthToCurrentServer();
      }
      const identity = await lanWorkspaceApi.identity(
        `http://${profile.host}:${profile.port}`,
      );
      if (
        profile.workspaceFingerprint &&
        profile.workspaceFingerprint !== identity.fingerprint
      ) {
        await clearAuthSnapshotForProfile(profile.id);
        if (authEntryMode && pendingWorkspaceJoin?.profileId === profile.id) {
          onPendingWorkspaceJoinChange?.(null);
        }
        uiToast.error("工作台身份已变化，请重新确认连接后登录");
        await saveServerProfile({
          ...profile,
          workspaceInstanceId: identity.workspaceInstanceId,
          workspaceFingerprint: identity.fingerprint,
          trustedAt: new Date().toISOString(),
          lastVerifiedAt: new Date().toISOString(),
        });
        return;
      }
      await saveServerProfile({
        ...profile,
        workspaceInstanceId: identity.workspaceInstanceId,
        workspaceFingerprint: identity.fingerprint,
        trustedAt: profile.trustedAt || new Date().toISOString(),
        lastVerifiedAt: new Date().toISOString(),
      });
      if (authEntryMode) {
        await clearActiveRuntimeAuth();
        delete myAxios.defaults.headers.common["Authorization"];
        const activated = await activateServerProfile(profile.id);
        if (!activated) {
          uiToast.error(t("workspaceShell.serverSwitchFailed"));
          return;
        }
        if (pendingWorkspaceJoin?.profileId !== activated.id) {
          onPendingWorkspaceJoinChange?.(null);
        }
        uiToast.success(
          t("workspaceShell.serverSwitched", { name: profile.name }),
        );
        return;
      }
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

  const renderLanWorkspaceManagement = () => (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {t("settingsPage.serverEntry.lanMembers.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t("settingsPage.serverEntry.lanMembers.description")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <UiButton
          variant="solid"
          onPress={() => openLanWorkspaceModal("share")}
          className="h-9 min-h-9 rounded-[var(--radius-pill)] bg-[var(--text-primary)] px-4 text-[13px] font-semibold text-[var(--surface-1)]"
        >
          {t("settingsPage.serverEntry.lanMembers.generate")}
        </UiButton>
        <UiButton
          variant="flat"
          onPress={() => openLanWorkspaceModal("requests")}
          className="h-9 min-h-9 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 text-[13px] text-[var(--text-primary)]"
        >
          {t("settingsPage.serverEntry.lanMembers.pendingRequests")}
          {joinRequests.length > 0 ? ` (${joinRequests.length})` : ""}
        </UiButton>
        <UiButton
          variant="flat"
          onPress={() => openLanWorkspaceModal("members")}
          className="h-9 min-h-9 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 text-[13px] text-[var(--text-primary)]"
        >
          {t("settingsPage.serverEntry.lanMembers.joinedMembers")}
          {members.length > 0 ? ` (${members.length})` : ""}
        </UiButton>
      </div>
    </div>
  );

  const renderJoinSharedWorkspace = () =>
    showJoinSharedWorkspace ? (
      <div className="theme-workspace-members space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t("settingsPage.serverEntry.joinShared.title")}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {t(
                authEntryMode
                  ? "settingsPage.serverEntry.joinShared.authDescription"
                  : "settingsPage.serverEntry.joinShared.description",
              )}
            </p>
          </div>
          <UiStatusChip>
            {t(
              authEntryMode
                ? "settingsPage.serverEntry.joinShared.authOnly"
                : "settingsPage.serverEntry.joinShared.cloudOnly",
            )}
          </UiStatusChip>
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <ServerEditorInput
            label={t("settingsPage.serverEntry.joinShared.connectionUrl")}
            placeholder={t(
              "settingsPage.serverEntry.joinShared.connectionPlaceholder",
            )}
            value={joinConnectionUrl}
            onValueChange={setJoinConnectionUrl}
          />
          <ServerEditorInput
            label={t("settingsPage.serverEntry.joinShared.invitationCode")}
            placeholder={t(
              "settingsPage.serverEntry.joinShared.invitationPlaceholder",
            )}
            value={joinInvitationCode}
            onValueChange={(value) => setJoinInvitationCode(value.toUpperCase())}
          />
        </div>
        <div className="flex justify-end">
          <UiButton
            variant="solid"
            isLoading={joiningWorkspace}
            onPress={() =>
              void (authEntryMode
                ? handlePrepareSharedWorkspaceForAuth()
                : handleJoinSharedWorkspace())
            }
            className="h-9 min-h-9 rounded-[var(--radius-pill)] bg-[var(--text-primary)] px-4 text-[13px] font-semibold text-[var(--surface-1)]"
          >
            {t(
              authEntryMode
                ? "settingsPage.serverEntry.joinShared.prepareSubmit"
                : "settingsPage.serverEntry.joinShared.submit",
            )}
          </UiButton>
        </div>
      </div>
    ) : null;

  return (
    <div className="space-y-5">
      {!authEntryMode ? (
        <div className="flex justify-end">
          <UiButton
            variant="solid"
            startContent={<PlusOutlined />}
            onPress={() => openCreate()}
            className="h-9 min-h-9 rounded-[var(--radius-pill)] bg-[var(--text-primary)] px-4 text-[13px] font-semibold text-[var(--surface-1)]"
          >
            {t("settingsPage.serverEntry.actions.add")}
          </UiButton>
        </div>
      ) : null}

      {!authEntryMode ? (
        <div className="space-y-2.5">
          {orderedProfiles.map((profile) => {
            const isActive = profile.id === activeServerProfileId;
            const iconOption = getServerProfileIconOption(
              profile.iconKey,
              profile.mode,
            );

            return (
              <UiCard
                key={profile.id}
                className={`theme-server-profile-card p-4 ${
                  isActive ? "is-active" : ""
                } ${!isActive ? "is-inactive" : ""}`}
                style={
                  getServerProfileIconStyle(
                    profile.iconKey,
                    profile.mode,
                  ) as CSSProperties
                }
              >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="theme-server-profile-card__icon">
                    {switchingProfileId === profile.id ? (
                      <SyncOutlined spin />
                    ) : (
                      iconOption.icon
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {profile.name}
                      </div>
                      {isActive ? (
                        <UiStatusChip tone="success">
                          {t("settingsPage.serverEntry.profile.active")}
                        </UiStatusChip>
                      ) : null}
                    </div>
                    <div className="mt-1 break-all font-mono text-sm text-[var(--text-secondary)]">
                      {profile.host}:{profile.port}
                    </div>
                    <div className="mt-2">
                      {renderProfileTags(profile, false)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <UiButton
                    variant={isActive ? "bordered" : "solid"}
                    startContent={
                      isActive ? <CheckCircleFilled /> : <ThunderboltOutlined />
                    }
                    isLoading={switchingProfileId === profile.id}
                    isDisabled={isActive}
                    onPress={() => void handleActivate(profile)}
                    className={`h-8 min-h-8 rounded-[var(--radius-pill)] px-3 text-[13px] font-semibold ${
                      isActive
                        ? "border-[var(--border-default)] bg-[var(--surface-1)] text-[var(--text-secondary)]"
                        : "bg-[var(--text-primary)] text-[var(--surface-1)]"
                    }`}
                  >
                    {isActive
                      ? t("settingsPage.serverEntry.actions.active")
                      : t("settingsPage.serverEntry.actions.activate")}
                  </UiButton>
                  <UiButton
                    isIconOnly
                    variant="light"
                    aria-label={t("settingsPage.serverEntry.actions.test")}
                    isLoading={testingProfileId === profile.id}
                    onPress={() => void handleTest(profile)}
                    className="h-8 min-h-8 w-8 min-w-8 rounded-full text-[var(--text-primary)]"
                  >
                    <SyncOutlined />
                  </UiButton>
                  {!profile.isBuiltIn ? (
                    <UiButton
                      isIconOnly
                      variant="light"
                      aria-label={t("common.actions.edit")}
                      onPress={() => openEdit(profile)}
                      className="h-8 min-h-8 w-8 min-w-8 rounded-full text-[var(--text-primary)]"
                    >
                      <EditOutlined />
                    </UiButton>
                  ) : null}
                  {!profile.isBuiltIn ? (
                    <UiButton
                      isIconOnly
                      variant="light"
                      aria-label={t("common.actions.delete")}
                      onPress={() => setProfilePendingDelete(profile)}
                      className="h-8 min-h-8 w-8 min-w-8 rounded-full text-[var(--danger)]"
                    >
                      <DeleteOutlined />
                    </UiButton>
                  ) : null}
                </div>
              </div>
              {canManageWorkspace && isActive ? (
                <div className="mt-4 border-t border-[var(--border-default)] pt-4">
                  {renderLanWorkspaceManagement()}
                </div>
              ) : null}
            </UiCard>
          );
        })}
        </div>
      ) : null}

      {renderJoinSharedWorkspace()}

      <UiModal
        isOpen={lanWorkspaceModal === "share"}
        onOpenChange={(open) => {
          if (!open) setLanWorkspaceModal(null);
        }}
        title={t("settingsPage.serverEntry.lanMembers.generate")}
        description={t("settingsPage.serverEntry.lanMembers.shareHint")}
        size="3xl"
        footer={
          <UiButton variant="light" onPress={() => setLanWorkspaceModal(null)}>
            {t("common.actions.close")}
          </UiButton>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {t("settingsPage.serverEntry.lanMembers.shareTitle")}
              </div>
              <div className="mt-1 text-xs text-[var(--text-secondary)]">
                {t("settingsPage.serverEntry.lanMembers.shareHint")}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {invitationCode ? (
                <UiButton
                  size="sm"
                  variant="bordered"
                  startContent={<CopyOutlined />}
                  onPress={() => void handleCopyInvitationShare()}
                  className="h-8 min-h-8 rounded-[var(--radius-pill)] border-[var(--border-default)] text-[var(--text-primary)]"
                >
                  {t("settingsPage.serverEntry.lanMembers.copyShare")}
                </UiButton>
              ) : null}
              <UiButton
                size="sm"
                variant="solid"
                onPress={() => void handleRegenerateInvitation()}
                className="h-8 min-h-8 rounded-[var(--radius-pill)] bg-[var(--text-primary)] px-3 text-[var(--surface-1)]"
              >
                {t("settingsPage.serverEntry.lanMembers.generate")}
              </UiButton>
            </div>
          </div>

          {activeProfile?.mode === "local" && localIPs.length > 1 ? (
            <div>
              <div className="mb-1.5 text-xs text-[var(--text-secondary)]">
                {t("settingsPage.serverEntry.lanMembers.chooseAddress")}
              </div>
              <div className="flex flex-wrap gap-2">
                {localIPs.map((ip) => (
                  <button
                    key={ip}
                    type="button"
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                      shareHost === ip
                        ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--surface-1)]"
                        : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                    }`}
                    onClick={() => setShareHostOverride(ip)}
                  >
                    {ip}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {invitationCode ? (
            <div className="grid gap-2 md:grid-cols-3">
              <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 py-2">
                <div className="text-xs text-[var(--text-secondary)]">
                  {t("settingsPage.serverEntry.lanMembers.connectionUrl")}
                </div>
                <div className="mt-1 break-all font-mono text-sm text-[var(--text-primary)]">
                  {shareUrl}
                </div>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 py-2">
                <div className="text-xs text-[var(--text-secondary)]">
                  {t("settingsPage.serverEntry.lanMembers.port")}
                </div>
                <div className="mt-1 font-mono text-sm text-[var(--text-primary)]">
                  {sharePort}
                </div>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 py-2">
                <div className="text-xs text-[var(--text-secondary)]">
                  {t("settingsPage.serverEntry.lanMembers.invitationCode")}
                </div>
                <div className="mt-1 font-mono text-sm text-[var(--text-primary)]">
                  {invitationCode}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] px-4 py-3 text-sm text-[var(--text-secondary)]">
              {t("common.empty.noData")}
            </div>
          )}
        </div>
      </UiModal>

      <UiModal
        isOpen={lanWorkspaceModal === "requests"}
        onOpenChange={(open) => {
          if (!open) setLanWorkspaceModal(null);
        }}
        title={t("settingsPage.serverEntry.lanMembers.pendingRequests")}
        size="3xl"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setLanWorkspaceModal(null)}
            >
              {t("common.actions.close")}
            </UiButton>
            <UiButton
              variant="flat"
              isLoading={loadingMembers}
              startContent={<SyncOutlined />}
              onPress={() => void refreshWorkspaceMembers()}
              className="h-9 min-h-9 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              {t("common.actions.refresh")}
            </UiButton>
          </>
        }
      >
        <div className="max-h-[58vh] space-y-2 overflow-y-auto pr-1">
          {joinRequests.length === 0 ? (
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] px-4 py-3 text-sm text-[var(--text-secondary)]">
              {t("settingsPage.serverEntry.lanMembers.noPendingRequests")}
            </div>
          ) : (
            joinRequests.map((request) => (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {request.display_name ||
                      request.username ||
                      request.email ||
                      request.device_name ||
                      request.device_key}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {request.identity_source} ·{" "}
                    {request.email || request.device_key}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <UiButton
                    size="sm"
                    variant="solid"
                    onPress={() => void handleApproveRequest(request.id)}
                    className="bg-[var(--text-primary)] text-[var(--surface-1)]"
                  >
                    {t("settingsPage.serverEntry.lanMembers.approve")}
                  </UiButton>
                  <UiButton
                    size="sm"
                    color="danger"
                    variant="flat"
                    onPress={() => void handleRejectRequest(request.id)}
                  >
                    {t("settingsPage.serverEntry.lanMembers.reject")}
                  </UiButton>
                </div>
              </div>
            ))
          )}
        </div>
      </UiModal>

      <UiModal
        isOpen={lanWorkspaceModal === "members"}
        onOpenChange={(open) => {
          if (!open) setLanWorkspaceModal(null);
        }}
        title={t("settingsPage.serverEntry.lanMembers.joinedMembers")}
        size="3xl"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setLanWorkspaceModal(null)}
            >
              {t("common.actions.close")}
            </UiButton>
            <UiButton
              variant="flat"
              isLoading={loadingMembers}
              startContent={<SyncOutlined />}
              onPress={() => void refreshWorkspaceMembers()}
              className="h-9 min-h-9 rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-1)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              {t("common.actions.refresh")}
            </UiButton>
          </>
        }
      >
        <div className="max-h-[58vh] space-y-2 overflow-y-auto pr-1">
          {members.length === 0 ? (
            <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] px-4 py-3 text-sm text-[var(--text-secondary)]">
              {t("common.empty.noData")}
            </div>
          ) : (
            members.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {member.display_name ||
                      member.username ||
                      member.email ||
                      member.account_id}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {member.identity_source} · {member.role_key} ·{" "}
                    {member.status}
                  </div>
                </div>
                <UiButton
                  size="sm"
                  variant="flat"
                  onPress={() => void handleToggleMember(member)}
                  className={
                    member.status === "active"
                      ? "text-[var(--danger)]"
                      : "text-[var(--text-primary)]"
                  }
                >
                  {member.status === "active"
                    ? t("settingsPage.serverEntry.lanMembers.disable")
                    : t("settingsPage.serverEntry.lanMembers.enable")}
                </UiButton>
              </div>
            ))
          )}
        </div>
      </UiModal>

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
              variant="solid"
              startContent={<SaveOutlined />}
              isLoading={saving}
              onPress={() => void handleSave()}
              className="h-10 bg-[var(--text-primary)] px-4 text-sm font-semibold text-[var(--surface-1)]"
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
          <ServerEditorInput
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
            <ServerEditorInput
              label={t("settingsPage.serverEntry.form.host")}
              placeholder={t("settingsPage.serverEntry.form.hostPlaceholder")}
              value={formData.host}
              onValueChange={(value) =>
                setFormData((current) => ({ ...current, host: value }))
              }
              isInvalid={!!formErrors.host}
              errorMessage={formErrors.host}
            />
            <ServerEditorInput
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
            <div className="flex flex-wrap gap-4">
              {SERVER_PROFILE_ICON_OPTIONS.map((option) => {
                const isSelected = formData.iconKey === option.key;

                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-label={t(option.labelKey)}
                    aria-pressed={isSelected}
                    className={`theme-server-icon-option ${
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
  authEntryMode = false,
  pendingWorkspaceJoin,
  onPendingWorkspaceJoinChange,
  visible = true,
  onClose,
  embedded = false,
}: BackendServerSettingsProps) => {
  const { t } = useTranslation();

  if (embedded) {
    return (
      <Content
        authEntryMode={authEntryMode}
        pendingWorkspaceJoin={pendingWorkspaceJoin}
        onPendingWorkspaceJoinChange={onPendingWorkspaceJoinChange}
        onClose={onClose}
      />
    );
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
          <span>
            {t(
              authEntryMode
                ? "settingsPage.serverEntry.joinShared.title"
                : "settingsPage.workspace.title",
            )}
          </span>
        </div>
      }
      size="5xl"
    >
      <Content
        authEntryMode={authEntryMode}
        pendingWorkspaceJoin={pendingWorkspaceJoin}
        onPendingWorkspaceJoinChange={onPendingWorkspaceJoinChange}
        onClose={onClose}
      />
    </UiModal>
  );
};
