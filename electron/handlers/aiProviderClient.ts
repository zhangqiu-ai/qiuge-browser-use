import { safeStorage } from "electron";
import config from "../../config";
import { appStore } from "../stores";

export type AiProviderType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openai-compatible";

export interface AiProviderConfig {
  id: string;
  name: string;
  type: AiProviderType;
  baseUrl: string;
  enabled: boolean;
  capabilities?: {
    text?: boolean;
    image?: boolean;
  };
}

export interface AiInputAttachment {
  mimeType: string;
  data: string;
  fileName?: string;
}

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
  attachments?: AiInputAttachment[];
}

export interface AiTextRequest {
  provider: AiProviderConfig;
  model: string;
  messages: AiChatMessage[];
}

interface SecretRecord {
  encrypted: string;
  updatedAt: string;
  preview?: string;
}

const getSecretStore = (): Record<string, SecretRecord> =>
  (appStore.get(config.appStoreKeys.aiProviderSecrets, {}) || {}) as Record<
    string,
    SecretRecord
  >;

const getActiveProfileId = (): string =>
  String(appStore.get(config.appStoreKeys.activeServerProfileId, "default"));

const getSecretStorageKey = (providerId: string): string =>
  `${getActiveProfileId()}:${providerId}`;

export const requireProviderApiKey = (providerId: string): string => {
  const key = getSecretStorageKey(providerId);
  const record = getSecretStore()[key];
  if (!record) {
    throw new Error("API Key 未设置");
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("当前系统不支持安全密钥解密");
  }
  return safeStorage.decryptString(Buffer.from(record.encrypted, "base64"));
};

export const normalizeBaseUrl = (baseUrl: string): string =>
  baseUrl.replace(/\/+$/, "");

export const resolveProviderEndpoint = (
  provider: AiProviderConfig,
  path: string,
): string => `${normalizeBaseUrl(provider.baseUrl)}${path}`;

export const assertProviderOk = async (response: Response) => {
  if (response.ok) return;
  let detail = response.statusText;
  try {
    const body = await response.json();
    detail = body?.error?.message || body?.message || detail;
  } catch {
    try {
      detail = await response.text();
    } catch {
      // ignore
    }
  }
  throw new Error(detail || `Provider request failed: ${response.status}`);
};

export const parseSseChunks = async (
  response: Response,
  onEvent: (eventName: string, data: any) => void,
) => {
  if (!response.body) {
    throw new Error("Provider did not return a stream");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  let doneReading = false;
  while (!doneReading) {
    const { value, done } = await reader.read();
    if (done) {
      doneReading = true;
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split(/\n\n/);
    buffer = chunks.pop() || "";

    for (const chunk of chunks) {
      const lines = chunk.split(/\n/);
      const eventName =
        lines
          .find((line) => line.startsWith("event:"))
          ?.replace(/^event:\s*/, "")
          .trim() || "message";
      const dataText = lines
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.replace(/^data:\s*/, ""))
        .join("\n")
        .trim();

      if (!dataText || dataText === "[DONE]") continue;
      try {
        onEvent(eventName, JSON.parse(dataText));
      } catch {
        onEvent(eventName, dataText);
      }
    }
  }
};

const normalizeAttachmentData = (data: string): string => {
  const commaIndex = data.indexOf(",");
  return commaIndex >= 0 ? data.slice(commaIndex + 1) : data;
};

const toAttachmentDataUrl = (attachment: AiInputAttachment): string => {
  const data = normalizeAttachmentData(attachment.data);
  return `data:${attachment.mimeType};base64,${data}`;
};

const createOpenAiInput = (messages: AiChatMessage[]) =>
  messages.map((message) => {
    const attachments = (message.attachments || []).filter((attachment) =>
      attachment.mimeType.startsWith("image/"),
    );
    if (message.role !== "user" || attachments.length === 0) {
      return { role: message.role, content: message.content };
    }
    return {
      role: message.role,
      content: [
        ...(message.content
          ? [{ type: "input_text", text: message.content }]
          : []),
        ...attachments.map((attachment) => ({
          type: "input_image",
          image_url: toAttachmentDataUrl(attachment),
        })),
      ],
    };
  });

const createChatCompletionsMessages = (messages: AiChatMessage[]) =>
  messages.map((message) => {
    const attachments = (message.attachments || []).filter((attachment) =>
      attachment.mimeType.startsWith("image/"),
    );
    if (message.role !== "user" || attachments.length === 0) {
      return { role: message.role, content: message.content };
    }
    return {
      role: message.role,
      content: [
        ...(message.content ? [{ type: "text", text: message.content }] : []),
        ...attachments.map((attachment) => ({
          type: "image_url",
          image_url: { url: toAttachmentDataUrl(attachment) },
        })),
      ],
    };
  });

const streamOpenAiResponses = async (
  request: AiTextRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const response = await fetch(
    resolveProviderEndpoint(request.provider, "/responses"),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        input: createOpenAiInput(request.messages),
        stream: true,
      }),
      signal,
    },
  );
  await assertProviderOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const delta = data?.delta || data?.text;
    if (
      data?.type === "response.output_text.delta" &&
      typeof delta === "string"
    ) {
      onDelta(delta);
    }
  });
};

const streamOpenAiCompatible = async (
  request: AiTextRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const response = await fetch(
    resolveProviderEndpoint(request.provider, "/chat/completions"),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        messages: createChatCompletionsMessages(request.messages),
        stream: true,
        temperature: 0.1,
      }),
      signal,
    },
  );
  await assertProviderOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const delta = data?.choices?.[0]?.delta?.content;
    if (typeof delta === "string") {
      onDelta(delta);
    }
  });
};

const streamAnthropic = async (
  request: AiTextRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const system = request.messages.find((message) => message.role === "system");
  const messages = request.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content,
    }));
  const response = await fetch(
    resolveProviderEndpoint(request.provider, "/messages"),
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        system: system?.content,
        messages,
        max_tokens: 4096,
        stream: true,
        temperature: 0.1,
      }),
      signal,
    },
  );
  await assertProviderOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const delta = data?.delta?.text;
    if (data?.type === "content_block_delta" && typeof delta === "string") {
      onDelta(delta);
    }
  });
};

const streamGemini = async (
  request: AiTextRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const contents = request.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content || "" }],
    }));
  const system = request.messages.find((message) => message.role === "system");
  const response = await fetch(
    `${resolveProviderEndpoint(
      request.provider,
      `/models/${encodeURIComponent(request.model)}:streamGenerateContent`,
    )}?alt=sse`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents,
        system_instruction: system
          ? { parts: [{ text: system.content }] }
          : undefined,
        generationConfig: { temperature: 0.1 },
      }),
      signal,
    },
  );
  await assertProviderOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text === "string") {
      onDelta(text);
    }
  });
};

export const streamProviderText = async (
  request: AiTextRequest,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const apiKey = requireProviderApiKey(request.provider.id);
  if (request.provider.type === "openai") {
    await streamOpenAiResponses(request, apiKey, signal, onDelta);
    return;
  }
  if (request.provider.type === "anthropic") {
    await streamAnthropic(request, apiKey, signal, onDelta);
    return;
  }
  if (request.provider.type === "gemini") {
    await streamGemini(request, apiKey, signal, onDelta);
    return;
  }
  await streamOpenAiCompatible(request, apiKey, signal, onDelta);
};
