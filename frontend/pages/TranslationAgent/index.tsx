import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  CopyOutlined,
  DeleteOutlined,
  ExpandOutlined,
  LoadingOutlined,
  PushpinOutlined,
  SearchOutlined,
  SoundOutlined,
  SwapOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import {
  beginManagedQuotaRequest,
  completeManagedQuotaRequest,
  getManagedQuotaAccountId,
  prewarmManagedCredentialLease,
  releaseManagedQuotaRequest,
  setManagedQuotaSnapshots,
  startAiExecution,
} from "../../ai/client";
import { aiApi, cloudAuthApi, translationApi, userSettingApi } from "../../api";
import { HighlightText } from "../../components/HighlightText";
import { UiSelect, type UiSelectOption } from "../../components/ui";
import {
  AI_MODEL_SETTINGS_KEY,
  DEFAULT_AI_MODEL_SETTINGS,
} from "../../config/aiProviders";
import {
  DEFAULT_TRANSLATION_AGENT_SETTINGS,
  TRANSLATION_AGENT_SETTINGS_KEY,
  TRANSLATION_LANGUAGES,
  TRANSLATION_PROMPT_VERSION,
  detectSourceLanguage,
  mergeTranslationAgentSettings,
  resolveDefaultTargetLanguage,
} from "../../config/translationAgent";
import { TRANSLATION_SYSTEM_PROMPT } from "../../../shared/ai/prompts";
import { rendererIpc } from "../../ipc";
import { useAuthStore } from "../../stores";
import { isActiveSubscription } from "../../utils/subscription";
import type {
  AiChatMessage,
  AiModelSettings,
  AiProviderConfig,
  TranslationAgentSettings,
  TranslationLanguage,
  TranslationRecord,
} from "../../types";

const createStreamId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `translation-${Date.now()}-${Math.random().toString(16).slice(2)}`;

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

const getProviderTextModels = (provider?: AiProviderConfig) => {
  if (!provider) return [];
  if (provider.fetchedModels?.length) {
    return provider.fetchedModels
      .filter((model) => model.enabled)
      .map((model) => model.id);
  }
  return provider.textModels;
};

const SOURCE_LANGUAGES: Array<{
  value: TranslationLanguage;
  labelKey: string;
}> = [
  { value: "auto", labelKey: "translationAgent.languages.auto" },
  ...TRANSLATION_LANGUAGES,
];

const isTranslationLanguage = (
  value?: string | null,
): value is TranslationLanguage =>
  value === "auto" ||
  value === "zh-CN" ||
  value === "en-US" ||
  value === "ja-JP" ||
  value === "ko-KR";

const formatCount = (value: string) => `${value.length} / 5000`;

const TRANSLATION_LANGUAGE_LABELS: Record<string, string> = {
  auto: "Auto",
  "zh-CN": "Chinese",
  "en-US": "English",
  "ja-JP": "Japanese",
  "ko-KR": "Korean",
};

const buildTranslationExecutionMessages = ({
  sourceText,
  sourceLanguage,
  targetLanguage,
}: {
  sourceText: string;
  sourceLanguage: TranslationLanguage | string | null;
  targetLanguage: TranslationLanguage;
}): AiChatMessage[] => [
  {
    role: "system",
    content: TRANSLATION_SYSTEM_PROMPT,
  },
  {
    role: "user",
    content: [
      `Source language: ${
        TRANSLATION_LANGUAGE_LABELS[sourceLanguage || "auto"] || "Auto"
      }`,
      `Target language: ${
        TRANSLATION_LANGUAGE_LABELS[targetLanguage] || targetLanguage
      }`,
      "Text:",
      sourceText,
    ].join("\n"),
  },
];

interface TranslationAgentProps {
  mini?: boolean;
}

export const TranslationAgent = ({ mini = false }: TranslationAgentProps) => {
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const cloudToken = useAuthStore((state) => state.cloudToken);
  const logout = useAuthStore((state) => state.logout);
  const isOfflineUser = userInfo?.identity_source === "offline";
  const hasManagedGeneralAi = isActiveSubscription(userInfo?.subscription);
  const managedQuotaAccountId = getManagedQuotaAccountId(userInfo);
  const [aiSettings, setAiSettings] = useState(DEFAULT_AI_MODEL_SETTINGS);
  const [settings, setSettings] = useState(DEFAULT_TRANSLATION_AGENT_SETTINGS);
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [sourceLanguage, setSourceLanguage] =
    useState<TranslationLanguage>("auto");
  const [targetLanguage, setTargetLanguage] =
    useState<Exclude<TranslationLanguage, "auto">>("zh-CN");
  const [history, setHistory] = useState<TranslationRecord[]>([]);
  const [historyQuery, setHistoryQuery] = useState("");
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(8);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    null,
  );
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState("");
  const [fromCache, setFromCache] = useState(false);
  const activeStreamIdRef = useRef<string | null>(null);
  const usageRecordIdRef = useRef<string | null>(null);
  const finalTextRef = useRef("");
  const sourceTextRef = useRef("");
  const sourceLanguageRef = useRef<TranslationLanguage>("auto");
  const targetLanguageRef =
    useRef<Exclude<TranslationLanguage, "auto">>("zh-CN");
  const settingsRef = useRef<TranslationAgentSettings>(settings);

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
  const selectedModel = useMemo(() => {
    const models = getProviderTextModels(selectedProvider);
    return models.includes(settings.defaultModel)
      ? settings.defaultModel
      : models[0] || settings.defaultModel;
  }, [selectedProvider, settings.defaultModel]);
  const detectedLanguage = useMemo(
    () => detectSourceLanguage(sourceText),
    [sourceText],
  );
  const effectiveSourceLanguage =
    sourceLanguage === "auto" ? detectedLanguage : sourceLanguage;
  const visibleHistory = history.slice(0, visibleHistoryCount);
  const sourceLanguageOptions = useMemo<UiSelectOption[]>(
    () =>
      SOURCE_LANGUAGES.map((language) => ({
        value: language.value,
        label: t(language.labelKey),
      })),
    [t],
  );
  const targetLanguageOptions = useMemo<UiSelectOption[]>(
    () =>
      TRANSLATION_LANGUAGES.map((language) => ({
        value: language.value,
        label: t(language.labelKey),
      })),
    [t],
  );

  useEffect(() => {
    sourceTextRef.current = sourceText;
  }, [sourceText]);

  useEffect(() => {
    sourceLanguageRef.current = sourceLanguage;
  }, [sourceLanguage]);

  useEffect(() => {
    targetLanguageRef.current = targetLanguage;
  }, [targetLanguage]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const loadHistory = useCallback(async () => {
    if (mini) return;
    const result = await translationApi.listHistory({
      query: historyQuery || undefined,
      limit: 120,
    });
    setHistory(result.data);
  }, [historyQuery, mini]);

  const loadSettings = useCallback(async () => {
    let nextAiSettings = DEFAULT_AI_MODEL_SETTINGS;
    try {
      const record = await userSettingApi.getUserSetting(AI_MODEL_SETTINGS_KEY);
      nextAiSettings = mergeAiSettings(record.setting_value as AiModelSettings);
    } catch {
      nextAiSettings = DEFAULT_AI_MODEL_SETTINGS;
    }

    try {
      const record = await userSettingApi.getUserSetting(
        TRANSLATION_AGENT_SETTINGS_KEY,
      );
      const merged = mergeTranslationAgentSettings(
        record.setting_value as TranslationAgentSettings,
        nextAiSettings,
      );
      setAiSettings(nextAiSettings);
      setSettings(merged);
      setTargetLanguage(merged.lastTargetLanguage || "zh-CN");
      void rendererIpc.updateGlobalSelectionSettings({
        enabled: merged.globalSelectionEnabled,
        shortcut: merged.globalShortcut,
      });
    } catch {
      const merged = mergeTranslationAgentSettings(undefined, nextAiSettings);
      setAiSettings(nextAiSettings);
      setSettings(merged);
      setTargetLanguage(merged.lastTargetLanguage || "zh-CN");
      void rendererIpc.updateGlobalSelectionSettings({
        enabled: merged.globalSelectionEnabled,
        shortcut: merged.globalShortcut,
      });
    }
  }, []);

  const persistLastTarget = useCallback(
    async (language: Exclude<TranslationLanguage, "auto">) => {
      const next = { ...settingsRef.current, lastTargetLanguage: language };
      settingsRef.current = next;
      setSettings(next);
      try {
        await userSettingApi.updateUserSetting(TRANSLATION_AGENT_SETTINGS_KEY, {
          setting_value: next,
          description: "Translation agent settings",
        });
      } catch {
        // non-blocking preference persistence
      }
    },
    [],
  );

  const finishTranslation = useCallback(
    async (cacheHit: boolean) => {
      const finalText = finalTextRef.current.trim();
      const source = sourceTextRef.current.trim();
      const target = targetLanguageRef.current;
      const sourceLang =
        sourceLanguageRef.current === "auto"
          ? detectSourceLanguage(source)
          : sourceLanguageRef.current;
      if (!source || !finalText || !selectedProvider || !selectedModel) return;

      if (!cacheHit && settingsRef.current.cacheEnabled) {
        await translationApi.upsertCache({
          source_text: source,
          translated_text: finalText,
          source_language: sourceLang,
          target_language: target,
          provider_id: selectedProvider.id,
          model: selectedModel,
          prompt_version: TRANSLATION_PROMPT_VERSION,
          max_entries: settingsRef.current.cacheMaxEntries,
        });
      }
      await persistLastTarget(target);
    },
    [persistLastTarget, selectedModel, selectedProvider],
  );

  const runTranslation = useCallback(
    async (text?: string, target?: Exclude<TranslationLanguage, "auto">) => {
      const source = (text ?? sourceText).trim();
      if (isOfflineUser) {
        setError(t("translationAgent.offline.error"));
        return;
      }
      const targetLang = target || targetLanguage;
      const sourceLang =
        sourceLanguageRef.current === "auto"
          ? detectSourceLanguage(source)
          : sourceLanguageRef.current;
      if (!source) return;
      if (!selectedProvider || !selectedModel) {
        setError(t("translationAgent.errors.modelRequired"));
        return;
      }

      setError("");
      setFromCache(false);
      setIsTranslating(true);
      setTranslatedText("");
      finalTextRef.current = "";
      sourceTextRef.current = source;
      targetLanguageRef.current = targetLang;
      setSourceText(source);
      setTargetLanguage(targetLang);

      try {
        if (settings.cacheEnabled) {
          const cached = await translationApi.lookupCache({
            source_text: source,
            source_language: sourceLang,
            target_language: targetLang,
            provider_id: selectedProvider.id,
            model: selectedModel,
            prompt_version: TRANSLATION_PROMPT_VERSION,
          });
          if (cached.hit && cached.data) {
            finalTextRef.current = cached.data.translated_text;
            setTranslatedText(cached.data.translated_text);
            setFromCache(true);
            setIsTranslating(false);
            await finishTranslation(true);
            return;
          }
        }

        const streamId = createStreamId();
        activeStreamIdRef.current = streamId;
        if (hasManagedGeneralAi) {
          const quotaGate = beginManagedQuotaRequest({
            accountId: managedQuotaAccountId,
            quotaKey: "ai_translation",
            streamId,
          });
          if (!quotaGate.allowed) {
            activeStreamIdRef.current = null;
            setIsTranslating(false);
            setError(
              t("aiAssistant.quota.exceeded", {
                label: quotaGate.quota?.label || "AI translation",
                limit: quotaGate.quota?.limit ?? 0,
              }),
            );
            return;
          }
        }
        await startAiExecution({
          channel: "translation",
          request: {
            streamId,
            mode: "auto",
            agentId: "translation-agent",
            capability: "translation",
            provider: selectedProvider,
            preferredModel: selectedModel,
            prompt: source,
            messages: buildTranslationExecutionMessages({
              sourceText: source,
              sourceLanguage: sourceLang,
              targetLanguage: targetLang,
            }),
            metadata: {
              source: "legacy-translation-agent",
              sourceLanguage: sourceLang,
              targetLanguage: targetLang,
              promptVersion: TRANSLATION_PROMPT_VERSION,
            },
          },
          onUsageRecord: (usageRecordId) => {
            usageRecordIdRef.current = usageRecordId;
          },
        });
      } catch (requestError: any) {
        if (activeStreamIdRef.current) {
          releaseManagedQuotaRequest(activeStreamIdRef.current);
          activeStreamIdRef.current = null;
        }
        setIsTranslating(false);
        usageRecordIdRef.current = null;
        setError(requestError?.message || t("translationAgent.errors.failed"));
      }
    },
    [
      finishTranslation,
      hasManagedGeneralAi,
      isOfflineUser,
      managedQuotaAccountId,
      selectedModel,
      selectedProvider,
      settings.cacheEnabled,
      sourceText,
      t,
      targetLanguage,
    ],
  );

  useEffect(() => {
    void loadSettings();
    void loadHistory();
  }, [loadHistory, loadSettings]);

  useEffect(() => {
    if (!hasManagedGeneralAi || !cloudToken) return;
    void prewarmManagedCredentialLease("translation");
    void cloudAuthApi
      .quota(cloudToken)
      .then((response) => {
        setManagedQuotaSnapshots(managedQuotaAccountId, response.quotas);
      })
      .catch((error) => {
        console.warn("[AI] Failed to refresh translation quota", error);
      });
  }, [cloudToken, hasManagedGeneralAi, managedQuotaAccountId]);

  useEffect(() => {
    if (!mini) return;
    const loadSelection = async () => {
      const payload = await rendererIpc.getSelectionRequest();
      if (!payload?.text) return;
      const target = resolveDefaultTargetLanguage(
        payload.text,
        settingsRef.current,
      );
      setSourceLanguage("auto");
      sourceLanguageRef.current = "auto";
      void runTranslation(payload.text, target);
    };
    void loadSelection();
    return rendererIpc.onSelectionRequest((payload) => {
      const target = resolveDefaultTargetLanguage(
        payload.text,
        settingsRef.current,
      );
      setSourceLanguage("auto");
      sourceLanguageRef.current = "auto";
      void runTranslation(payload.text, target);
    });
  }, [mini, runTranslation]);

  useEffect(
    () =>
      rendererIpc.onTranslationStreamEvent(async ({ streamId, event }) => {
        if (streamId !== activeStreamIdRef.current) return;
        if (event.type === "text_delta" && typeof event.delta === "string") {
          finalTextRef.current += event.delta;
          setTranslatedText(finalTextRef.current);
          return;
        }
        if (event.type === "done") {
          const completedStreamId = activeStreamIdRef.current;
          setIsTranslating(false);
          activeStreamIdRef.current = null;
          if (completedStreamId) {
            completeManagedQuotaRequest(completedStreamId);
          }
          if (usageRecordIdRef.current) {
            void aiApi
              .updateUsageRecord(usageRecordIdRef.current, {
                status: "completed",
                error: null,
              })
              .catch((usageError) => {
                console.error("[AI] Failed to update usage record", usageError);
              });
            usageRecordIdRef.current = null;
          }
          await finishTranslation(false);
          return;
        }
        if (event.type === "error") {
          const failedStreamId = activeStreamIdRef.current;
          setIsTranslating(false);
          activeStreamIdRef.current = null;
          if (failedStreamId) {
            releaseManagedQuotaRequest(failedStreamId);
          }
          if (usageRecordIdRef.current) {
            void aiApi
              .updateUsageRecord(usageRecordIdRef.current, {
                status: "failed",
                error: event.message || t("translationAgent.errors.failed"),
              })
              .catch((usageError) => {
                console.error("[AI] Failed to update usage record", usageError);
              });
            usageRecordIdRef.current = null;
          }
          setError(event.message || t("translationAgent.errors.failed"));
        }
        if (event.type === "cancelled") {
          const cancelledStreamId = activeStreamIdRef.current;
          setIsTranslating(false);
          activeStreamIdRef.current = null;
          if (cancelledStreamId) {
            releaseManagedQuotaRequest(cancelledStreamId);
          }
          if (usageRecordIdRef.current) {
            void aiApi
              .updateUsageRecord(usageRecordIdRef.current, {
                status: "cancelled",
                error: null,
              })
              .catch((usageError) => {
                console.error("[AI] Failed to update usage record", usageError);
              });
            usageRecordIdRef.current = null;
          }
        }
      }),
    [finishTranslation, t],
  );

  const chooseTarget = (language: Exclude<TranslationLanguage, "auto">) => {
    setTargetLanguage(language);
    if (sourceText.trim()) {
      void runTranslation(sourceText, language);
    }
  };

  const chooseSourceLanguage = (language: TranslationLanguage) => {
    setSourceLanguage(language);
    sourceLanguageRef.current = language;
    if (sourceText.trim()) {
      void runTranslation(sourceText, targetLanguage);
    }
  };

  const handleSourceTextChange = (value: string) => {
    setSourceText(value);
    if (fromCache) setFromCache(false);
    if (error) setError("");
  };

  const handleSourceKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.altKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!isTranslating && sourceText.trim()) {
      void runTranslation();
    }
  };

  const swapLanguages = () => {
    const nextSource =
      sourceLanguage === "auto" ? targetLanguage : sourceLanguage;
    const nextTarget =
      effectiveSourceLanguage === "auto" ? "zh-CN" : effectiveSourceLanguage;
    setSourceLanguage(nextSource);
    sourceLanguageRef.current = nextSource;
    setTargetLanguage(nextTarget);
    targetLanguageRef.current = nextTarget;

    if (translatedText.trim()) {
      const previousSource = sourceText;
      setSourceText(translatedText);
      setTranslatedText(previousSource);
      sourceTextRef.current = translatedText;
      finalTextRef.current = previousSource;
    }
  };

  const stopTranslation = () => {
    if (activeStreamIdRef.current) {
      void rendererIpc.cancelTranslationStream(activeStreamIdRef.current);
      releaseManagedQuotaRequest(activeStreamIdRef.current);
      activeStreamIdRef.current = null;
    }
    if (usageRecordIdRef.current) {
      void aiApi
        .updateUsageRecord(usageRecordIdRef.current, {
          status: "cancelled",
          error: null,
        })
        .catch((usageError) => {
          console.error("[AI] Failed to update usage record", usageError);
        });
      usageRecordIdRef.current = null;
    }
    setIsTranslating(false);
  };

  const copyResult = () => {
    if (!translatedText.trim()) return;
    void rendererIpc.copyTranslationResult(translatedText);
  };

  const copySource = () => {
    if (!sourceText.trim()) return;
    void rendererIpc.copyTranslationResult(sourceText);
  };

  const speakResult = () => {
    if (!translatedText.trim() || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(translatedText);
    utterance.lang = targetLanguage;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const restoreRecord = (record: TranslationRecord) => {
    const nextSourceLanguage = isTranslationLanguage(record.source_language)
      ? record.source_language
      : "auto";
    const nextTargetLanguage =
      record.target_language === "auto" ? "zh-CN" : record.target_language;
    setSourceText(record.source_text);
    setTranslatedText(record.translated_text);
    setSourceLanguage(nextSourceLanguage);
    setTargetLanguage(nextTargetLanguage);
    sourceTextRef.current = record.source_text;
    sourceLanguageRef.current = nextSourceLanguage;
    targetLanguageRef.current = nextTargetLanguage;
    finalTextRef.current = record.translated_text;
    setFromCache(record.from_cache);
    setSelectedHistoryId(record.id);
  };

  const deleteRecord = async (recordId: string) => {
    await translationApi.deleteRecord(recordId);
    if (selectedHistoryId === recordId) setSelectedHistoryId(null);
    await loadHistory();
  };

  const clearHistory = async () => {
    await translationApi.clearHistory();
    setSelectedHistoryId(null);
    await loadHistory();
  };

  const content = (
    <section
      className={`translation-agent-stage ${
        mini ? "" : "translation-agent-page"
      }`}
    >
      {!mini ? (
        <aside className="translation-agent-history">
          <div className="translation-agent-history__head">
            <strong>{t("translationAgent.history.title")}</strong>
            <button
              type="button"
              onClick={clearHistory}
              aria-label={t("translationAgent.history.clear")}
            >
              <DeleteOutlined />
            </button>
          </div>
          <label className="translation-agent-search">
            <SearchOutlined />
            <input
              value={historyQuery}
              onChange={(event) => setHistoryQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void loadHistory();
              }}
              placeholder={t("translationAgent.history.search")}
            />
          </label>
          <div className="translation-agent-history__list">
            {visibleHistory.map((record) => (
              <button
                type="button"
                key={record.id}
                className={`translation-agent-history__item ${
                  selectedHistoryId === record.id ? "is-active" : ""
                }`}
                onClick={() => restoreRecord(record)}
              >
                <span className="translation-agent-history__item-top">
                  <span>
                    <HighlightText
                      text={record.source_text}
                      keyword={historyQuery}
                    />
                  </span>
                  <small>
                    {new Date(record.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </small>
                </span>
                <span className="translation-agent-history__item-bottom">
                  <small>
                    <HighlightText
                      text={record.translated_text}
                      keyword={historyQuery}
                    />
                  </small>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={t("translationAgent.history.delete")}
                    onClick={(event) => {
                      event.stopPropagation();
                      void deleteRecord(record.id);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        void deleteRecord(record.id);
                      }
                    }}
                  >
                    <DeleteOutlined />
                  </span>
                </span>
              </button>
            ))}
            {history.length === 0 ? (
              <div className="translation-agent-empty">
                {t("translationAgent.history.empty")}
              </div>
            ) : null}
          </div>
          {history.length > visibleHistory.length ? (
            <button
              type="button"
              className="translation-agent-history__more"
              onClick={() => setVisibleHistoryCount((count) => count + 20)}
            >
              {t("translationAgent.history.loadMore")}
            </button>
          ) : null}
        </aside>
      ) : null}

      <main className="translation-agent-workspace">
        <header className="translation-agent-header">
          <div>
            <h2>{t("translationAgent.title")}</h2>
          </div>
          <div className="translation-agent-header__actions">
            {fromCache ? (
              <span className="translation-agent-cache">
                {t("translationAgent.cacheHit")}
              </span>
            ) : null}
            {mini ? (
              <>
                <button
                  type="button"
                  onClick={() => rendererIpc.updateMiniWindow("toggle-pin")}
                  aria-label={t("translationAgent.actions.pin")}
                >
                  <PushpinOutlined />
                </button>
                <button
                  type="button"
                  onClick={() => rendererIpc.updateMiniWindow("open-full-page")}
                  aria-label={t("translationAgent.actions.openFullPage")}
                >
                  <ExpandOutlined />
                </button>
              </>
            ) : null}
          </div>
        </header>

        <div className="translation-agent-panels">
          <section className="translation-agent-panel">
            <span className="translation-agent-panel__header">
              <span className="translation-agent-panel__header-main">
                <strong>{t("translationAgent.source")}</strong>
                <UiSelect
                  value={sourceLanguage}
                  options={sourceLanguageOptions}
                  onChange={(value) => {
                    if (isTranslationLanguage(value)) {
                      chooseSourceLanguage(value);
                    }
                  }}
                  ariaLabel={t("translationAgent.sourceLanguage")}
                  className="translation-agent-panel__select"
                />
              </span>
              <span>
                <button
                  type="button"
                  onClick={copySource}
                  aria-label={t("translationAgent.actions.copySource")}
                >
                  <CopyOutlined />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceText("");
                    setTranslatedText("");
                    setError("");
                    setFromCache(false);
                    sourceTextRef.current = "";
                    finalTextRef.current = "";
                  }}
                  aria-label={t("translationAgent.actions.clearSource")}
                >
                  <DeleteOutlined />
                </button>
              </span>
            </span>
            <textarea
              maxLength={5000}
              value={sourceText}
              onChange={(event) => handleSourceTextChange(event.target.value)}
              onKeyDown={handleSourceKeyDown}
              placeholder={t("translationAgent.sourcePlaceholder")}
              aria-label={t("translationAgent.source")}
            />
            <small>{formatCount(sourceText)}</small>
          </section>
          <button
            type="button"
            className="translation-agent-panel-swap"
            onClick={swapLanguages}
            aria-label={t("translationAgent.actions.swap")}
          >
            <SwapOutlined />
          </button>
          <div className="translation-agent-panel translation-agent-panel--result">
            <span className="translation-agent-panel__header">
              <span className="translation-agent-panel__header-main">
                <strong>{t("translationAgent.result")}</strong>
                <UiSelect
                  value={targetLanguage}
                  options={targetLanguageOptions}
                  onChange={(value) => {
                    if (isTranslationLanguage(value) && value !== "auto") {
                      chooseTarget(value);
                    }
                  }}
                  ariaLabel={t("translationAgent.targetLanguage")}
                  className="translation-agent-panel__select"
                />
              </span>
              <span>
                <button
                  type="button"
                  onClick={copyResult}
                  disabled={!translatedText.trim()}
                  aria-label={t("translationAgent.actions.copyResult")}
                >
                  <CopyOutlined />
                </button>
                <button
                  type="button"
                  onClick={speakResult}
                  disabled={!translatedText.trim()}
                  aria-label={t("translationAgent.actions.speakResult")}
                >
                  <SoundOutlined />
                </button>
              </span>
            </span>
            <div aria-live="polite">
              {isTranslating && !translatedText ? (
                <span className="translation-agent-loading">
                  <LoadingOutlined />
                  {t("translationAgent.actions.translating")}
                </span>
              ) : translatedText ? (
                translatedText
              ) : (
                <em>{t("translationAgent.resultPlaceholder")}</em>
              )}
            </div>
          </div>
        </div>

        {error ? <p className="translation-agent-error">{error}</p> : null}

        <footer className="translation-agent-actions">
          <button
            type="button"
            className="translation-agent-primary"
            disabled={isTranslating || !sourceText.trim()}
            onClick={() => runTranslation()}
          >
            <ThunderboltOutlined />
            {isTranslating
              ? t("translationAgent.actions.translating")
              : t("translationAgent.actions.oneClickTranslate")}
          </button>
          {isTranslating ? (
            <button type="button" onClick={stopTranslation}>
              {t("common.actions.cancel")}
            </button>
          ) : null}
          {mini ? (
            <button
              type="button"
              onClick={() => rendererIpc.updateMiniWindow("close")}
            >
              {t("common.actions.close")}
            </button>
          ) : null}
        </footer>
      </main>
    </section>
  );

  return mini ? (
    <div className="translation-agent-mini">
      {content}
      {isOfflineUser ? (
        <div className="ai-network-blocker" role="status">
          <div className="ai-network-blocker__panel">
            <strong>{t("translationAgent.offline.title")}</strong>
            <span>{t("translationAgent.offline.description")}</span>
            <button type="button" onClick={() => void logout()}>
              {t("translationAgent.offline.logout")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  ) : (
    <div className="translation-agent-page-shell">
      {content}
      {isOfflineUser ? (
        <div className="ai-network-blocker" role="status">
          <div className="ai-network-blocker__panel">
            <strong>{t("translationAgent.offline.title")}</strong>
            <span>{t("translationAgent.offline.description")}</span>
            <button type="button" onClick={() => void logout()}>
              {t("translationAgent.offline.logout")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const TranslationMini = () => <TranslationAgent mini />;

export default TranslationAgent;
