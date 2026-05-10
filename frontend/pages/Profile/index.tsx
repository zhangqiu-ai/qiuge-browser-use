import { useEffect, useRef, useState } from "react";
import {
  CheckCircleOutlined,
  CreditCardOutlined,
  GiftOutlined,
  GlobalOutlined,
  LockOutlined,
  MailOutlined,
  RightOutlined,
  SafetyOutlined,
  SaveOutlined,
  SendOutlined,
  UserOutlined,
  WechatOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import config from "../../../config";
import {
  Avatar,
  Spinner,
  Tooltip,
  UiButton,
  UiInput,
  UiModal,
  UiSectionCard,
} from "../../components/ui";
import { uiToast } from "../../components/ui/toast";
import { useAuthStore } from "../../stores";
import type { UpdateUserInfo } from "../../api/slice/auth/types";
import {
  getSubscriptionExpiresAt,
  getSubscriptionPlanLabel,
  isActiveSubscription,
} from "../../utils/subscription";
import { SubscriptionSettingsPanel } from "../Settings/SubscriptionSettingsPanel";
import "./index.css";

const PROFILE_TIER_STYLES: Record<
  string,
  { label: string; badgeText: string; className: string }
> = {
  free: {
    label: "FREE",
    badgeText: "免",
    className: "is-free",
  },
  plus: {
    label: "PLUS",
    badgeText: "P+",
    className: "is-plus",
  },
  pro: {
    label: "PRO",
    badgeText: "PRO",
    className: "is-pro",
  },
};

const isValidAvatarFile = (file: File) =>
  ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
  file.size > 0 &&
  file.size < 2 * 1024 * 1024;

export const Profile = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const logout = useAuthStore((state) => state.logout);
  const getAvatarUrl = useAuthStore((state) => state.getAvatarUrl);
  const updateAvatar = useAuthStore((state) => state.updateAvatar);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const requestEmailChangeCode = useAuthStore(
    (state) => state.requestEmailChangeCode,
  );
  const confirmEmailChange = useAuthStore((state) => state.confirmEmailChange);
  const requestResetCode = useAuthStore((state) => state.requestResetCode);
  const resetPassword = useAuthStore((state) => state.resetPassword);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [activeTab, setActiveTab] = useState<"profile" | "security">("profile");
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    nickname: "",
    username: "",
    wxid: "",
  });
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({
    code: "",
    email: "",
    verificationToken: "",
  });
  const [sendingEmailCode, setSendingEmailCode] = useState(false);
  const [emailChanging, setEmailChanging] = useState(false);
  const [emailCountdown, setEmailCountdown] = useState(0);
  const [passwordForm, setPasswordForm] = useState({
    code: "",
    confirmPassword: "",
    newPassword: "",
    verificationToken: "",
  });
  const [sendingPasswordCode, setSendingPasswordCode] = useState(false);
  const [passwordCountdown, setPasswordCountdown] = useState(0);
  const [resetPasswordLoading, setResetPasswordLoading] = useState(false);

  const packageKey = userInfo?.package_key?.toLowerCase() || "free";
  const packageMeta =
    PROFILE_TIER_STYLES[packageKey] || PROFILE_TIER_STYLES.free;
  const hasActiveSubscription = isActiveSubscription(userInfo?.subscription);
  const subscriptionExpiresAt = getSubscriptionExpiresAt(
    userInfo?.subscription,
  );
  const isOfflineUser = userInfo?.identity_source === "offline";
  const isCloudUser = userInfo?.identity_source === "cloud";

  useEffect(() => {
    if (!userInfo) return;
    setProfileForm({
      nickname: userInfo.nickname || "",
      username: userInfo.username || "",
      wxid: userInfo.wxid || "",
    });
  }, [userInfo]);

  useEffect(() => {
    let ignore = false;
    const fetchAvatar = async () => {
      if (!userInfo) return;
      try {
        setAvatarLoading(true);
        const nextAvatarUrl = await getAvatarUrl();
        if (!ignore) setAvatarUrl(nextAvatarUrl);
      } finally {
        if (!ignore) setAvatarLoading(false);
      }
    };

    void fetchAvatar();
    return () => {
      ignore = true;
    };
  }, [getAvatarUrl, userInfo]);

  useEffect(() => {
    if (emailCountdown <= 0) return undefined;
    const timer = window.setTimeout(
      () => setEmailCountdown(emailCountdown - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [emailCountdown]);

  useEffect(() => {
    if (passwordCountdown <= 0) return undefined;
    const timer = window.setTimeout(
      () => setPasswordCountdown(passwordCountdown - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [passwordCountdown]);

  if (!userInfo) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const formatDate = (value: string | null) => {
    if (!value) return t("profilePage.subscription.longTerm");
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString();
  };

  const switchToOnlineLogin = async () => {
    await logout();
    navigate(config.routeKeys.auth.path, { replace: true });
  };

  const saveProfile = async () => {
    if (!profileForm.username.trim()) {
      uiToast.error(t("usernameRequired"));
      return;
    }
    const payload: UpdateUserInfo = {
      nickname: profileForm.nickname.trim(),
      username: profileForm.username.trim(),
      wxid: profileForm.wxid.trim(),
    };

    setProfileSaving(true);
    const ok = await updateProfile(payload);
    setProfileSaving(false);
    if (ok) {
      uiToast.success(t("profileUpdated"));
    }
  };

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isValidAvatarFile(file)) {
      uiToast.error(t("profilePage.avatar.invalidFile"));
      return;
    }

    setAvatarLoading(true);
    const ok = await updateAvatar(file);
    if (ok) {
      setAvatarUrl(await getAvatarUrl());
      uiToast.success(t("avatarUpdated"));
    }
    setAvatarLoading(false);
  };

  const sendEmailChangeCode = async () => {
    const email = emailForm.email.trim();
    if (!email) {
      uiToast.error(t("emailRequired"));
      return;
    }
    setSendingEmailCode(true);
    const token = await requestEmailChangeCode(email);
    setSendingEmailCode(false);
    if (token) {
      setEmailForm((current) => ({ ...current, verificationToken: token }));
      setEmailCountdown(60);
      uiToast.success(t("verificationCodeSent"));
    }
  };

  const submitEmailChange = async () => {
    if (!emailForm.email.trim() || !emailForm.code.trim()) {
      uiToast.error(t("profilePage.emailChange.required"));
      return;
    }
    setEmailChanging(true);
    const ok = await confirmEmailChange({
      code: emailForm.code.trim(),
      email: emailForm.email.trim(),
      verification_token: emailForm.verificationToken,
    });
    setEmailChanging(false);
    if (ok) {
      setEmailModalOpen(false);
      setEmailForm({ code: "", email: "", verificationToken: "" });
      uiToast.success(t("profilePage.emailChange.updated"));
    }
  };

  const sendPasswordCode = async () => {
    if (!userInfo.email) {
      uiToast.error(t("emailRequired"));
      return;
    }
    setSendingPasswordCode(true);
    const token = await requestResetCode(userInfo.email);
    setSendingPasswordCode(false);
    if (token) {
      setPasswordForm((current) => ({ ...current, verificationToken: token }));
      setPasswordCountdown(60);
    }
  };

  const submitPasswordReset = async () => {
    if (!passwordForm.code.trim() || !passwordForm.newPassword) {
      uiToast.error(t("profilePage.password.required"));
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      uiToast.error(t("passwordLength"));
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      uiToast.error(t("passwordsMustMatch"));
      return;
    }
    setResetPasswordLoading(true);
    const ok = await resetPassword({
      code: passwordForm.code.trim(),
      email: userInfo.email,
      new_password: passwordForm.newPassword,
      verification_token: passwordForm.verificationToken,
    });
    setResetPasswordLoading(false);
    if (ok) {
      setPasswordForm({
        code: "",
        confirmPassword: "",
        newPassword: "",
        verificationToken: "",
      });
      uiToast.success(t("passwordUpdated"));
    }
  };

  const profileName = userInfo.nickname || userInfo.username || userInfo.email;
  const inputClassNames = {
    base: "w-full max-w-none",
    innerWrapper: "w-full",
    input:
      "border-0 bg-transparent text-sm text-[var(--text-primary)] shadow-none outline-none",
    mainWrapper: "w-full",
    inputWrapper:
      "h-12 w-full max-w-none rounded-[6.08px] !border !border-[var(--border-default)] bg-[var(--surface-1)] px-4 ring-1 ring-inset ring-[var(--border-default)] data-[hover=true]:!border-[var(--border-strong)] data-[hover=true]:ring-[var(--border-strong)] group-data-[focus=true]:!border-[var(--accent)] group-data-[focus=true]:ring-[var(--accent)]",
  };
  const planTitle = isOfflineUser
    ? t("profilePage.subscription.offlineStatus")
    : hasActiveSubscription
      ? getSubscriptionPlanLabel(userInfo.subscription)
      : t("profilePage.subscription.inactiveStatus");
  const planDescription = isOfflineUser
    ? t("profilePage.subscription.offlineDescription")
    : hasActiveSubscription
      ? t("profilePage.subscription.expiresAt", {
          date: formatDate(subscriptionExpiresAt),
        })
      : t("profilePage.subscription.inactiveDescription");
  const benefitItems = [
    t("profilePage.benefits.aiAssistant"),
    t("profilePage.benefits.responseSpeed"),
    t("profilePage.benefits.dailyQuota"),
  ];

  return (
    <div className="theme-page theme-page--management profile-page">
      <div className="profile-shell">
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            role="tablist"
            aria-label={t("profile")}
            className="profile-tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "profile"}
              className={`profile-tab ${
                activeTab === "profile"
                  ? "profile-tab--active"
                  : "profile-tab--inactive"
              }`}
              onClick={() => setActiveTab("profile")}
            >
              <UserOutlined />
              {t("profileInformation")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "security"}
              className={`profile-tab ${
                activeTab === "security"
                  ? "profile-tab--active"
                  : "profile-tab--inactive"
              }`}
              onClick={() => setActiveTab("security")}
            >
              <LockOutlined />
              {t("security")}
            </button>
          </div>

          <div className="profile-panel">
            {activeTab === "profile" ? (
              <div className="profile-grid">
                <UiSectionCard className="profile-card profile-side-card">
                  <div className="flex h-full flex-col items-center">
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <span className="relative inline-flex">
                          {avatarLoading ? (
                            <span className="profile-avatar-loader">
                              <Spinner />
                            </span>
                          ) : (
                            <Avatar
                              src={avatarUrl}
                              icon={<UserOutlined />}
                              className="profile-avatar"
                            />
                          )}
                          <Tooltip
                            content={`${t("profilePage.accountTier")}: ${
                              userInfo.package_name || packageMeta.label
                            }`}
                          >
                            <span
                              className={`absolute right-1 top-1 inline-flex h-8 min-w-11 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--surface-1)] px-3 text-xs font-semibold text-[var(--accent)] shadow-sm ${packageMeta.className}`}
                            >
                              {packageMeta.badgeText}
                            </span>
                          </Tooltip>
                        </span>
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(event) => {
                          void handleAvatarFile(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                      <div className="profile-name">{profileName}</div>
                      <div className="profile-name-label">{t("nickname")}</div>
                    </div>

                    <div className="profile-side-divider" />

                    <div className="profile-benefits">
                      {benefitItems.map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-3 text-sm text-[var(--text-muted)]"
                        >
                          <CheckCircleOutlined className="text-[var(--accent)]" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>

                    <UiButton
                      className="profile-benefit-button"
                      startContent={<GiftOutlined />}
                      variant="flat"
                      onPress={() => setSubscriptionModalOpen(true)}
                    >
                      {t("profilePage.benefits.viewGift")}
                    </UiButton>
                  </div>
                </UiSectionCard>

                <div className="profile-main-column">
                  <UiSectionCard className="profile-card profile-plan-card">
                    <div className="flex items-center gap-6">
                      <div className="profile-plan-icon">
                        <GlobalOutlined />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="whitespace-nowrap text-xl font-semibold text-[var(--text-primary)]">
                          {planTitle}
                        </div>
                        <div className="mt-2 whitespace-nowrap text-sm text-[var(--text-muted)]">
                          {planDescription}
                        </div>
                      </div>
                      <UiButton
                        className="h-10 shrink-0 rounded-[6.08px] border-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent)]"
                        startContent={<CreditCardOutlined />}
                        variant="bordered"
                        onPress={() =>
                          isOfflineUser
                            ? void switchToOnlineLogin()
                            : setSubscriptionModalOpen(true)
                        }
                      >
                        {isOfflineUser
                          ? t("profilePage.subscription.onlineLogin")
                          : hasActiveSubscription
                            ? t("profilePage.subscription.renew")
                            : t("profilePage.subscription.subscribe")}
                      </UiButton>
                      <RightOutlined className="text-lg text-[var(--text-muted)]" />
                    </div>
                  </UiSectionCard>

                  <UiSectionCard className="profile-card profile-info-card">
                    <h2 className="profile-section-title">
                      {t("profilePage.personalInfo")}
                    </h2>
                    <div className="profile-info-grid">
                      <div className="flex items-center gap-3 text-sm font-medium text-[var(--text-primary)]">
                        <UserOutlined className="text-[var(--text-secondary)]" />
                        <span>{t("username")}</span>
                      </div>
                      <UiInput
                        aria-label={t("username")}
                        value={profileForm.username}
                        isRequired
                        classNames={inputClassNames}
                        onValueChange={(value) =>
                          setProfileForm((current) => ({
                            ...current,
                            username: value,
                          }))
                        }
                      />
                      <div />

                      <div className="flex items-center gap-3 text-sm font-medium text-[var(--text-primary)]">
                        <MailOutlined className="text-[var(--text-secondary)]" />
                        <span>{t("email")}</span>
                      </div>
                      <UiInput
                        aria-label={t("email")}
                        value={userInfo.email}
                        isReadOnly
                        classNames={inputClassNames}
                      />
                      {isCloudUser ? (
                        <UiButton
                          size="sm"
                          variant="light"
                          className="h-9 justify-start px-0 text-sm font-semibold text-[var(--accent)]"
                          onPress={() => {
                            setEmailForm({
                              code: "",
                              email: "",
                              verificationToken: "",
                            });
                            setEmailModalOpen(true);
                          }}
                        >
                          {t("profilePage.emailChange.action")}
                        </UiButton>
                      ) : (
                        <div />
                      )}

                      <div className="flex items-center gap-3 text-sm font-medium text-[var(--text-primary)]">
                        <UserOutlined className="text-[var(--text-secondary)]" />
                        <span>{t("nickname")}</span>
                      </div>
                      <UiInput
                        aria-label={t("nickname")}
                        value={profileForm.nickname}
                        placeholder={t("profilePage.notSet")}
                        classNames={inputClassNames}
                        onValueChange={(value) =>
                          setProfileForm((current) => ({
                            ...current,
                            nickname: value,
                          }))
                        }
                      />
                      <div />

                      <div className="flex items-center gap-3 text-sm font-medium text-[var(--text-primary)]">
                        <WechatOutlined className="text-[var(--text-secondary)]" />
                        <span>{t("wxid")}</span>
                      </div>
                      <UiInput
                        aria-label={t("wxid")}
                        value={profileForm.wxid}
                        placeholder={t("profilePage.notSet")}
                        classNames={inputClassNames}
                        onValueChange={(value) =>
                          setProfileForm((current) => ({
                            ...current,
                            wxid: value,
                          }))
                        }
                      />
                      <div />
                    </div>
                    <div className="profile-info-actions">
                      <UiButton
                        className="profile-save-button"
                        isLoading={profileSaving}
                        startContent={<SaveOutlined />}
                        onPress={() => void saveProfile()}
                      >
                        {t("common.actions.save")}
                      </UiButton>
                    </div>
                  </UiSectionCard>
                </div>
              </div>
            ) : (
              <div className="profile-security-panel">
                <UiSectionCard className="profile-card profile-security-card">
                  <div className="profile-security-inner">
                    <div className="profile-security-icon">
                      <SafetyOutlined />
                    </div>
                    <h2 className="profile-security-title">
                      {t("changePassword")}
                    </h2>
                    <p className="profile-security-description">
                      {t("passwordDescription")}
                    </p>

                    <div className="profile-security-form">
                      <label className="text-sm font-semibold text-[var(--text-primary)]">
                        {t("verificationCode")}
                      </label>
                      <UiInput
                        aria-label={t("verificationCode")}
                        value={passwordForm.code}
                        isDisabled={isOfflineUser}
                        classNames={inputClassNames}
                        onValueChange={(value) =>
                          setPasswordForm((current) => ({
                            ...current,
                            code: value,
                          }))
                        }
                      />
                      <UiButton
                        className="h-12 rounded-[6.08px] border-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent)]"
                        isDisabled={isOfflineUser || passwordCountdown > 0}
                        isLoading={sendingPasswordCode}
                        startContent={<SendOutlined />}
                        variant="bordered"
                        onPress={() => void sendPasswordCode()}
                      >
                        {passwordCountdown > 0
                          ? `${passwordCountdown}s`
                          : t("getCode")}
                      </UiButton>

                      <label className="text-sm font-semibold text-[var(--text-primary)]">
                        {t("newPassword")}
                      </label>
                      <div className="col-span-2">
                        <UiInput
                          aria-label={t("newPassword")}
                          type="password"
                          value={passwordForm.newPassword}
                          isDisabled={isOfflineUser}
                          classNames={inputClassNames}
                          onValueChange={(value) =>
                            setPasswordForm((current) => ({
                              ...current,
                              newPassword: value,
                            }))
                          }
                        />
                        <div className="mt-2 text-sm text-[var(--text-muted)]">
                          {t("profilePage.password.hint")}
                        </div>
                      </div>

                      <label className="text-sm font-semibold text-[var(--text-primary)]">
                        {t("confirmPassword")}
                      </label>
                      <div className="col-span-2">
                        <UiInput
                          aria-label={t("confirmPassword")}
                          type="password"
                          value={passwordForm.confirmPassword}
                          isDisabled={isOfflineUser}
                          classNames={inputClassNames}
                          onValueChange={(value) =>
                            setPasswordForm((current) => ({
                              ...current,
                              confirmPassword: value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <UiButton
                      className="profile-security-save-button"
                      isDisabled={isOfflineUser}
                      isLoading={resetPasswordLoading}
                      startContent={<LockOutlined />}
                      onPress={() => void submitPasswordReset()}
                    >
                      {t("updatePassword")}
                    </UiButton>
                  </div>
                </UiSectionCard>
              </div>
            )}
          </div>
        </div>
      </div>

      <UiModal
        isOpen={emailModalOpen}
        onOpenChange={setEmailModalOpen}
        title={t("profilePage.emailChange.title")}
        footer={
          <div className="profile-email-modal-actions">
            <UiButton
              className="profile-email-modal-cancel"
              variant="light"
              onPress={() => setEmailModalOpen(false)}
            >
              {t("cancel")}
            </UiButton>
            <UiButton
              className="profile-email-modal-confirm"
              isLoading={emailChanging}
              startContent={<SaveOutlined />}
              onPress={() => void submitEmailChange()}
            >
              {t("profilePage.emailChange.confirm")}
            </UiButton>
          </div>
        }
      >
        <div className="profile-email-modal">
          <label
            className="profile-email-modal-label"
            htmlFor="profile-email-change-email"
          >
            {t("profilePage.emailChange.newEmail")}
          </label>
          <div className="profile-email-modal-field">
            <UiInput
              id="profile-email-change-email"
              aria-label={t("profilePage.emailChange.newEmail")}
              type="email"
              value={emailForm.email}
              classNames={inputClassNames}
              startContent={<MailOutlined />}
              onValueChange={(value) =>
                setEmailForm((current) => ({ ...current, email: value }))
              }
            />
          </div>

          <label
            className="profile-email-modal-label"
            htmlFor="profile-email-change-code"
          >
            {t("verificationCode")}
          </label>
          <div className="profile-email-modal-code-row">
            <UiInput
              id="profile-email-change-code"
              aria-label={t("verificationCode")}
              value={emailForm.code}
              classNames={inputClassNames}
              onValueChange={(value) =>
                setEmailForm((current) => ({ ...current, code: value }))
              }
            />
            <UiButton
              className="profile-email-modal-code-button"
              isDisabled={emailCountdown > 0}
              isLoading={sendingEmailCode}
              startContent={<SendOutlined />}
              onPress={() => void sendEmailChangeCode()}
            >
              {emailCountdown > 0 ? `${emailCountdown}s` : t("getCode")}
            </UiButton>
          </div>
        </div>
      </UiModal>

      <UiModal
        isOpen={subscriptionModalOpen}
        onOpenChange={setSubscriptionModalOpen}
        size="4xl"
      >
        <SubscriptionSettingsPanel
          onClose={() => setSubscriptionModalOpen(false)}
        />
      </UiModal>
    </div>
  );
};
