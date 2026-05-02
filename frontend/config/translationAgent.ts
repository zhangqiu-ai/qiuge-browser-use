import { DEFAULT_AI_MODEL_SETTINGS } from "./aiProviders";
import type {
  AiModelSettings,
  TranslationAgentSettings,
  TranslationLanguage,
} from "../types";

export const TRANSLATION_AGENT_SETTINGS_KEY = "translation_agent_settings";
export const TRANSLATION_PROMPT_VERSION = "translation-agent-v2";

export const TRANSLATION_LANGUAGES: Array<{
  value: Exclude<TranslationLanguage, "auto">;
  labelKey: string;
}> = [
  { value: "zh-CN", labelKey: "translationAgent.languages.zhCN" },
  { value: "en-US", labelKey: "translationAgent.languages.enUS" },
  { value: "ja-JP", labelKey: "translationAgent.languages.jaJP" },
  { value: "ko-KR", labelKey: "translationAgent.languages.koKR" },
];

export const DEFAULT_TRANSLATION_AGENT_SETTINGS: TranslationAgentSettings = {
  globalSelectionEnabled: true,
  globalShortcut: "CommandOrControl+Shift+T",
  defaultTargetRule: "auto-zh-en",
  defaultProviderId: DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId,
  defaultModel: DEFAULT_AI_MODEL_SETTINGS.defaultTextModel,
  cacheEnabled: true,
  cacheMaxEntries: 5000,
  lastTargetLanguage: "zh-CN",
};

export const mergeTranslationAgentSettings = (
  value?: Partial<TranslationAgentSettings>,
  aiSettings?: AiModelSettings,
): TranslationAgentSettings => {
  const textProviders =
    aiSettings?.providers.filter(
      (provider) => provider.enabled && provider.capabilities.text,
    ) || DEFAULT_AI_MODEL_SETTINGS.providers;
  const defaultProvider =
    textProviders.find(
      (provider) => provider.id === value?.defaultProviderId,
    ) ||
    textProviders.find(
      (provider) =>
        provider.id === DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId,
    ) ||
    textProviders[0];
  const enabledModels =
    defaultProvider?.fetchedModels
      ?.filter((model) => model.enabled)
      .map((model) => model.id) ||
    defaultProvider?.textModels ||
    [];

  return {
    ...DEFAULT_TRANSLATION_AGENT_SETTINGS,
    ...value,
    defaultProviderId:
      defaultProvider?.id ||
      DEFAULT_TRANSLATION_AGENT_SETTINGS.defaultProviderId,
    defaultModel:
      value?.defaultModel && enabledModels.includes(value.defaultModel)
        ? value.defaultModel
        : enabledModels[0] || DEFAULT_TRANSLATION_AGENT_SETTINGS.defaultModel,
    cacheMaxEntries: Math.min(
      Math.max(Number(value?.cacheMaxEntries) || 5000, 100),
      20000,
    ),
  };
};

export const detectSourceLanguage = (text: string): TranslationLanguage => {
  if (/[\u3040-\u30ff]/.test(text)) return "ja-JP";
  if (/[\uac00-\ud7af]/.test(text)) return "ko-KR";
  if (/[\u4e00-\u9fff]/.test(text)) return "zh-CN";
  if (/[A-Za-z]/.test(text)) return "en-US";
  return "auto";
};

export const resolveDefaultTargetLanguage = (
  text: string,
  settings: TranslationAgentSettings,
): Exclude<TranslationLanguage, "auto"> => {
  if (settings.defaultTargetRule === "always-zh") return "zh-CN";
  if (
    settings.defaultTargetRule === "last-used" &&
    settings.lastTargetLanguage
  ) {
    return settings.lastTargetLanguage;
  }
  return detectSourceLanguage(text) === "zh-CN" ? "en-US" : "zh-CN";
};
