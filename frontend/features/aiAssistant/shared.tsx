/* eslint-disable react-refresh/only-export-components */
import MarkdownIt from "markdown-it";
import { useMemo, type ReactNode } from "react";

import { aiApi } from "../../api";
import { getEnvironment } from "../../common/utils";
import { AiProviderIcon } from "../../components/AiProviderIcon";
import { DEFAULT_AI_MODEL_SETTINGS } from "../../config/aiProviders";
import type {
  AiAsset,
  AiGenerationMode,
  AiInputAttachment,
  AiMessage,
  AiMessageRole,
  AiModelSettings,
  AiProviderConfig,
} from "../../types";

export const AI_ASSISTANT_ATTACHMENT_MAX_COUNT = 4;
export const AI_ASSISTANT_ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;
export const AI_MODEL_SETTINGS_UPDATED_EVENT = "ai-model-settings-updated";

export const SYSTEM_PROMPT =
  "You are QiuGe Helper's AI assistant. Answer clearly and help the user finish work inside the desktop app.";

export type AiMessageQuote = {
  messageId: string;
  role: Extract<AiMessageRole, "user" | "assistant">;
  content: string;
};

export type PendingImageAttachment = {
  id: string;
  file: File;
  fileName: string;
  mimeType: string;
  size: number;
  previewUrl: string;
  source: "picker" | "clipboard" | "asset" | "editor";
  originKey?: string;
};

export type AiImageViewerItem = {
  key: string;
  src: string;
  alt: string;
  fileName: string;
  mimeType: string;
  source: "asset" | "pending";
  messageId?: string;
  assetId?: string;
  pendingAttachmentId?: string;
};

const aiMarkdownRenderer = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true,
});

aiMarkdownRenderer.renderer.rules.link_open = (
  tokens,
  index,
  options,
  _env,
  self,
) => {
  const token = tokens[index];
  token.attrSet("target", "_blank");
  token.attrJoin("rel", "noopener noreferrer");
  return self.renderToken(tokens, index, options);
};

export const AiAssistantMarkdown = ({ content }: { content: string }) => {
  const renderedContent = useMemo(
    () => aiMarkdownRenderer.render(content),
    [content],
  );

  return (
    <div
      className="ai-assistant-message__markdown"
      dangerouslySetInnerHTML={{ __html: renderedContent }}
    />
  );
};

export const mergeAiSettings = (
  value?: Partial<AiModelSettings>,
): AiModelSettings => {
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
      ...DEFAULT_AI_MODEL_SETTINGS.providers.map((provider) => {
        const override = overrides.get(provider.id);
        return {
          ...provider,
          ...(override || {}),
          capabilities: {
            ...provider.capabilities,
          },
        };
      }),
      ...customProviders,
    ],
  };
};

export const getStoredAuthToken = (): string => {
  try {
    const raw = localStorage.getItem("auth-storage");
    return raw ? JSON.parse(raw)?.state?.token || "" : "";
  } catch {
    return "";
  }
};

export const getAiAssetUrl = (asset: AiAsset): string => {
  const token = getStoredAuthToken();
  const relativeUrl = aiApi.getAssetUrl(asset.id, token);
  const base = (getEnvironment.getUrl() || "").replace(/\/$/, "");
  return `${base}${relativeUrl}`;
};

export const getQuoteSnippet = (content: string, maxLength = 48) => {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength)}...`;
};

export const getMessageQuote = (message: AiMessage): AiMessageQuote | null => {
  const rawQuote = message.metadata?.quote;
  if (!rawQuote || typeof rawQuote !== "object") return null;

  const quote = rawQuote as Partial<AiMessageQuote>;
  if (!quote.content || typeof quote.content !== "string") return null;

  return {
    messageId:
      typeof quote.messageId === "string" ? quote.messageId : message.id,
    role: quote.role === "user" ? "user" : "assistant",
    content: quote.content,
  };
};

export const createMessageQuote = (
  message: AiMessage,
  content: string,
): AiMessageQuote => ({
  messageId: message.id,
  role: message.role === "user" ? "user" : "assistant",
  content,
});

export const buildPromptWithQuote = (
  content: string,
  quote?: AiMessageQuote | null,
) =>
  quote ? `引用内容：\n${quote.content}\n\n用户消息：\n${content}` : content;

export const toStreamMessage = (message: AiMessage) => ({
  role: message.role,
  content: buildPromptWithQuote(message.content, getMessageQuote(message)),
});

export const fileToBase64Data = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const commaIndex = value.indexOf(",");
      resolve(commaIndex >= 0 ? value.slice(commaIndex + 1) : value);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export const blobToBase64Data = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const commaIndex = value.indexOf(",");
      resolve(commaIndex >= 0 ? value.slice(commaIndex + 1) : value);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export const getImageExtension = (mimeType: string) => {
  const extension = mimeType.split("/")[1]?.split("+")[0];
  return extension || "png";
};

export const createAttachmentId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `attachment-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const createAssistantStreamId = (prefix = "ai") =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const formatAttachmentSize = (bytes: number) => {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export const isImageGenerationPrompt = (prompt: string): boolean => {
  const normalized = prompt.trim().toLowerCase();
  if (!normalized) return false;

  const generationIntent =
    /(生成|创建|制作|绘制|画出|画一|做一张|出一张|来一张|设计一张|文生图|generate|create|draw|illustrate|render|make|design)/i.test(
      normalized,
    );
  const directVisualIntent =
    /(绘制|画出|画一|画个|帮我画|文生图|draw|illustrate|render)/i.test(
      normalized,
    );
  const visualQuantity = /(一张|一幅|张图|幅图|an image|a picture)/i.test(
    normalized,
  );
  const imageSubject =
    /(图片|图像|插画|海报|头像|壁纸|封面|照片|图标|logo|表情包|image|picture|illustration|poster|avatar|wallpaper|cover|photo|icon|meme)/i.test(
      normalized,
    );

  return (
    directVisualIntent || (generationIntent && (imageSubject || visualQuantity))
  );
};

export const isImageEditPrompt = (prompt: string): boolean => {
  const normalized = prompt.trim().toLowerCase();
  if (!normalized) return false;

  const editIntent =
    /(编辑|修改|改成|改为|换成|替换|添加|加上|加入|放入|放到|移除|删除|去掉|抹掉|擦除|保留|重绘|重做|扩图|补全|修复|增强|美化|上色|换背景|inpaint|edit|modify|change|replace|add|insert|remove|delete|erase|retouch|redraw|recreate|extend|outpaint|enhance)/i.test(
      normalized,
    );
  const imageReference =
    /(图片|图像|照片|画面|原图|这张|该图|这个|这里|那里|此处|图里|图中|箭头|标记|位置|区域|背景|人物|主体|她|它|image|picture|photo|original|reference|arrow|marked|area|background|subject|this|there|here)/i.test(
      normalized,
    );
  const visualEditTarget =
    /(颜色|色彩|换色|材质|磨砂|透明|背景|人物|主体|衣服|服装|上衣|裤子|裙子|鞋子|包|手机壳|壳|产品|商品|logo|图案|文字|表情|发型|头发|脸|眼睛|皮肤|color|colour|material|matte|transparent|clothes|shirt|dress|shoes|phone case|case|product|pattern|text|hair|face|eyes|skin)/i.test(
      normalized,
    );

  return editIntent && (imageReference || visualEditTarget);
};

export const isImageUnderstandingPrompt = (prompt: string): boolean => {
  const normalized = prompt.trim().toLowerCase();
  if (!normalized) return false;

  return /(描述|说明|分析|识别|判断|评价|解释|总结|提取|翻译|读出|看一下|这是什么|caption|describe|analyze|identify|explain|summarize|extract|ocr|translate|what is)/i.test(
    normalized,
  );
};

const uniqueModels = (models: string[]) =>
  Array.from(new Set(models.map((model) => model.trim()).filter(Boolean)));

export const isImageModelId = (model: string) =>
  /(image|dall[-_ ]?e|flux|stable|midjourney|ideogram|recraft|sd[-_]?|wan[-_]?)/i.test(
    model,
  );

export const isVisionModelId = (model: string) =>
  /(vision|multimodal|omni|gpt-4o|gpt-4\.1|gpt-5|claude|gemini|qwen[-_ ]?vl|glm[-_ ]?4v|pixtral|llava)/i.test(
    model,
  );

export const getModelsForMode = (
  provider: AiProviderConfig,
  targetMode: AiGenerationMode,
) => {
  const fetchedModels = (provider.fetchedModels || [])
    .filter((model) => model.enabled !== false)
    .map((model) => model.id);

  if (targetMode === "image") {
    const fetchedImageModels = fetchedModels.filter(isImageModelId);
    return uniqueModels(
      fetchedImageModels.length > 0
        ? [...fetchedImageModels, ...provider.imageModels]
        : provider.imageModels,
    );
  }

  return uniqueModels(
    provider.fetchedModels?.length
      ? fetchedModels.filter((model) => !isImageModelId(model))
      : provider.textModels,
  );
};

export const getModelsForVisionChat = (provider: AiProviderConfig) => {
  const textModels = getModelsForMode(provider, "chat");
  if (provider.capabilities.vision) return textModels;
  return textModels.filter(isVisionModelId);
};

export const supportsMode = (
  provider: AiProviderConfig | undefined,
  targetMode: AiGenerationMode,
) =>
  Boolean(
    provider?.enabled &&
      provider.capabilities[targetMode === "image" ? "image" : "text"] &&
      getModelsForMode(provider, targetMode).length > 0,
  );

export const supportsVisionChat = (provider: AiProviderConfig | undefined) =>
  Boolean(
    provider?.enabled &&
      provider.capabilities.text &&
      getModelsForVisionChat(provider).length > 0,
  );

export const dedupeProviders = (
  providers: Array<AiProviderConfig | undefined>,
) => {
  const seen = new Set<string>();
  return providers.filter((provider): provider is AiProviderConfig => {
    if (!provider || seen.has(provider.id)) return false;
    seen.add(provider.id);
    return true;
  });
};

export const renderAiProviderLabel = (provider: AiProviderConfig) => (
  <span className="ai-provider-select-label">
    <AiProviderIcon provider={provider} />
    <span>{provider.name}</span>
  </span>
);

export const renderAiModelLabel = (
  provider: AiProviderConfig,
  model: string,
) => (
  <span className="ai-provider-select-label">
    <AiProviderIcon provider={provider} model={model} />
    <span>{model}</span>
  </span>
);

export const formatMessageTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

export const toInputAttachment = async (
  attachment: PendingImageAttachment,
): Promise<AiInputAttachment> => ({
  mimeType: attachment.mimeType,
  data: await fileToBase64Data(attachment.file),
  fileName: attachment.fileName,
});

export const renderPlainLabel = (
  provider: AiProviderConfig,
  model: string,
): ReactNode => `${provider.name} · ${model}`;
