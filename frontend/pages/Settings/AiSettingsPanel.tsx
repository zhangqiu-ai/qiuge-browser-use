import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Input, Select, Switch, Tag, Typography, message } from "antd";
import {
  ApiOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  FontSizeOutlined,
  KeyOutlined,
  PictureOutlined,
  PlusOutlined,
  RobotOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { userSettingApi } from "../../api/slice/user-setting";
import { rendererIpc } from "../../ipc";
import {
  AI_MODEL_SETTINGS_KEY,
  DEFAULT_AI_MODEL_SETTINGS,
} from "../../config/aiProviders";
import type {
  AiModelSettings,
  AiProviderConfig,
  AiProviderType,
} from "../../types";

const { Text, Title } = Typography;

interface AiSettingsPanelProps {
  onClose?: () => void;
}

const DEFAULT_MODEL_PROVIDER_IDS = new Set([
  "openai",
  "deepseek",
  "glm",
  "qwen",
  "minimax",
  "kimi",
]);

const isDefaultModelProvider = (provider: AiProviderConfig) =>
  DEFAULT_MODEL_PROVIDER_IDS.has(provider.id);

const mergeSettings = (value?: Partial<AiModelSettings>): AiModelSettings => {
  const customProviders = (value?.providers || []).filter(
    (provider) => provider.isCustom,
  );
  const customizedBuiltIns = new Map(
    (value?.providers || [])
      .filter((provider) => !provider.isCustom)
      .map((provider) => [provider.id, provider]),
  );
  const providers = [
    ...DEFAULT_AI_MODEL_SETTINGS.providers.map((provider) => ({
      ...provider,
      ...(customizedBuiltIns.get(provider.id) || {}),
      capabilities: {
        ...provider.capabilities,
        ...(customizedBuiltIns.get(provider.id)?.capabilities || {}),
      },
    })),
    ...customProviders,
  ];

  const defaultTextProviderId =
    value?.defaultTextProviderId &&
    providers.some(
      (provider) =>
        provider.id === value.defaultTextProviderId &&
        isDefaultModelProvider(provider) &&
        provider.capabilities.text,
    )
      ? value.defaultTextProviderId
      : DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId;
  const defaultTextProvider =
    providers.find((provider) => provider.id === defaultTextProviderId) ||
    providers[0];
  const defaultTextModel =
    value?.defaultTextModel &&
    defaultTextProvider?.textModels.includes(value.defaultTextModel)
      ? value.defaultTextModel
      : defaultTextProvider?.textModels[0] ||
        DEFAULT_AI_MODEL_SETTINGS.defaultTextModel;
  const defaultImageProviderId =
    value?.defaultImageProviderId &&
    providers.some(
      (provider) =>
        provider.id === value.defaultImageProviderId &&
        isDefaultModelProvider(provider) &&
        provider.capabilities.image,
    )
      ? value.defaultImageProviderId
      : DEFAULT_AI_MODEL_SETTINGS.defaultImageProviderId;
  const defaultImageProvider =
    providers.find((provider) => provider.id === defaultImageProviderId) ||
    providers.find((provider) => provider.capabilities.image);
  const defaultImageModel =
    value?.defaultImageModel &&
    defaultImageProvider?.imageModels.includes(value.defaultImageModel)
      ? value.defaultImageModel
      : defaultImageProvider?.imageModels[0] ||
        DEFAULT_AI_MODEL_SETTINGS.defaultImageModel;

  return {
    ...DEFAULT_AI_MODEL_SETTINGS,
    ...value,
    defaultTextProviderId,
    defaultTextModel,
    defaultImageProviderId,
    defaultImageModel,
    providers,
  };
};

const providerTypeOptions: Array<{ value: AiProviderType; label: string }> = [
  { value: "openai-compatible", label: "OpenAI Compatible" },
  { value: "openai", label: "OpenAI Responses" },
  { value: "anthropic", label: "Anthropic" },
  { value: "gemini", label: "Gemini" },
];

const splitModels = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const AiSettingsPanel = ({ onClose }: AiSettingsPanelProps) => {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<AiModelSettings>(
    DEFAULT_AI_MODEL_SETTINGS,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [secretStatus, setSecretStatus] = useState<
    Record<
      string,
      { configured: boolean; encrypted: boolean; updatedAt?: string }
    >
  >({});
  const [secretDrafts, setSecretDrafts] = useState<Record<string, string>>({});
  const [testingProviderId, setTestingProviderId] = useState<string | null>(
    null,
  );
  const [selectedProviderId, setSelectedProviderId] = useState(
    DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId,
  );
  const [providerSearch, setProviderSearch] = useState("");
  const [saveNoticeVisible, setSaveNoticeVisible] = useState(false);
  const saveNoticeTimerRef = useRef<number | null>(null);

  const enabledTextProviders = useMemo(
    () =>
      settings.providers.filter(
        (provider) =>
          provider.enabled &&
          provider.capabilities.text &&
          isDefaultModelProvider(provider),
      ),
    [settings.providers],
  );
  const enabledImageProviders = useMemo(
    () =>
      settings.providers.filter(
        (provider) =>
          provider.enabled &&
          provider.capabilities.image &&
          isDefaultModelProvider(provider),
      ),
    [settings.providers],
  );
  const filteredProviders = useMemo(() => {
    const keyword = providerSearch.trim().toLowerCase();
    if (!keyword) return settings.providers;
    return settings.providers.filter((provider) =>
      [provider.name, provider.type, provider.baseUrl]
        .join(" ")
        .toLowerCase()
        .includes(keyword),
    );
  }, [providerSearch, settings.providers]);
  const selectedProvider = useMemo(
    () =>
      settings.providers.find(
        (provider) => provider.id === selectedProviderId,
      ) || settings.providers[0],
    [selectedProviderId, settings.providers],
  );
  const selectedTextProvider = useMemo(
    () =>
      settings.providers.find(
        (provider) => provider.id === settings.defaultTextProviderId,
      ),
    [settings.defaultTextProviderId, settings.providers],
  );
  const selectedImageProvider = useMemo(
    () =>
      settings.providers.find(
        (provider) => provider.id === settings.defaultImageProviderId,
      ),
    [settings.defaultImageProviderId, settings.providers],
  );
  const selectedProviderTypeLabel = useMemo(
    () =>
      selectedProvider
        ? providerTypeOptions.find(
            (option) => option.value === selectedProvider.type,
          )?.label || selectedProvider.type
        : "",
    [selectedProvider],
  );
  useEffect(() => {
    const load = async () => {
      try {
        const record = await userSettingApi.getUserSetting(
          AI_MODEL_SETTINGS_KEY,
        );
        setSettings(mergeSettings(record.setting_value as AiModelSettings));
      } catch {
        setSettings(DEFAULT_AI_MODEL_SETTINGS);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  useEffect(() => {
    const loadStatuses = async () => {
      const pairs = await Promise.all(
        settings.providers.map(async (provider) => [
          provider.id,
          await rendererIpc.getProviderSecretStatus(provider.id),
        ]),
      );
      setSecretStatus(Object.fromEntries(pairs));
    };
    void loadStatuses();
  }, [settings.providers]);

  useEffect(() => {
    if (
      settings.providers.length > 0 &&
      !settings.providers.some((provider) => provider.id === selectedProviderId)
    ) {
      setSelectedProviderId(settings.providers[0].id);
    }
  }, [selectedProviderId, settings.providers]);

  useEffect(
    () => () => {
      if (saveNoticeTimerRef.current) {
        window.clearTimeout(saveNoticeTimerRef.current);
      }
    },
    [],
  );

  const showSavedIndicator = () => {
    setSaveNoticeVisible(true);
    if (saveNoticeTimerRef.current) {
      window.clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = window.setTimeout(() => {
      setSaveNoticeVisible(false);
      saveNoticeTimerRef.current = null;
    }, 2800);
  };

  const updateProvider = (
    providerId: string,
    updater: (provider: AiProviderConfig) => AiProviderConfig,
  ) => {
    setSettings((current) => ({
      ...current,
      providers: current.providers.map((provider) =>
        provider.id === providerId ? updater(provider) : provider,
      ),
    }));
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      await userSettingApi.updateUserSetting(AI_MODEL_SETTINGS_KEY, {
        setting_value: settings,
        description: "AI model provider settings",
      });
      showSavedIndicator();
    } catch {
      message.error(t("aiAssistant.settings.messages.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const saveSecret = async (providerId: string) => {
    const draft = secretDrafts[providerId]?.trim();
    if (!draft) {
      message.warning(t("aiAssistant.settings.messages.apiKeyRequired"));
      return;
    }
    const result = await rendererIpc.saveProviderSecret(providerId, draft);
    if (!result?.success) {
      message.error(
        result?.message || t("aiAssistant.settings.messages.secretSaveFailed"),
      );
      return;
    }
    setSecretDrafts((current) => ({ ...current, [providerId]: "" }));
    setSecretStatus((current) => ({
      ...current,
      [providerId]: {
        configured: true,
        encrypted: true,
        updatedAt: result.updatedAt,
      },
    }));
    message.success(t("aiAssistant.settings.messages.secretSaved"));
  };

  const deleteSecret = async (providerId: string) => {
    await rendererIpc.deleteProviderSecret(providerId);
    setSecretStatus((current) => ({
      ...current,
      [providerId]: {
        configured: false,
        encrypted: current[providerId]?.encrypted ?? true,
      },
    }));
    message.success(t("aiAssistant.settings.messages.secretDeleted"));
  };

  const testProvider = async (provider: AiProviderConfig) => {
    const model = provider.textModels[0] || settings.defaultTextModel;
    if (!model) return;
    try {
      setTestingProviderId(provider.id);
      const result = await rendererIpc.testProvider(provider, model);
      if (result?.success) {
        message.success(t("aiAssistant.settings.messages.testSuccess"));
      } else {
        message.error(t("aiAssistant.settings.messages.testFailed"));
      }
    } catch (error: any) {
      message.error(
        error?.message || t("aiAssistant.settings.messages.testFailed"),
      );
    } finally {
      setTestingProviderId(null);
    }
  };

  const addCustomProvider = (providerName?: string) => {
    const id = `custom-${Date.now()}`;
    setSettings((current) => ({
      ...current,
      providers: [
        ...current.providers,
        {
          id,
          name: providerName || t("aiAssistant.settings.customProviderName"),
          type: "openai-compatible",
          baseUrl: "https://api.example.com/v1",
          enabled: true,
          textModels: ["model-name"],
          imageModels: [],
          capabilities: { text: true, image: false },
          isCustom: true,
        },
      ],
    }));
    setSelectedProviderId(id);
  };

  const removeProvider = (providerId: string) => {
    setSettings((current) => ({
      ...current,
      providers: current.providers.filter(
        (provider) => provider.id !== providerId,
      ),
    }));
  };

  if (loading) {
    return (
      <div className="settings-page">
        <Text type="secondary">{t("common.status.loading")}</Text>
      </div>
    );
  }

  return (
    <div className="settings-ai-page">
      <header className="settings-page-header settings-ai-page__header">
        <div className="settings-page-title-group">
          <div className="settings-page-title-icon">
            <RobotOutlined />
          </div>
          <div>
            <Title level={2} className="settings-page-title">
              {t("aiAssistant.settings.title")}
            </Title>
            <Text className="settings-page-description">
              {t("aiAssistant.settings.description")}
            </Text>
          </div>
        </div>
      </header>

      <main className="settings-page-body">
        <section className="settings-ai-default-grid">
          <div className="settings-ai-default-card">
            <div className="settings-ai-default-card__header">
              <div>
                <Title level={4} className="settings-card-title">
                  {t("aiAssistant.settings.defaultTextModel")}
                </Title>
                <Text className="settings-card-description">
                  {t("aiAssistant.settings.defaultTextModelDescription")}
                </Text>
              </div>
              <div className="settings-ai-card-icon">
                <FontSizeOutlined />
              </div>
            </div>
            <div className="settings-ai-default-card__controls">
              <Select
                value={settings.defaultTextProviderId}
                options={enabledTextProviders.map((provider) => ({
                  label: provider.name,
                  value: provider.id,
                }))}
                onChange={(providerId) => {
                  const provider = settings.providers.find(
                    (item) => item.id === providerId,
                  );
                  setSettings((current) => ({
                    ...current,
                    defaultTextProviderId: providerId,
                    defaultTextModel:
                      provider?.textModels[0] || current.defaultTextModel,
                  }));
                }}
              />
              <Select
                value={settings.defaultTextModel}
                options={
                  selectedTextProvider?.textModels.map((model) => ({
                    label: model,
                    value: model,
                  })) || []
                }
                onChange={(model) =>
                  setSettings((current) => ({
                    ...current,
                    defaultTextModel: model,
                  }))
                }
              />
            </div>
          </div>

          <div className="settings-ai-default-card">
            <div className="settings-ai-default-card__header">
              <div>
                <Title level={4} className="settings-card-title">
                  {t("aiAssistant.settings.defaultImageModel")}
                </Title>
                <Text className="settings-card-description">
                  {t("aiAssistant.settings.defaultImageModelDescription")}
                </Text>
              </div>
              <div className="settings-ai-card-icon">
                <PictureOutlined />
              </div>
            </div>
            <div className="settings-ai-default-card__controls">
              <Select
                value={settings.defaultImageProviderId}
                options={enabledImageProviders.map((provider) => ({
                  label: provider.name,
                  value: provider.id,
                }))}
                onChange={(providerId) => {
                  const provider = settings.providers.find(
                    (item) => item.id === providerId,
                  );
                  setSettings((current) => ({
                    ...current,
                    defaultImageProviderId: providerId,
                    defaultImageModel:
                      provider?.imageModels[0] || current.defaultImageModel,
                  }));
                }}
              />
              <Select
                value={settings.defaultImageModel}
                options={
                  selectedImageProvider?.imageModels.map((model) => ({
                    label: model,
                    value: model,
                  })) || []
                }
                onChange={(model) =>
                  setSettings((current) => ({
                    ...current,
                    defaultImageModel: model,
                  }))
                }
              />
            </div>
          </div>
        </section>

        <section className="settings-ai-provider-card">
          <div className="settings-ai-provider-toolbar">
            <div className="settings-ai-provider-toolbar__meta">
              <Title level={3} className="settings-section-title">
                {t("aiAssistant.settings.providerManagement")}
              </Title>
              <Text className="settings-card-description">
                {t("aiAssistant.settings.providerManagementDescription")}
              </Text>
            </div>
            <div className="settings-ai-provider-toolbar__actions">
              <Input
                value={providerSearch}
                onChange={(event) => setProviderSearch(event.target.value)}
                placeholder={t(
                  "aiAssistant.settings.searchProviderPlaceholder",
                )}
                className="settings-ai-provider-search"
                allowClear
              />
              <Button
                icon={<PlusOutlined />}
                onClick={() => addCustomProvider()}
                className="settings-secondary-action"
              >
                {t("aiAssistant.settings.addProvider")}
              </Button>
            </div>
          </div>

          <div className="settings-ai-provider-grid">
            <div className="settings-ai-provider-list">
              {filteredProviders.map((provider) => {
                const active = selectedProvider?.id === provider.id;

                return (
                  <button
                    key={provider.id}
                    type="button"
                    className={`settings-ai-provider-item ${
                      active ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedProviderId(provider.id)}
                  >
                    <span className="settings-ai-provider-logo">
                      <ApiOutlined />
                    </span>
                    <span className="settings-ai-provider-summary-text">
                      <span className="settings-ai-provider-name">
                        {provider.name}
                      </span>
                      <span className="settings-ai-provider-type">
                        {providerTypeOptions.find(
                          (option) => option.value === provider.type,
                        )?.label || provider.type}
                      </span>
                    </span>
                    <span
                      className={`settings-ai-provider-dot ${
                        provider.enabled ? "is-enabled" : ""
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {selectedProvider && (
              <aside className="settings-ai-provider-detail">
                <div className="settings-ai-provider-detail-head">
                  <div className="settings-ai-provider-detail-title">
                    <span className="settings-ai-provider-detail-logo">
                      <ApiOutlined />
                    </span>
                    <div className="settings-ai-provider-detail-title-block">
                      <div className="settings-ai-provider-detail-name">
                        {selectedProvider.name}
                        <Tag className="settings-status-tag">
                          {selectedProvider.enabled
                            ? t("aiAssistant.settings.enabled")
                            : t("aiAssistant.settings.disabled")}
                        </Tag>
                      </div>
                    </div>
                  </div>
                  <div className="settings-ai-provider-detail-actions">
                    <Button
                      className="settings-ai-provider-action-pill"
                      icon={<RobotOutlined />}
                      loading={testingProviderId === selectedProvider.id}
                      disabled={
                        !secretStatus[selectedProvider.id]?.configured ||
                        !selectedProvider.enabled
                      }
                      onClick={() => testProvider(selectedProvider)}
                    >
                      {t("aiAssistant.settings.test")}
                    </Button>
                    <Switch
                      className="settings-ai-provider-toggle"
                      checked={selectedProvider.enabled}
                      onChange={(checked) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          enabled: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                <button type="button" className="settings-ai-provider-endpoint">
                  <span>
                    <ApiOutlined />
                    {t("aiAssistant.settings.apiEndpoint")}
                  </span>
                  <Tag className="settings-status-tag">
                    {t("aiAssistant.settings.advanced")}
                  </Tag>
                </button>

                <div className="settings-ai-provider-form-grid">
                  <label>
                    <Text strong>{t("aiAssistant.settings.providerName")}</Text>
                    <Input
                      value={selectedProvider.name}
                      onChange={(event) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          name: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <Text strong>{t("aiAssistant.settings.providerType")}</Text>
                    <Select
                      value={selectedProvider.type}
                      options={providerTypeOptions}
                      onChange={(type) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          type,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <Text strong>
                      {t("aiAssistant.settings.defaultModelGroup")}
                    </Text>
                    <Select
                      value={selectedProviderTypeLabel}
                      options={[
                        {
                          label: selectedProviderTypeLabel,
                          value: selectedProviderTypeLabel,
                        },
                      ]}
                      disabled
                    />
                  </label>
                  <label className="settings-ai-provider-form-grid__wide">
                    <Text strong>
                      {t("aiAssistant.settings.baseUrlOptional")}
                    </Text>
                    <Input
                      value={selectedProvider.baseUrl}
                      onChange={(event) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          baseUrl: event.target.value,
                        }))
                      }
                    />
                    <Text className="settings-ai-provider-helper">
                      {t("aiAssistant.settings.baseUrlHelp", {
                        provider: selectedProvider.name,
                      })}
                    </Text>
                  </label>
                  <label>
                    <Text strong>{t("aiAssistant.settings.textModels")}</Text>
                    <Input
                      value={selectedProvider.textModels.join(", ")}
                      onChange={(event) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          textModels: splitModels(event.target.value),
                        }))
                      }
                    />
                  </label>
                  <label>
                    <Text strong>{t("aiAssistant.settings.imageModels")}</Text>
                    <Input
                      value={selectedProvider.imageModels.join(", ")}
                      onChange={(event) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          imageModels: splitModels(event.target.value),
                          capabilities: {
                            ...item.capabilities,
                            image: splitModels(event.target.value).length > 0,
                          },
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="settings-ai-provider-secret-row">
                  <Text strong>{t("aiAssistant.settings.apiKey")}</Text>
                  <Input.Password
                    className="settings-ai-provider-secret-input"
                    prefix={<KeyOutlined />}
                    value={secretDrafts[selectedProvider.id] || ""}
                    placeholder={
                      secretStatus[selectedProvider.id]?.configured
                        ? t("aiAssistant.settings.apiKeyConfiguredPlaceholder")
                        : t("aiAssistant.settings.apiKeyPlaceholder")
                    }
                    onChange={(event) =>
                      setSecretDrafts((current) => ({
                        ...current,
                        [selectedProvider.id]: event.target.value,
                      }))
                    }
                  />
                  <Button
                    className="settings-ai-provider-secret-button"
                    onClick={() => saveSecret(selectedProvider.id)}
                  >
                    {secretStatus[selectedProvider.id]?.configured
                      ? t("aiAssistant.settings.updateApiKey")
                      : t("aiAssistant.settings.saveApiKey")}
                  </Button>
                  <Button
                    className="settings-ai-provider-secret-button"
                    danger
                    disabled={!secretStatus[selectedProvider.id]?.configured}
                    onClick={() => deleteSecret(selectedProvider.id)}
                  >
                    {t("aiAssistant.settings.deleteApiKey")}
                  </Button>
                  {secretStatus[selectedProvider.id]?.configured && (
                    <Tag icon={<CheckCircleOutlined />} color="success">
                      {t("aiAssistant.settings.configured")}
                    </Tag>
                  )}
                  <Text className="settings-ai-provider-helper">
                    {t("aiAssistant.settings.apiKeyHelp", {
                      provider: selectedProvider.name,
                    })}
                  </Text>
                </div>

                {selectedProvider.isCustom && (
                  <div className="settings-ai-provider-danger-row">
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => removeProvider(selectedProvider.id)}
                    >
                      {t("common.actions.delete")}
                    </Button>
                  </div>
                )}
              </aside>
            )}
          </div>
        </section>
      </main>
      <footer className="settings-page-footer">
        <Text
          className={`settings-page-footer__status ${
            saveNoticeVisible ? "is-visible" : ""
          }`}
          aria-live="polite"
        >
          <CheckCircleOutlined />
          {t("aiAssistant.settings.savedStatus")}
        </Text>
        <div className="settings-page-footer__actions">
          <Button onClick={onClose}>{t("common.actions.close")}</Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={saveSettings}
          >
            {t("common.actions.save")}
          </Button>
        </div>
      </footer>
    </div>
  );
};
