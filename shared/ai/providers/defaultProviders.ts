import type { AiModelSettings, AiProviderConfig } from "../contracts";

export const DEFAULT_AI_PROVIDERS: AiProviderConfig[] = [
  {
    id: "openai",
    name: "OpenAI",
    type: "openai",
    baseUrl: "https://api.openai.com/v1",
    enabled: false,
    textModels: ["gpt-4.1", "gpt-5.5", "gpt-5.4"],
    imageModels: ["gpt-image-2", "gpt-image-1.5", "gpt-image-1", "dall-e-3"],
    capabilities: { text: true, image: true, vision: true },
  },
  {
    id: "tuzi-openai",
    name: "Tuzi OpenAI",
    type: "openai-compatible",
    baseUrl: "https://api.tu-zi.com/v1",
    enabled: false,
    textModels: ["gpt-5", "gpt-4.1"],
    imageModels: ["gpt-image-2", "gpt-image-1.5", "gpt-image-1", "dall-e-3"],
    capabilities: { text: true, image: true, vision: true },
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    type: "openai-compatible",
    baseUrl: "https://api.deepseek.com/v1",
    enabled: false,
    textModels: ["deepseek-chat", "deepseek-reasoner"],
    imageModels: [],
    capabilities: { text: true, image: false },
  },
  {
    id: "glm",
    name: "GLM",
    type: "openai-compatible",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    enabled: false,
    textModels: ["glm-4.6", "glm-4.5"],
    imageModels: [],
    capabilities: { text: true, image: false },
  },
  {
    id: "qwen",
    name: "Qwen",
    type: "openai-compatible",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    enabled: false,
    textModels: ["qwen-plus", "qwen3-coder-plus"],
    imageModels: ["qwen-image"],
    capabilities: { text: true, image: true },
  },
  {
    id: "minimax",
    name: "MiniMax",
    type: "openai-compatible",
    baseUrl: "https://api.minimax.chat/v1",
    enabled: false,
    textModels: ["MiniMax-M2", "abab6.5s-chat"],
    imageModels: [],
    capabilities: { text: true, image: false },
  },
  {
    id: "kimi",
    name: "Kimi",
    type: "openai-compatible",
    baseUrl: "https://api.moonshot.cn/v1",
    enabled: false,
    textModels: ["kimi-k2-0711-preview", "moonshot-v1-128k"],
    imageModels: [],
    capabilities: { text: true, image: false },
  },
];

export const DEFAULT_AI_MODEL_SETTINGS: AiModelSettings = {
  defaultTextProviderId: "openai",
  defaultTextModel: "gpt-4.1",
  defaultImageProviderId: "tuzi-openai",
  defaultImageModel: "gpt-image-2",
  providers: DEFAULT_AI_PROVIDERS,
};

export const AI_MODEL_SETTINGS_KEY = "ai_model_settings";

export type ManagedProviderCapability = "text" | "image" | "vision";

export interface ManagedProviderCatalogEntry
  extends Pick<
    AiProviderConfig,
    "id" | "name" | "type" | "baseUrl" | "textModels" | "imageModels"
  > {
  capabilities: ManagedProviderCapability[];
}

const toManagedProviderCatalogEntry = (
  provider: AiProviderConfig,
): ManagedProviderCatalogEntry => ({
  id: provider.id,
  name: provider.name,
  type: provider.type,
  baseUrl: provider.baseUrl,
  textModels: provider.textModels,
  imageModels: provider.imageModels,
  capabilities: [
    ...(provider.capabilities.text ? (["text"] as const) : []),
    ...(provider.capabilities.image ? (["image"] as const) : []),
    ...(provider.capabilities.vision ? (["vision"] as const) : []),
  ],
});

export const MANAGED_PROVIDER_CATALOG: ManagedProviderCatalogEntry[] =
  DEFAULT_AI_PROVIDERS.map(toManagedProviderCatalogEntry);

export const MANAGED_PROVIDER_CATALOG_BY_ID: Record<
  string,
  ManagedProviderCatalogEntry
> = Object.fromEntries(
  MANAGED_PROVIDER_CATALOG.map((provider) => [provider.id, provider]),
);

export const MANAGED_PROVIDER_KEY_ENVIRONMENTS = [
  "production",
  "staging",
] as const;

export const MANAGED_PROVIDER_KEY_ROTATION_STATES = [
  "current",
  "warming",
  "retiring",
] as const;

export const getManagedProviderModels = (
  provider: ManagedProviderCatalogEntry,
): string[] => [...provider.textModels, ...provider.imageModels];
