export type AiProviderType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openai-compatible";

export interface AiProviderCapabilities {
  text: boolean;
  image: boolean;
  vision?: boolean;
}

export interface AiProviderModelConfig {
  id: string;
  name?: string;
  enabled: boolean;
  contextWindow?: string;
}

export interface AiProviderConfig {
  id: string;
  name: string;
  type: AiProviderType;
  baseUrl: string;
  enabled: boolean;
  textModels: string[];
  imageModels: string[];
  fetchedModels?: AiProviderModelConfig[];
  capabilities: AiProviderCapabilities;
  isCustom?: boolean;
}

export interface AiModelSettings {
  defaultTextProviderId: string;
  defaultTextModel: string;
  defaultImageProviderId: string;
  defaultImageModel: string;
  providers: AiProviderConfig[];
}
