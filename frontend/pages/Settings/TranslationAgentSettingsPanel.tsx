import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircleOutlined,
  DownOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { userSettingApi } from "../../api";
import {
  AI_MODEL_SETTINGS_KEY,
  DEFAULT_AI_MODEL_SETTINGS,
} from "../../config/aiProviders";
import {
  DEFAULT_TRANSLATION_AGENT_SETTINGS,
  TRANSLATION_AGENT_SETTINGS_KEY,
  mergeTranslationAgentSettings,
} from "../../config/translationAgent";
import { AiProviderIcon } from "../../components/AiProviderIcon";
import { rendererIpc } from "../../ipc";
import type { AiModelSettings, TranslationAgentSettings } from "../../types";
import {
  UiButton,
  UiFieldRow,
  UiInput,
  UiSectionCard,
  UiSelect,
  UiSwitch,
} from "../../components/ui";

const mergeAiSettings = (value?: Partial<AiModelSettings>): AiModelSettings => {
  const customProviders = (value?.providers || []).filter(
    (provider) => provider.isCustom,
  );
  const overrides = new Map(
    (value?.providers || [])
      .filter((provider) => !provider.isCustom)
      .map((provider) => [provider.id, provider]),
  );
  return {
    ...DEFAULT_AI_MODEL_SETTINGS,
    ...value,
    providers: [
      ...DEFAULT_AI_MODEL_SETTINGS.providers.map((provider) => ({
        ...provider,
        ...(overrides.get(provider.id) || {}),
        capabilities: { ...provider.capabilities },
      })),
      ...customProviders,
    ],
  };
};

const getProviderTextModels = (
  provider?: AiModelSettings["providers"][number],
) => {
  if (!provider) return [];
  if (provider.fetchedModels?.length) {
    return provider.fetchedModels
      .filter((model) => model.enabled)
      .map((model) => model.id);
  }
  return provider.textModels;
};

const renderProviderSelectLabel = (
  provider: AiModelSettings["providers"][number],
) => (
  <span className="ai-provider-select-label">
    <AiProviderIcon provider={provider} />
    <span>{provider.name}</span>
  </span>
);

interface TranslationAgentSettingsPanelProps {
  onClose: () => void;
}

export const TranslationAgentSettingsPanel = ({
  onClose,
}: TranslationAgentSettingsPanelProps) => {
  const { t } = useTranslation();
  const [aiSettings, setAiSettings] = useState(DEFAULT_AI_MODEL_SETTINGS);
  const [settings, setSettings] = useState(DEFAULT_TRANSLATION_AGENT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [saveNoticeVisible, setSaveNoticeVisible] = useState(false);
  const [hookStarted, setHookStarted] = useState(false);
  const [translationAgentsExpanded, setTranslationAgentsExpanded] =
    useState(true);
  const saveNoticeTimerRef = useRef<number | null>(null);

  const textProviders = useMemo(
    () =>
      aiSettings.providers.filter(
        (provider) => provider.enabled && provider.capabilities.text,
      ),
    [aiSettings.providers],
  );
  const selectedProvider = useMemo(
    () =>
      textProviders.find(
        (provider) => provider.id === settings.defaultProviderId,
      ) || textProviders[0],
    [settings.defaultProviderId, textProviders],
  );
  const modelOptions = getProviderTextModels(selectedProvider);

  const persistSettings = useCallback(
    async (nextSettings: TranslationAgentSettings) => {
      setSaving(true);
      try {
        await userSettingApi.updateUserSetting(TRANSLATION_AGENT_SETTINGS_KEY, {
          setting_value: nextSettings,
          description: "Translation agent settings",
        });
        await rendererIpc.updateGlobalSelectionSettings({
          enabled: nextSettings.globalSelectionEnabled,
          shortcut: nextSettings.globalShortcut,
        });
        setSaveNoticeVisible(true);
        if (saveNoticeTimerRef.current) {
          window.clearTimeout(saveNoticeTimerRef.current);
        }
        saveNoticeTimerRef.current = window.setTimeout(() => {
          setSaveNoticeVisible(false);
          saveNoticeTimerRef.current = null;
        }, 2400);
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const updateSettings = (patch: Partial<TranslationAgentSettings>) => {
    setSettings((current) => {
      const next = mergeTranslationAgentSettings(
        { ...current, ...patch },
        aiSettings,
      );
      void persistSettings(next);
      return next;
    });
  };

  useEffect(() => {
    const load = async () => {
      let nextAiSettings = DEFAULT_AI_MODEL_SETTINGS;
      try {
        const aiRecord = await userSettingApi.getUserSetting(
          AI_MODEL_SETTINGS_KEY,
        );
        nextAiSettings = mergeAiSettings(
          aiRecord.setting_value as AiModelSettings,
        );
      } catch {
        nextAiSettings = DEFAULT_AI_MODEL_SETTINGS;
      }

      try {
        const record = await userSettingApi.getUserSetting(
          TRANSLATION_AGENT_SETTINGS_KEY,
        );
        setSettings(
          mergeTranslationAgentSettings(
            record.setting_value as TranslationAgentSettings,
            nextAiSettings,
          ),
        );
      } catch {
        setSettings(mergeTranslationAgentSettings(undefined, nextAiSettings));
      }
      setAiSettings(nextAiSettings);

      const state = await rendererIpc.getGlobalSelectionState();
      setHookStarted(Boolean(state.hookStarted));
    };

    void load();
  }, []);

  useEffect(
    () => () => {
      if (saveNoticeTimerRef.current) {
        window.clearTimeout(saveNoticeTimerRef.current);
      }
    },
    [],
  );

  return (
    <div className="settings-page">
      <header className="settings-page-header">
        <div className="settings-page-title-group">
          <div className="settings-page-title-icon">
            <AiProviderIcon iconKey="langchain" />
          </div>
          <div>
            <h2 className="settings-page-title">
              {t("settingsPage.agents.title")}
            </h2>
            <p className="settings-page-description">
              {t("settingsPage.agents.subtitle")}
            </p>
          </div>
        </div>
      </header>
      <main className="settings-page-body">
        <div className="settings-agent-groups">
          <section className="settings-agent-group">
            <button
              type="button"
              className="settings-agent-group__header"
              onClick={() =>
                setTranslationAgentsExpanded((expanded) => !expanded)
              }
              aria-expanded={translationAgentsExpanded}
            >
              <span className="settings-agent-group__chevron">
                {translationAgentsExpanded ? (
                  <DownOutlined />
                ) : (
                  <RightOutlined />
                )}
              </span>
              <span>{t("settingsPage.agents.groups.translation")}</span>
            </button>

            {translationAgentsExpanded ? (
              <UiSectionCard className="settings-agent-group__panel">
                <div className="settings-section-stack">
                  <UiFieldRow className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-base font-semibold text-foreground">
                        {t("settingsPage.agents.globalSelection")}
                      </div>
                      <div className="text-sm text-[var(--text-secondary)]">
                        {hookStarted
                          ? t("settingsPage.agents.hookReady")
                          : t("settingsPage.agents.shortcutFallback")}
                      </div>
                    </div>
                    <UiSwitch
                      checked={settings.globalSelectionEnabled}
                      onChange={(checked) =>
                        updateSettings({ globalSelectionEnabled: checked })
                      }
                    />
                  </UiFieldRow>

                  <UiFieldRow>
                    <div className="mb-3 text-base font-semibold text-foreground">
                      {t("settingsPage.agents.shortcut")}
                    </div>
                    <UiInput
                      value={settings.globalShortcut}
                      onChange={(event) =>
                        updateSettings({ globalShortcut: event.target.value })
                      }
                      placeholder={t("settingsPage.agents.shortcutPlaceholder")}
                    />
                  </UiFieldRow>

                  <UiFieldRow>
                    <div className="mb-3 text-base font-semibold text-foreground">
                      {t("settingsPage.agents.defaultRule")}
                    </div>
                    <UiSelect
                      ariaLabel={t("settingsPage.agents.defaultRule")}
                      value={settings.defaultTargetRule}
                      onChange={(value) =>
                        updateSettings({
                          defaultTargetRule:
                            value as TranslationAgentSettings["defaultTargetRule"],
                        })
                      }
                      options={[
                        {
                          label: t("settingsPage.agents.rules.autoZhEn"),
                          value: "auto-zh-en",
                        },
                        {
                          label: t("settingsPage.agents.rules.alwaysZh"),
                          value: "always-zh",
                        },
                        {
                          label: t("settingsPage.agents.rules.lastUsed"),
                          value: "last-used",
                        },
                      ]}
                    />
                  </UiFieldRow>

                  <UiFieldRow>
                    <div className="mb-3 text-base font-semibold text-foreground">
                      {t("settingsPage.agents.model")}
                    </div>
                    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                      <UiSelect
                        ariaLabel={t("settingsPage.agents.provider")}
                        value={settings.defaultProviderId}
                        onChange={(providerId) => {
                          const provider = textProviders.find(
                            (item) => item.id === providerId,
                          );
                          updateSettings({
                            defaultProviderId: providerId,
                            defaultModel:
                              getProviderTextModels(provider)[0] ||
                              settings.defaultModel,
                          });
                        }}
                        options={textProviders.map((provider) => ({
                          label: renderProviderSelectLabel(provider),
                          value: provider.id,
                        }))}
                      />
                      <UiSelect
                        ariaLabel={t("settingsPage.agents.model")}
                        value={settings.defaultModel}
                        onChange={(model) =>
                          updateSettings({ defaultModel: model })
                        }
                        options={modelOptions.map((model) => ({
                          label: model,
                          value: model,
                        }))}
                      />
                    </div>
                  </UiFieldRow>

                  <UiFieldRow className="flex items-center justify-between gap-4">
                    <div className="text-base font-semibold text-foreground">
                      {t("settingsPage.agents.cache")}
                    </div>
                    <UiSwitch
                      checked={settings.cacheEnabled}
                      onChange={(checked) =>
                        updateSettings({ cacheEnabled: checked })
                      }
                    />
                  </UiFieldRow>

                  <UiFieldRow>
                    <div className="mb-3 text-base font-semibold text-foreground">
                      {t("settingsPage.agents.cacheMaxEntries")}
                    </div>
                    <UiInput
                      type="number"
                      value={String(settings.cacheMaxEntries)}
                      onChange={(event) =>
                        updateSettings({
                          cacheMaxEntries: Number(event.target.value || 5000),
                        })
                      }
                    />
                  </UiFieldRow>
                </div>
              </UiSectionCard>
            ) : null}
          </section>
        </div>
      </main>
      <footer className="settings-page-footer">
        <span
          className={`settings-page-footer__status ${
            saving || saveNoticeVisible ? "is-visible" : ""
          }`}
          aria-live="polite"
        >
          {saving ? null : <CheckCircleOutlined />}
          {saving
            ? t("settingsPage.agents.saving")
            : t("settingsPage.footer.savedStatus")}
        </span>
        <div className="settings-page-footer__actions">
          <UiButton variant="light" onPress={onClose}>
            {t("common.actions.close")}
          </UiButton>
        </div>
      </footer>
    </div>
  );
};
