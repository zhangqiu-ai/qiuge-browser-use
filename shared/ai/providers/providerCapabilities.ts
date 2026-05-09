import type { AiProviderConfig } from "../contracts";

export const supportsAiProviderMode = (
  provider: AiProviderConfig,
  mode: "text" | "image",
): boolean =>
  mode === "image"
    ? Boolean(provider.capabilities.image)
    : Boolean(provider.capabilities.text);
