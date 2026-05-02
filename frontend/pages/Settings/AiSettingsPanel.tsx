import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ApiOutlined,
  CheckCircleOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  FontSizeOutlined,
  PictureOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { userSettingApi } from "../../api/slice/user-setting";
import {
  AI_MODEL_SETTINGS_KEY,
  DEFAULT_AI_MODEL_SETTINGS,
} from "../../config/aiProviders";
import { AiProviderIcon } from "../../components/AiProviderIcon";
import {
  UiButton,
  UiInput,
  UiSelect,
  UiStatusChip,
  UiSwitch,
  UiToolbarInput,
} from "../../components/ui";
import { uiToast } from "../../components/ui/toast";
import { rendererIpc } from "../../ipc";
import type {
  AiModelSettings,
  AiProviderConfig,
  AiProviderModelConfig,
} from "../../types";

interface AiSettingsPanelProps {
  onClose?: () => void;
}

interface ModelScrollSnapshot {
  anchorModelId?: string;
  anchorTop?: number;
  scrollTop: number;
}

const DEFAULT_MODEL_PROVIDER_IDS = new Set([
  "openai",
  "tuzi-openai",
  "deepseek",
  "glm",
  "qwen",
  "minimax",
  "kimi",
]);

const AI_MODEL_SETTINGS_UPDATED_EVENT = "ai-model-settings-updated";

const isDefaultModelProvider = (provider: AiProviderConfig) =>
  DEFAULT_MODEL_PROVIDER_IDS.has(provider.id);

const renderProviderSelectLabel = (provider: AiProviderConfig) => (
  <span className="ai-provider-select-label">
    <AiProviderIcon provider={provider} />
    <span>{provider.name}</span>
  </span>
);

const getProviderModelItems = (
  provider?: AiProviderConfig,
): AiProviderModelConfig[] => {
  if (!provider) return [];
  if (provider.fetchedModels?.length) {
    return provider.fetchedModels.map((model) => ({
      ...model,
      enabled: model.enabled !== false,
    }));
  }

  return provider.textModels.map((model) => ({
    id: model,
    name: model,
    enabled: true,
  }));
};

const uniqueModels = (models: string[]) =>
  Array.from(new Set(models.map((model) => model.trim()).filter(Boolean)));

const isImageModelId = (model: string) =>
  /(image|dall[-_ ]?e|flux|stable|midjourney|ideogram|recraft|sd[-_]?|wan[-_]?)/i.test(
    model,
  );

const getEnabledProviderTextModels = (
  provider?: AiProviderConfig,
): string[] => {
  if (!provider) return [];
  if (provider.fetchedModels?.length) {
    return uniqueModels(
      provider.fetchedModels
        .filter((model) => model.enabled !== false && !isImageModelId(model.id))
        .map((model) => model.id),
    );
  }

  return uniqueModels(provider.textModels);
};

const getEnabledProviderImageModels = (
  provider?: AiProviderConfig,
): string[] => {
  if (!provider) return [];
  if (provider.fetchedModels?.length) {
    const fetchedImageModels = provider.fetchedModels
      .filter((model) => model.enabled !== false && isImageModelId(model.id))
      .map((model) => model.id);
    if (fetchedImageModels.length > 0) {
      return uniqueModels([...fetchedImageModels, ...provider.imageModels]);
    }
  }

  return uniqueModels(provider.imageModels);
};

const applyProviderModelItems = (
  provider: AiProviderConfig,
  models: AiProviderModelConfig[],
): AiProviderConfig => {
  const enabledModelIds = models
    .filter((model) => model.enabled !== false)
    .map((model) => model.id);
  const textModels = provider.capabilities.text
    ? uniqueModels(enabledModelIds.filter((model) => !isImageModelId(model)))
    : provider.textModels;
  const fetchedImageModels = enabledModelIds.filter(isImageModelId);
  const imageModels =
    provider.capabilities.image && fetchedImageModels.length > 0
      ? uniqueModels([...fetchedImageModels, ...provider.imageModels])
      : provider.imageModels;

  return {
    ...provider,
    fetchedModels: models,
    textModels,
    imageModels,
  };
};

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
    getEnabledProviderTextModels(defaultTextProvider).includes(
      value.defaultTextModel,
    )
      ? value.defaultTextModel
      : getEnabledProviderTextModels(defaultTextProvider)[0] ||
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
    getEnabledProviderImageModels(defaultImageProvider).includes(
      value.defaultImageModel,
    )
      ? value.defaultImageModel
      : getEnabledProviderImageModels(defaultImageProvider)[0] ||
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

export const AiSettingsPanel = ({ onClose }: AiSettingsPanelProps) => {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<AiModelSettings>(
    DEFAULT_AI_MODEL_SETTINGS,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [providerSearch, setProviderSearch] = useState("");
  const [modelSearch, setModelSearch] = useState<Record<string, string>>({});
  const [selectedProviderId, setSelectedProviderId] = useState(
    DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId,
  );
  const [testingProviderId, setTestingProviderId] = useState<string | null>(
    null,
  );
  const [fetchingModelsProviderId, setFetchingModelsProviderId] = useState<
    string | null
  >(null);
  const [secretDrafts, setSecretDrafts] = useState<Record<string, string>>({});
  const [secretVisibility, setSecretVisibility] = useState<
    Record<string, boolean>
  >({});
  const [secretStatus, setSecretStatus] = useState<
    Record<
      string,
      {
        configured: boolean;
        encrypted: boolean;
        updatedAt?: string | null;
        preview?: string | null;
      }
    >
  >({});
  const [saveNoticeVisible, setSaveNoticeVisible] = useState(false);
  const saveNoticeTimerRef = useRef<number | null>(null);
  const autoSaveTimerRef = useRef<number | null>(null);
  const providerDetailRef = useRef<HTMLElement>(null);
  const pendingModelScrollSnapshotRef = useRef<ModelScrollSnapshot | null>(
    null,
  );
  const lastSavedSettingsRef = useRef("");
  const latestSettingsRef = useRef(settings);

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
    const providers = keyword
      ? settings.providers.filter((provider) =>
          [provider.name, provider.type, provider.baseUrl]
            .join(" ")
            .toLowerCase()
            .includes(keyword),
        )
      : settings.providers;

    return providers
      .map((provider, index) => ({ provider, index }))
      .sort((first, second) => {
        if (first.provider.enabled === second.provider.enabled) {
          return first.index - second.index;
        }
        return first.provider.enabled ? -1 : 1;
      })
      .map(({ provider }) => provider);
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

  const selectedProviderModels = useMemo(() => {
    const models = getProviderModelItems(selectedProvider);
    const keyword = (modelSearch[selectedProvider?.id || ""] || "")
      .trim()
      .toLowerCase();
    const filteredModels = keyword
      ? models.filter((model) =>
          [model.id, model.name, model.contextWindow]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(keyword),
        )
      : models;

    return [...filteredModels].sort((first, second) => {
      if (first.enabled === second.enabled) {
        return first.id.localeCompare(second.id);
      }
      return first.enabled ? -1 : 1;
    });
  }, [modelSearch, selectedProvider]);

  const selectedProviderModelCount =
    getProviderModelItems(selectedProvider).length;

  useEffect(() => {
    const load = async () => {
      try {
        const record = await userSettingApi.getUserSetting(
          AI_MODEL_SETTINGS_KEY,
        );
        const merged = mergeSettings(record.setting_value as AiModelSettings);
        lastSavedSettingsRef.current = JSON.stringify(merged);
        setSettings(merged);
      } catch {
        lastSavedSettingsRef.current = JSON.stringify(
          DEFAULT_AI_MODEL_SETTINGS,
        );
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
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    latestSettingsRef.current = settings;
  }, [settings]);

  useEffect(
    () => () => {
      const latestSettings = latestSettingsRef.current;
      const serialized = JSON.stringify(latestSettings);
      if (serialized === lastSavedSettingsRef.current) return;

      void userSettingApi.updateUserSetting(AI_MODEL_SETTINGS_KEY, {
        setting_value: latestSettings,
        description: "AI model provider settings",
      });
      window.dispatchEvent(new Event(AI_MODEL_SETTINGS_UPDATED_EVENT));
    },
    [],
  );

  const showSavedIndicator = useCallback(() => {
    setSaveNoticeVisible(true);
    if (saveNoticeTimerRef.current) {
      window.clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = window.setTimeout(() => {
      setSaveNoticeVisible(false);
      saveNoticeTimerRef.current = null;
    }, 2800);
  }, []);

  const getProviderModelElement = useCallback((modelId: string) => {
    const detail = providerDetailRef.current;
    if (!detail) return null;

    return (
      Array.from(detail.querySelectorAll<HTMLElement>("[data-model-id]")).find(
        (element) => element.dataset.modelId === modelId,
      ) || null
    );
  }, []);

  const applyProviderDetailScrollSnapshot = useCallback(
    (snapshot: ModelScrollSnapshot) => {
      const detail = providerDetailRef.current;
      if (!detail) return;

      if (snapshot.anchorModelId && snapshot.anchorTop != null) {
        const anchorElement = getProviderModelElement(snapshot.anchorModelId);
        if (anchorElement) {
          detail.scrollTop +=
            anchorElement.getBoundingClientRect().top - snapshot.anchorTop;
          return;
        }
      }

      detail.scrollTop = snapshot.scrollTop;
    },
    [getProviderModelElement],
  );

  const getModelScrollSnapshot = useCallback(
    (modelId: string) => {
      const currentIndex = selectedProviderModels.findIndex(
        (model) => model.id === modelId,
      );
      const anchorModelId =
        selectedProviderModels[currentIndex + 1]?.id ||
        selectedProviderModels[currentIndex - 1]?.id ||
        modelId;
      const anchorElement = getProviderModelElement(anchorModelId);

      return {
        anchorModelId,
        anchorTop: anchorElement?.getBoundingClientRect().top,
        scrollTop: providerDetailRef.current?.scrollTop ?? 0,
      };
    },
    [getProviderModelElement, selectedProviderModels],
  );

  useLayoutEffect(() => {
    const snapshot = pendingModelScrollSnapshotRef.current;
    if (!snapshot) return;

    pendingModelScrollSnapshotRef.current = null;
    applyProviderDetailScrollSnapshot(snapshot);
  });

  const persistSettings = useCallback(
    async (nextSettings: AiModelSettings) => {
      try {
        setSaving(true);
        await userSettingApi.updateUserSetting(AI_MODEL_SETTINGS_KEY, {
          setting_value: nextSettings,
          description: "AI model provider settings",
        });
        lastSavedSettingsRef.current = JSON.stringify(nextSettings);
        window.dispatchEvent(new Event(AI_MODEL_SETTINGS_UPDATED_EVENT));
        showSavedIndicator();
      } catch {
        uiToast.error(t("aiAssistant.settings.messages.saveFailed"));
      } finally {
        setSaving(false);
      }
    },
    [showSavedIndicator, t],
  );

  useEffect(() => {
    if (loading) return;

    const serialized = JSON.stringify(settings);
    if (serialized === lastSavedSettingsRef.current) return;

    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void persistSettings(settings);
    }, 650);

    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [loading, persistSettings, settings]);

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

  const toggleProviderEnabled = (providerId: string, enabled: boolean) => {
    setSettings((current) => {
      const providers = current.providers.map((provider) =>
        provider.id === providerId ? { ...provider, enabled } : provider,
      );
      const updatedProvider = providers.find(
        (provider) => provider.id === providerId,
      );
      let defaultTextProviderId = current.defaultTextProviderId;
      let defaultTextModel = current.defaultTextModel;
      let defaultImageProviderId = current.defaultImageProviderId;
      let defaultImageModel = current.defaultImageModel;
      const currentTextProvider = providers.find(
        (provider) => provider.id === defaultTextProviderId,
      );
      const currentImageProvider = providers.find(
        (provider) => provider.id === defaultImageProviderId,
      );
      const isUsableTextProvider = (provider?: AiProviderConfig) =>
        Boolean(
          provider?.enabled &&
            provider.capabilities.text &&
            isDefaultModelProvider(provider) &&
            getEnabledProviderTextModels(provider).length > 0,
        );
      const isUsableImageProvider = (provider?: AiProviderConfig) =>
        Boolean(
          provider?.enabled &&
            provider.capabilities.image &&
            isDefaultModelProvider(provider) &&
            getEnabledProviderImageModels(provider).length > 0,
        );

      if (!isUsableTextProvider(currentTextProvider)) {
        const nextTextProvider =
          enabled && isUsableTextProvider(updatedProvider)
            ? updatedProvider
            : providers.find(isUsableTextProvider);
        if (nextTextProvider) {
          defaultTextProviderId = nextTextProvider.id;
          defaultTextModel =
            getEnabledProviderTextModels(nextTextProvider)[0] ||
            defaultTextModel;
        }
      }

      if (!isUsableImageProvider(currentImageProvider)) {
        const nextImageProvider =
          enabled && isUsableImageProvider(updatedProvider)
            ? updatedProvider
            : providers.find(isUsableImageProvider);
        if (nextImageProvider) {
          defaultImageProviderId = nextImageProvider.id;
          defaultImageModel =
            getEnabledProviderImageModels(nextImageProvider)[0] ||
            defaultImageModel;
        }
      }

      return {
        ...current,
        defaultTextProviderId,
        defaultTextModel,
        defaultImageProviderId,
        defaultImageModel,
        providers,
      };
    });
  };

  const saveSettings = async () => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    await persistSettings(settings);
  };

  const saveSecret = async (
    providerId: string,
    options?: { silentEmpty?: boolean },
  ) => {
    const draft = secretDrafts[providerId]?.trim();
    if (!draft) {
      if (!options?.silentEmpty) {
        uiToast.warning(t("aiAssistant.settings.messages.apiKeyRequired"));
      }
      return false;
    }

    const result = await rendererIpc.saveProviderSecret(providerId, draft);
    if (!result?.success) {
      uiToast.error(
        result?.message || t("aiAssistant.settings.messages.secretSaveFailed"),
      );
      return false;
    }

    setSecretDrafts((current) => {
      const next = { ...current };
      delete next[providerId];
      return next;
    });
    setSecretStatus((current) => ({
      ...current,
      [providerId]: {
        configured: true,
        encrypted: true,
        updatedAt: result.updatedAt,
        preview: result.preview,
      },
    }));
    window.dispatchEvent(new Event(AI_MODEL_SETTINGS_UPDATED_EVENT));
    showSavedIndicator();
    return true;
  };

  const revealSecret = async (providerId: string) => {
    if (secretDrafts[providerId] != null) {
      toggleSecretVisibility(providerId);
      return;
    }

    if (!secretStatus[providerId]?.configured) {
      setSecretDrafts((current) => ({ ...current, [providerId]: "" }));
      setSecretVisibility((current) => ({ ...current, [providerId]: true }));
      return;
    }

    try {
      const result = await rendererIpc.getProviderSecretValue(providerId);
      if (!result?.success || !result.apiKey) {
        uiToast.error(t("aiAssistant.settings.messages.secretLoadFailed"));
        return;
      }
      setSecretDrafts((current) => ({
        ...current,
        [providerId]: result.apiKey || "",
      }));
      setSecretVisibility((current) => ({ ...current, [providerId]: true }));
    } catch (error: any) {
      uiToast.error(
        error?.message || t("aiAssistant.settings.messages.secretLoadFailed"),
      );
    }
  };

  const deleteSecret = async (providerId: string) => {
    try {
      const result = await rendererIpc.deleteProviderSecret(providerId);
      if (!result?.success) {
        uiToast.error(
          result?.message ||
            t("aiAssistant.settings.messages.secretDeleteFailed"),
        );
        return;
      }

      setSecretDrafts((current) => {
        const next = { ...current };
        delete next[providerId];
        return next;
      });
      setSecretVisibility((current) => ({ ...current, [providerId]: false }));
      setSecretStatus((current) => ({
        ...current,
        [providerId]: {
          configured: false,
          encrypted: current[providerId]?.encrypted ?? true,
          updatedAt: null,
          preview: null,
        },
      }));
      window.dispatchEvent(new Event(AI_MODEL_SETTINGS_UPDATED_EVENT));
      showSavedIndicator();
    } catch (error: any) {
      uiToast.error(
        error?.message || t("aiAssistant.settings.messages.secretDeleteFailed"),
      );
    }
  };

  const commitSecretDraft = (providerId: string) => {
    if (secretDrafts[providerId] == null) return;
    if (!secretDrafts[providerId].trim()) {
      setSecretDrafts((current) => {
        const next = { ...current };
        delete next[providerId];
        return next;
      });
      return;
    }
    void saveSecret(providerId, { silentEmpty: true });
  };

  const testProvider = async (provider: AiProviderConfig) => {
    const model =
      getEnabledProviderTextModels(provider)[0] || settings.defaultTextModel;
    if (!model) return;

    try {
      setTestingProviderId(provider.id);
      const result = await rendererIpc.testProvider(provider, model);
      if (result?.success) {
        uiToast.success(t("aiAssistant.settings.messages.testSuccess"));
      } else {
        uiToast.error(t("aiAssistant.settings.messages.testFailed"));
      }
    } catch (error: any) {
      uiToast.error(
        error?.message || t("aiAssistant.settings.messages.testFailed"),
      );
    } finally {
      setTestingProviderId(null);
    }
  };

  const fetchProviderModels = async (provider: AiProviderConfig) => {
    try {
      setFetchingModelsProviderId(provider.id);
      if (secretDrafts[provider.id]?.trim()) {
        const saved = await saveSecret(provider.id, { silentEmpty: true });
        if (!saved) return;
      }
      const result = await rendererIpc.fetchProviderModels(provider);
      if (!result?.success) {
        uiToast.error(
          result?.message ||
            t("aiAssistant.settings.messages.modelsFetchFailed"),
        );
        return;
      }

      const existingModels = new Map(
        (provider.fetchedModels || []).map((model) => [model.id, model]),
      );
      const fetchedModels = (
        (result.models || []) as Array<{
          id: string;
          name?: string;
        }>
      )
        .filter((model) => model.id)
        .map((model) => ({
          id: model.id,
          name: model.name || model.id,
          enabled: existingModels.get(model.id)?.enabled ?? false,
          contextWindow: existingModels.get(model.id)?.contextWindow,
        }));

      setSettings((current) => ({
        ...current,
        providers: current.providers.map((item) =>
          item.id === provider.id
            ? applyProviderModelItems(item, fetchedModels)
            : item,
        ),
      }));
      uiToast.success(
        t("aiAssistant.settings.messages.modelsFetched", {
          count: fetchedModels.length,
        }),
      );
    } catch (error: any) {
      uiToast.error(
        error?.message || t("aiAssistant.settings.messages.modelsFetchFailed"),
      );
    } finally {
      setFetchingModelsProviderId(null);
    }
  };

  const toggleProviderModel = (
    providerId: string,
    modelId: string,
    enabled: boolean,
  ) => {
    pendingModelScrollSnapshotRef.current = getModelScrollSnapshot(modelId);
    setSettings((current) => {
      let defaultTextModel = current.defaultTextModel;
      const providers = current.providers.map((provider) => {
        if (provider.id !== providerId) return provider;
        const models = getProviderModelItems(provider).map((model) =>
          model.id === modelId ? { ...model, enabled } : model,
        );
        const nextProvider = applyProviderModelItems(provider, models);
        if (
          current.defaultTextProviderId === providerId &&
          !getEnabledProviderTextModels(nextProvider).includes(defaultTextModel)
        ) {
          defaultTextModel =
            getEnabledProviderTextModels(nextProvider)[0] || defaultTextModel;
        }
        return nextProvider;
      });

      return {
        ...current,
        defaultTextModel,
        providers,
      };
    });
  };

  const addCustomProvider = () => {
    const id = `custom-${Date.now()}`;
    setSettings((current) => ({
      ...current,
      providers: [
        ...current.providers,
        {
          id,
          name: t("aiAssistant.settings.customProviderName"),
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

  const toggleSecretVisibility = (providerId: string) => {
    setSecretVisibility((current) => ({
      ...current,
      [providerId]: !current[providerId],
    }));
  };

  const getSecretInputValue = (providerId: string) => {
    if (secretDrafts[providerId] != null) return secretDrafts[providerId];
    const status = secretStatus[providerId];
    return status?.configured ? status.preview || "•••• ••••" : "";
  };

  const beginSecretEdit = (providerId: string) => {
    if (secretDrafts[providerId] != null) return;
    if (secretStatus[providerId]?.configured) return;
    setSecretDrafts((current) => ({ ...current, [providerId]: "" }));
  };

  if (loading) {
    return (
      <div className="settings-page settings-page--centered">
        <span className="settings-page-loading-text">
          {t("common.status.loading")}
        </span>
      </div>
    );
  }

  return (
    <div className="settings-ai-page">
      <header className="settings-page-header settings-ai-page__header">
        <div className="settings-page-title-group">
          <div className="settings-page-title-icon">
            <AiProviderIcon iconKey="openai" />
          </div>
          <div>
            <h2 className="settings-page-title">
              {t("aiAssistant.settings.title")}
            </h2>
            <p className="settings-page-description">
              {t("aiAssistant.settings.description")}
            </p>
          </div>
        </div>
      </header>

      <main className="settings-page-body">
        <section className="settings-ai-default-grid">
          <div className="settings-ai-default-card">
            <div className="settings-ai-default-card__header">
              <div>
                <h3 className="settings-card-title">
                  {t("aiAssistant.settings.defaultTextModel")}
                </h3>
                <span className="settings-card-description">
                  {t("aiAssistant.settings.defaultTextModelDescription")}
                </span>
              </div>
              <div className="settings-ai-card-icon">
                <FontSizeOutlined />
              </div>
            </div>
            <div className="settings-ai-default-card__controls">
              <UiSelect
                ariaLabel={t("aiAssistant.settings.defaultTextModel")}
                value={settings.defaultTextProviderId}
                options={enabledTextProviders.map((provider) => ({
                  label: renderProviderSelectLabel(provider),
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
                      getEnabledProviderTextModels(provider)[0] ||
                      current.defaultTextModel,
                  }));
                }}
              />
              <UiSelect
                ariaLabel={t("aiAssistant.settings.defaultTextModel")}
                value={settings.defaultTextModel}
                options={
                  getEnabledProviderTextModels(selectedTextProvider).map(
                    (model) => ({
                      label: model,
                      value: model,
                    }),
                  ) || []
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
                <h3 className="settings-card-title">
                  {t("aiAssistant.settings.defaultImageModel")}
                </h3>
                <span className="settings-card-description">
                  {t("aiAssistant.settings.defaultImageModelDescription")}
                </span>
              </div>
              <div className="settings-ai-card-icon">
                <PictureOutlined />
              </div>
            </div>
            <div className="settings-ai-default-card__controls">
              <UiSelect
                ariaLabel={t("aiAssistant.settings.defaultImageModel")}
                value={settings.defaultImageProviderId}
                options={enabledImageProviders.map((provider) => ({
                  label: renderProviderSelectLabel(provider),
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
                      getEnabledProviderImageModels(provider)[0] ||
                      current.defaultImageModel,
                  }));
                }}
              />
              <UiSelect
                ariaLabel={t("aiAssistant.settings.defaultImageModel")}
                value={settings.defaultImageModel}
                options={
                  getEnabledProviderImageModels(selectedImageProvider).map(
                    (model) => ({
                      label: model,
                      value: model,
                    }),
                  ) || []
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
              <h3 className="settings-section-title">
                {t("aiAssistant.settings.providerManagement")}
              </h3>
              <span className="settings-card-description">
                {t("aiAssistant.settings.providerManagementDescription")}
              </span>
            </div>
            <div className="settings-ai-provider-toolbar__actions">
              <UiToolbarInput
                value={providerSearch}
                onValueChange={setProviderSearch}
                placeholder={t(
                  "aiAssistant.settings.searchProviderPlaceholder",
                )}
                className="settings-ai-provider-search"
              />
              <UiButton
                variant="bordered"
                className="settings-ai-provider-add"
                startContent={<PlusOutlined />}
                onPress={addCustomProvider}
              >
                {t("aiAssistant.settings.addProvider")}
              </UiButton>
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
                      <AiProviderIcon provider={provider} />
                    </span>
                    <span className="settings-ai-provider-summary-text">
                      <span className="settings-ai-provider-name">
                        {provider.name}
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

            {selectedProvider ? (
              <aside
                ref={providerDetailRef}
                className="settings-ai-provider-detail"
              >
                <div className="settings-ai-provider-detail-head">
                  <div className="settings-ai-provider-detail-title">
                    <span className="settings-ai-provider-detail-logo">
                      <AiProviderIcon provider={selectedProvider} />
                    </span>
                    <div className="settings-ai-provider-detail-title-block">
                      <div className="settings-ai-provider-detail-name">
                        <span>{selectedProvider.name}</span>
                        <UiStatusChip
                          tone={
                            selectedProvider.enabled ? "success" : "default"
                          }
                        >
                          {selectedProvider.enabled
                            ? t("aiAssistant.settings.enabled")
                            : t("aiAssistant.settings.disabled")}
                        </UiStatusChip>
                      </div>
                    </div>
                  </div>

                  <div className="settings-ai-provider-detail-actions">
                    <UiButton
                      variant="bordered"
                      className="settings-ai-provider-action-pill"
                      startContent={
                        <AiProviderIcon provider={selectedProvider} />
                      }
                      isLoading={testingProviderId === selectedProvider.id}
                      isDisabled={
                        !secretStatus[selectedProvider.id]?.configured ||
                        !selectedProvider.enabled
                      }
                      onPress={() => void testProvider(selectedProvider)}
                    >
                      {t("aiAssistant.settings.test")}
                    </UiButton>
                    <UiSwitch
                      checked={selectedProvider.enabled}
                      onChange={(checked) =>
                        toggleProviderEnabled(selectedProvider.id, checked)
                      }
                      className="settings-ai-provider-toggle"
                    />
                  </div>
                </div>

                <div className="settings-ai-provider-endpoint">
                  <span>
                    <ApiOutlined />
                    {t("aiAssistant.settings.apiEndpoint")}
                  </span>
                  <UiStatusChip>
                    {t("aiAssistant.settings.advanced")}
                  </UiStatusChip>
                </div>

                <div className="settings-ai-provider-form-grid">
                  <label className="settings-ai-provider-form-grid__wide">
                    <span className="settings-ai-provider-label">
                      {t("aiAssistant.settings.providerName")}
                    </span>
                    <UiInput
                      value={selectedProvider.name}
                      onValueChange={(value) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          name: value,
                        }))
                      }
                    />
                  </label>

                  <label className="settings-ai-provider-form-grid__wide">
                    <span className="settings-ai-provider-label">
                      {t("aiAssistant.settings.baseUrlOptional")}
                    </span>
                    <UiInput
                      value={selectedProvider.baseUrl}
                      onValueChange={(value) =>
                        updateProvider(selectedProvider.id, (item) => ({
                          ...item,
                          baseUrl: value,
                        }))
                      }
                    />
                    <span className="settings-ai-provider-helper">
                      {t("aiAssistant.settings.baseUrlHelp", {
                        provider: selectedProvider.name,
                      })}
                    </span>
                  </label>
                </div>

                <div className="settings-ai-provider-secret-row">
                  <span className="settings-ai-provider-label">
                    {t("aiAssistant.settings.apiKey")}
                  </span>
                  <div className="settings-ai-provider-secret-controls">
                    <UiInput
                      className="settings-ai-provider-secret-input"
                      type={
                        secretDrafts[selectedProvider.id] == null &&
                        secretStatus[selectedProvider.id]?.configured
                          ? "text"
                          : secretVisibility[selectedProvider.id]
                            ? "text"
                            : "password"
                      }
                      value={getSecretInputValue(selectedProvider.id)}
                      placeholder={
                        secretStatus[selectedProvider.id]?.configured
                          ? t(
                              "aiAssistant.settings.apiKeyConfiguredPlaceholder",
                            )
                          : t("aiAssistant.settings.apiKeyPlaceholder")
                      }
                      isReadOnly={
                        secretDrafts[selectedProvider.id] == null &&
                        secretStatus[selectedProvider.id]?.configured
                      }
                      onFocus={() => beginSecretEdit(selectedProvider.id)}
                      onBlur={() => commitSecretDraft(selectedProvider.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.currentTarget.blur();
                        }
                      }}
                      onValueChange={(value) =>
                        setSecretDrafts((current) => ({
                          ...current,
                          [selectedProvider.id]: value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="settings-ai-provider-visibility-button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => void revealSecret(selectedProvider.id)}
                      aria-label={t("aiAssistant.settings.apiKey")}
                    >
                      {secretVisibility[selectedProvider.id] ? (
                        <EyeInvisibleOutlined />
                      ) : (
                        <EyeOutlined />
                      )}
                    </button>
                    <button
                      type="button"
                      className="settings-ai-provider-visibility-button settings-ai-provider-secret-delete"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => void deleteSecret(selectedProvider.id)}
                      disabled={
                        !secretStatus[selectedProvider.id]?.configured &&
                        secretDrafts[selectedProvider.id] == null
                      }
                      aria-label={t("aiAssistant.settings.deleteApiKey")}
                    >
                      <DeleteOutlined />
                    </button>
                  </div>
                </div>

                <div className="settings-ai-provider-models">
                  <div className="settings-ai-provider-models-head">
                    <h4>{t("aiAssistant.settings.models")}</h4>
                    <UiButton
                      variant="bordered"
                      className="settings-ai-provider-models-fetch"
                      startContent={<CloudDownloadOutlined />}
                      isLoading={
                        fetchingModelsProviderId === selectedProvider.id
                      }
                      isDisabled={
                        !secretStatus[selectedProvider.id]?.configured &&
                        !secretDrafts[selectedProvider.id]?.trim()
                      }
                      onPress={() => void fetchProviderModels(selectedProvider)}
                    >
                      {t("aiAssistant.settings.fetchModels")}
                    </UiButton>
                  </div>
                  <UiToolbarInput
                    value={modelSearch[selectedProvider.id] || ""}
                    onValueChange={(value) =>
                      setModelSearch((current) => ({
                        ...current,
                        [selectedProvider.id]: value,
                      }))
                    }
                    startContent={<SearchOutlined />}
                    placeholder={t(
                      "aiAssistant.settings.searchModelsPlaceholder",
                    )}
                    className="settings-ai-provider-model-search"
                  />
                  <span className="settings-ai-provider-model-count">
                    {t("aiAssistant.settings.showingModels", {
                      count: selectedProviderModelCount,
                    })}
                  </span>
                  <div className="settings-ai-provider-model-list">
                    {selectedProviderModels.length > 0 ? (
                      selectedProviderModels.map((model) => (
                        <div
                          key={model.id}
                          data-model-id={model.id}
                          className="settings-ai-provider-model-item"
                        >
                          <div className="settings-ai-provider-model-main">
                            <strong>{model.name || model.id}</strong>
                            <span>
                              <ToolOutlined />
                              {model.contextWindow ||
                                t("aiAssistant.settings.modelContextUnknown")}
                            </span>
                          </div>
                          <code>{model.id}</code>
                          <UiSwitch
                            checked={model.enabled}
                            onChange={(checked) =>
                              toggleProviderModel(
                                selectedProvider.id,
                                model.id,
                                checked,
                              )
                            }
                            className="settings-ai-provider-model-switch"
                          />
                        </div>
                      ))
                    ) : (
                      <div className="settings-ai-provider-model-empty">
                        {t("aiAssistant.settings.noModels")}
                      </div>
                    )}
                  </div>
                </div>

                {selectedProvider.isCustom ? (
                  <div className="settings-ai-provider-danger-row">
                    <UiButton
                      color="danger"
                      variant="flat"
                      startContent={<DeleteOutlined />}
                      onPress={() => removeProvider(selectedProvider.id)}
                    >
                      {t("common.actions.delete")}
                    </UiButton>
                  </div>
                ) : null}
              </aside>
            ) : null}
          </div>
        </section>
      </main>

      <footer className="settings-page-footer">
        <span
          className={`settings-page-footer__status ${
            saveNoticeVisible ? "is-visible" : ""
          }`}
          aria-live="polite"
        >
          <CheckCircleOutlined />
          {t("aiAssistant.settings.savedStatus")}
        </span>
        <div className="settings-page-footer__actions">
          <UiButton variant="light" onPress={onClose}>
            {t("common.actions.close")}
          </UiButton>
          <UiButton
            color="primary"
            variant="solid"
            startContent={<SaveOutlined />}
            isLoading={saving}
            onPress={() => void saveSettings()}
          >
            {t("common.actions.save")}
          </UiButton>
        </div>
      </footer>
    </div>
  );
};
