import { useState, useEffect } from "react";
import {
  Card,
  Avatar,
  Typography,
  Button,
  Form,
  Input,
  Row,
  Col,
  Upload,
  message,
  Spin,
  Tabs,
  Tooltip,
} from "antd";
import {
  UserOutlined,
  MailOutlined,
  EditOutlined,
  SaveOutlined,
  LockOutlined,
  CameraOutlined,
  IdcardOutlined,
  SendOutlined,
  CreditCardOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import config from "../../../config";
import { useAuthStore, useSettingsStore } from "../../stores";
import { authApi } from "../../api";
import type { UploadProps } from "antd/es/upload/interface";
import type { UpdateUserInfo } from "../../api/slice/auth/types";
import {
  getSubscriptionExpiresAt,
  getSubscriptionPlanLabel,
  isActiveSubscription,
} from "../../utils/subscription";

const { Title, Text } = Typography;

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

export const Profile = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const logout = useAuthStore((state) => state.logout);
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);

  const [form] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [resetPasswordLoading, setResetPasswordLoading] = useState(false);

  const packageKey = userInfo?.package_key?.toLowerCase() || "free";
  const packageMeta =
    PROFILE_TIER_STYLES[packageKey] || PROFILE_TIER_STYLES.free;
  const hasActiveSubscription = isActiveSubscription(userInfo?.subscription);
  const subscriptionExpiresAt = getSubscriptionExpiresAt(
    userInfo?.subscription,
  );
  const isOfflineUser = userInfo?.identity_source === "offline";

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (userInfo) {
      form.setFieldsValue({
        email: userInfo.email,
        nickname: userInfo.nickname,
        username: userInfo.username,
        wxid: userInfo.wxid,
      });
    }
  }, [userInfo, form]);

  useEffect(() => {
    const fetchAvatar = async () => {
      try {
        setAvatarLoading(true);
        const avatarUrl = await authApi.getAvatarApi();
        setAvatarUrl(avatarUrl);
      } catch (error) {
        console.error("Failed to load avatar:", error);
      } finally {
        setAvatarLoading(false);
      }
    };

    if (userInfo) {
      fetchAvatar();
    }
  }, [userInfo]);

  const handleEdit = () => {
    setEditMode(true);
  };

  const formatDate = (value: string | null) => {
    if (!value) return t("profilePage.subscription.longTerm");
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString();
  };

  const openSubscriptionSettings = () => {
    navigate(config.routeKeys.settings.path, {
      state: { settingsCategory: "subscription" },
    });
  };

  const switchToOnlineLogin = async () => {
    await logout();
    navigate(config.routeKeys.auth.path, { replace: true });
  };

  const handleCancel = () => {
    form.setFieldsValue({
      email: userInfo?.email,
      nickname: userInfo?.nickname,
      username: userInfo?.username,
      wxid: userInfo?.wxid,
    });
    setEditMode(false);
  };

  const handleSubmit = async (values: UpdateUserInfo) => {
    try {
      setLoading(true);
      await authApi.updateUserInfoApi(values);
      await useAuthStore.getState().getUserInfo();
      setEditMode(false);
      message.success(t("profileUpdated"));
    } catch (error: any) {
      console.error("Update failed:", error);
      // 提取后端返回的具体错误信息
      const errorMessage =
        error.response?.data?.error || t("profileUpdateFailed");
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const validateFileType = (file: File) => {
    const isJpgOrPng = file.type === "image/jpeg" || file.type === "image/png";
    if (!isJpgOrPng) {
      message.error(t("onlyJpgPngAllowed"));
    }
    return isJpgOrPng;
  };

  const validateFileSize = (file: File) => {
    const isLessThan2MB = file.size / 1024 / 1024 < 2;
    if (!isLessThan2MB) {
      message.error(t("imageMustSmallerThan2MB"));
    }
    return isLessThan2MB;
  };

  const handleAvatarChange: UploadProps["onChange"] = (info) => {
    if (info.file.status === "uploading") {
      setAvatarLoading(true);
    } else {
      setAvatarLoading(false);
    }
  };

  const beforeUpload = (file: File) => {
    return validateFileType(file) && validateFileSize(file);
  };

  const handleSendCode = async () => {
    try {
      const email = userInfo?.email;
      if (!email) {
        message.error(t("emailRequired"));
        return;
      }

      setSendingCode(true);
      const response = await authApi.getResetPasswordCodeApi({ email });

      if (response && response.data.verification_token) {
        // 保存验证token
        passwordForm.setFieldsValue({
          verification_token: response.data.verification_token,
          email,
        });
        message.success(t("verificationCodeSent"));
        setCountdown(60); // 60秒倒计时
      }
    } catch (error: any) {
      console.error("Send code error:", error);
      // 提取后端返回的具体错误信息
      const errorMessage = error.response?.data?.error || t("sendCodeFailed");
      message.error(errorMessage);
    } finally {
      setSendingCode(false);
    }
  };

  const handleResetPassword = async (values: any) => {
    try {
      setResetPasswordLoading(true);
      const resetData = {
        email: userInfo?.email || "",
        code: values.code,
        verification_token: values.verification_token,
        new_password: values.new_password,
      };

      await authApi.resetPasswordApi(resetData);
      message.success(t("passwordUpdated"));
      passwordForm.resetFields();
    } catch (error: any) {
      console.error("Reset password error:", error);
      // 提取后端返回的具体错误信息
      const errorMessage =
        error.response?.data?.error || t("passwordUpdateFailed");
      message.error(errorMessage);
    } finally {
      setResetPasswordLoading(false);
    }
  };

  if (!userInfo) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div
      className={`p-6 min-h-screen ${isDarkMode ? "bg-gray-900" : "bg-gray-50"}`}
    >
      <div className="max-w-4xl mx-auto">
        <Title
          level={2}
          className={`mb-6 ${isDarkMode ? "text-white" : "text-gray-800"}`}
        >
          {t("profile")}
        </Title>

        <Tabs
          defaultActiveKey="profile"
          className={`${isDarkMode ? "ant-tabs-dark" : ""}`}
          items={[
            {
              key: "profile",
              label: (
                <span>
                  <UserOutlined className="mr-2" />
                  {t("profileInformation")}
                </span>
              ),
              children: (
                <>
                  <Card
                    className={`profile-subscription-card shadow-lg overflow-hidden transition-all duration-300 ${
                      isDarkMode
                        ? "bg-gray-800 border-gray-700 text-gray-100"
                        : "bg-white border-gray-100"
                    }`}
                    variant="borderless"
                    style={{ borderRadius: "12px", marginBottom: 16 }}
                  >
                    <div className="profile-subscription-card__body">
                      <div>
                        <Text className="profile-subscription-card__eyebrow">
                          {t("profilePage.subscription.title")}
                        </Text>
                        <Title
                          level={4}
                          className={`profile-subscription-card__title ${isDarkMode ? "text-white" : "text-gray-800"}`}
                        >
                          {isOfflineUser
                            ? t("profilePage.subscription.offlineStatus")
                            : hasActiveSubscription
                              ? getSubscriptionPlanLabel(userInfo.subscription)
                              : t("profilePage.subscription.inactiveStatus")}
                        </Title>
                        <Text
                          className={`profile-subscription-card__description ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                        >
                          {isOfflineUser
                            ? t("profilePage.subscription.offlineDescription")
                            : hasActiveSubscription
                              ? t("profilePage.subscription.expiresAt", {
                                  date: formatDate(subscriptionExpiresAt),
                                })
                              : t(
                                  "profilePage.subscription.inactiveDescription",
                                )}
                        </Text>
                      </div>
                      <Button
                        type="primary"
                        icon={<CreditCardOutlined />}
                        onClick={() =>
                          isOfflineUser
                            ? void switchToOnlineLogin()
                            : openSubscriptionSettings()
                        }
                      >
                        {isOfflineUser
                          ? t("profilePage.subscription.onlineLogin")
                          : hasActiveSubscription
                            ? t("profilePage.subscription.renew")
                            : t("profilePage.subscription.subscribe")}
                      </Button>
                    </div>
                  </Card>

                  <Card
                    className={`shadow-lg overflow-hidden transition-all duration-300 ${
                      isDarkMode
                        ? "bg-gray-800 border-gray-700 text-gray-100"
                        : "bg-white border-gray-100"
                    }`}
                    variant="borderless"
                    style={{ borderRadius: "12px" }}
                  >
                    <div className="flex flex-col md:flex-row gap-6 md:items-start">
                      <div className="flex flex-col items-center">
                        <Upload
                          name="avatar"
                          showUploadList={false}
                          beforeUpload={beforeUpload}
                          onChange={handleAvatarChange}
                          customRequest={async ({
                            file,
                            onSuccess,
                            onError,
                          }) => {
                            try {
                              if (
                                file &&
                                validateFileType(file as File) &&
                                validateFileSize(file as File)
                              ) {
                                await authApi.updateAvatarApi(file as File);
                                const newAvatarUrl =
                                  await authApi.getAvatarApi();
                                setAvatarUrl(newAvatarUrl);
                                message.success(t("avatarUpdated"));
                                onSuccess?.(file);
                              } else {
                                onError?.(new Error("Invalid file"));
                              }
                            } catch (error) {
                              console.error("Avatar update failed:", error);
                              message.error(t("avatarUpdateFailed"));
                              onError?.(error as Error);
                            }
                          }}
                        >
                          <div className="relative cursor-pointer group">
                            {avatarLoading ? (
                              <div className="w-32 h-32 rounded-full flex items-center justify-center bg-gray-200">
                                <Spin />
                              </div>
                            ) : (
                              <>
                                <div className="relative inline-flex">
                                  <Avatar
                                    src={avatarUrl}
                                    icon={<UserOutlined />}
                                    size={128}
                                    className="border-4 border-blue-500 shadow-lg transition-all duration-200 group-hover:opacity-80"
                                  />
                                  <Tooltip
                                    title={`${t("profilePage.accountTier")}: ${userInfo.package_name || packageMeta.label}`}
                                  >
                                    <span
                                      className={`absolute right-1 top-1 inline-flex h-8 min-w-8 items-center justify-center rounded-full border text-[11px] font-semibold tracking-[0.08em] shadow-sm ${packageMeta.className}`}
                                      style={{
                                        paddingInline:
                                          packageMeta.badgeText.length > 2
                                            ? 7
                                            : 0,
                                        background:
                                          packageMeta.className === "is-pro"
                                            ? "color-mix(in srgb, var(--surface-1) 88%, var(--text-primary) 12%)"
                                            : packageMeta.className ===
                                                "is-plus"
                                              ? "color-mix(in srgb, var(--surface-1) 92%, color-mix(in srgb, var(--accent) 16%, transparent))"
                                              : "color-mix(in srgb, var(--surface-1) 92%, color-mix(in srgb, var(--text-secondary) 12%, transparent))",
                                        color:
                                          packageMeta.className === "is-pro"
                                            ? "var(--text-primary)"
                                            : packageMeta.className ===
                                                "is-plus"
                                              ? "var(--accent)"
                                              : "var(--text-secondary)",
                                        borderColor:
                                          packageMeta.className === "is-pro"
                                            ? "color-mix(in srgb, var(--text-primary) 12%, var(--border-default))"
                                            : packageMeta.className ===
                                                "is-plus"
                                              ? "color-mix(in srgb, var(--accent) 24%, var(--border-default))"
                                              : "color-mix(in srgb, var(--text-secondary) 12%, var(--border-default))",
                                        backdropFilter: "blur(10px)",
                                      }}
                                    >
                                      {packageMeta.badgeText}
                                    </span>
                                  </Tooltip>
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-200">
                                  <CameraOutlined className="text-white text-2xl" />
                                </div>
                              </>
                            )}
                          </div>
                        </Upload>
                        <Title
                          level={4}
                          className={`mt-3 mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                        >
                          {userInfo.nickname || userInfo.username}
                        </Title>
                        {userInfo.role_name ? (
                          <Text
                            className={`mt-2 text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                          >
                            {userInfo.role_name}
                          </Text>
                        ) : null}
                      </div>

                      <div className="flex-1">
                        <Form
                          form={form}
                          layout="vertical"
                          onFinish={handleSubmit}
                          className="w-full"
                          initialValues={{
                            email: userInfo.email,
                            nickname: userInfo.nickname,
                            username: userInfo.username,
                            wxid: userInfo.wxid,
                          }}
                        >
                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="username"
                                label={
                                  <span
                                    className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                                  >
                                    {t("username")}
                                  </span>
                                }
                                rules={[
                                  {
                                    required: true,
                                    message: t("usernameRequired"),
                                  },
                                ]}
                              >
                                <Input
                                  prefix={<IdcardOutlined />}
                                  disabled={!editMode}
                                  className={
                                    isDarkMode
                                      ? "bg-gray-700 text-white border-gray-600"
                                      : ""
                                  }
                                />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="email"
                                label={
                                  <span
                                    className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                                  >
                                    {t("email")}
                                  </span>
                                }
                                rules={[
                                  {
                                    required: true,
                                    message: t("emailRequired"),
                                  },
                                  { type: "email", message: t("invalidEmail") },
                                ]}
                              >
                                <Input
                                  id="profile-email"
                                  prefix={<MailOutlined />}
                                  disabled={!editMode}
                                  className={
                                    isDarkMode
                                      ? "bg-gray-700 text-white border-gray-600"
                                      : ""
                                  }
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="nickname"
                                label={
                                  <span
                                    className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                                  >
                                    {t("nickname")}
                                  </span>
                                }
                              >
                                <Input
                                  prefix={<UserOutlined />}
                                  disabled={!editMode}
                                  className={
                                    isDarkMode
                                      ? "bg-gray-700 text-white border-gray-600"
                                      : ""
                                  }
                                />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="wxid"
                                label={
                                  <span
                                    className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                                  >
                                    {t("wxid")}
                                  </span>
                                }
                              >
                                <Input
                                  prefix={<IdcardOutlined />}
                                  disabled={!editMode}
                                  className={
                                    isDarkMode
                                      ? "bg-gray-700 text-white border-gray-600"
                                      : ""
                                  }
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                          <div className="flex justify-end mt-4">
                            {!editMode ? (
                              <Button
                                onClick={handleEdit}
                                icon={<EditOutlined />}
                                type="primary"
                                className="rounded-md"
                              >
                                {t("edit")}
                              </Button>
                            ) : (
                              <>
                                <Button
                                  onClick={handleCancel}
                                  className={`rounded-md mr-2 ${isDarkMode ? "text-white border-gray-600" : ""}`}
                                >
                                  {t("cancel")}
                                </Button>
                                <Button
                                  type="primary"
                                  htmlType="submit"
                                  loading={loading}
                                  icon={<SaveOutlined />}
                                  className="rounded-md"
                                >
                                  {t("saveChanges")}
                                </Button>
                              </>
                            )}
                          </div>
                        </Form>
                      </div>
                    </div>
                  </Card>
                </>
              ),
            },
            {
              key: "security",
              label: (
                <span>
                  <LockOutlined className="mr-2" />
                  {t("security")}
                </span>
              ),
              children: (
                <>
                  <Card
                    className={`shadow-lg overflow-hidden transition-all duration-300 ${
                      isDarkMode
                        ? "bg-gray-800 border-gray-700 text-gray-100"
                        : "bg-white border-gray-100"
                    }`}
                    variant="borderless"
                    style={{ borderRadius: "12px" }}
                  >
                    <Title
                      level={4}
                      className={`mb-2 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      {t("changePassword")}
                    </Title>
                    <Text
                      className={`block mb-6 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}
                    >
                      {t("passwordDescription")}
                    </Text>

                    <Form
                      form={passwordForm}
                      layout="vertical"
                      onFinish={handleResetPassword}
                      className="max-w-lg mx-auto"
                    >
                      <Form.Item name="email" hidden>
                        <Input id="reset-password-email" />
                      </Form.Item>

                      <Form.Item name="verification_token" hidden>
                        <Input />
                      </Form.Item>

                      <Form.Item
                        label={
                          <span
                            className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                          >
                            {t("verificationCode")}
                          </span>
                        }
                        required
                      >
                        <Row gutter={8}>
                          <Col span={16}>
                            <Form.Item
                              name="code"
                              noStyle
                              rules={[
                                {
                                  required: true,
                                  message: t("verificationCodeRequired"),
                                },
                                {
                                  pattern: /^\d+$/,
                                  message: t("verificationCodeFormat"),
                                },
                              ]}
                            >
                              <Input
                                placeholder={t("enterVerificationCode")}
                                className={
                                  isDarkMode
                                    ? "bg-gray-700 text-white border-gray-600"
                                    : ""
                                }
                              />
                            </Form.Item>
                          </Col>
                          <Col span={8}>
                            <Button
                              type="primary"
                              loading={sendingCode}
                              onClick={handleSendCode}
                              disabled={countdown > 0}
                              icon={<SendOutlined />}
                              className="w-full"
                            >
                              {countdown > 0 ? `${countdown}s` : t("getCode")}
                            </Button>
                          </Col>
                        </Row>
                      </Form.Item>

                      <Form.Item
                        name="new_password"
                        label={
                          <span
                            className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                          >
                            {t("newPassword")}
                          </span>
                        }
                        rules={[
                          { required: true, message: t("newPasswordRequired") },
                          { min: 8, message: t("passwordLength") },
                        ]}
                      >
                        <Input.Password
                          placeholder={t("enterNewPassword")}
                          className={
                            isDarkMode
                              ? "bg-gray-700 text-white border-gray-600"
                              : ""
                          }
                        />
                      </Form.Item>

                      <Form.Item
                        name="confirm_password"
                        label={
                          <span
                            className={`${isDarkMode ? "text-white" : "text-gray-700"}`}
                          >
                            {t("confirmPassword")}
                          </span>
                        }
                        dependencies={["new_password"]}
                        rules={[
                          {
                            required: true,
                            message: t("confirmPasswordRequired"),
                          },
                          ({ getFieldValue }) => ({
                            validator(_, value) {
                              if (
                                !value ||
                                getFieldValue("new_password") === value
                              ) {
                                return Promise.resolve();
                              }
                              return Promise.reject(
                                new Error(t("passwordsMustMatch")),
                              );
                            },
                          }),
                        ]}
                      >
                        <Input.Password
                          placeholder={t("enterConfirmPassword")}
                          className={
                            isDarkMode
                              ? "bg-gray-700 text-white border-gray-600"
                              : ""
                          }
                        />
                      </Form.Item>

                      <Form.Item className="mt-6">
                        <Button
                          type="primary"
                          htmlType="submit"
                          loading={resetPasswordLoading}
                          icon={<LockOutlined />}
                          className="w-full"
                        >
                          {t("updatePassword")}
                        </Button>
                      </Form.Item>
                    </Form>
                  </Card>
                </>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};
