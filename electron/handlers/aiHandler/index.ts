import { BrowserWindow, safeStorage } from "electron";
import config from "../../../config";
import { appStore } from "../../stores";

type AiProviderType = "openai" | "anthropic" | "gemini" | "openai-compatible";

interface AiProviderConfig {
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

interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface AiStreamRequest {
  streamId: string;
  provider: AiProviderConfig;
  model: string;
  imageModel?: string;
  mode: "chat" | "image";
  prompt: string;
  messages: AiChatMessage[];
}

interface SecretRecord {
  encrypted: string;
  updatedAt: string;
}

const streamControllers = new Map<string, AbortController>();
const { aiKeys } = config.ipcKeys;

const getSecretStore = (): Record<string, SecretRecord> =>
  (appStore.get(config.appStoreKeys.aiProviderSecrets, {}) || {}) as Record<
    string,
    SecretRecord
  >;

const getActiveProfileId = (): string =>
  String(appStore.get(config.appStoreKeys.activeServerProfileId, "default"));

const getSecretStorageKey = (providerId: string): string =>
  `${getActiveProfileId()}:${providerId}`;

const normalizeBaseUrl = (baseUrl: string): string =>
  baseUrl.replace(/\/+$/, "");

const resolveEndpoint = (provider: AiProviderConfig, path: string): string =>
  `${normalizeBaseUrl(provider.baseUrl)}${path}`;

const requireApiKey = (providerId: string): string => {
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

const sendStreamEvent = (
  mainWindow: BrowserWindow,
  streamId: string,
  event: Record<string, any>,
) => {
  mainWindow.webContents.send(aiKeys.streamEvent, { streamId, event });
};

const parseSseChunks = async (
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

const assertOk = async (response: Response) => {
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

const createOpenAiInput = (messages: AiChatMessage[]) =>
  messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));

const streamOpenAiResponses = async (
  request: AiStreamRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const response = await fetch(
    resolveEndpoint(request.provider, "/responses"),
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
  await assertOk(response);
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
  request: AiStreamRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const response = await fetch(
    resolveEndpoint(request.provider, "/chat/completions"),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        stream: true,
      }),
      signal,
    },
  );
  await assertOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const delta = data?.choices?.[0]?.delta?.content;
    if (typeof delta === "string") {
      onDelta(delta);
    }
  });
};

const streamAnthropic = async (
  request: AiStreamRequest,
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
  const response = await fetch(resolveEndpoint(request.provider, "/messages"), {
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
    }),
    signal,
  });
  await assertOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const delta = data?.delta?.text;
    if (data?.type === "content_block_delta" && typeof delta === "string") {
      onDelta(delta);
    }
  });
};

const streamGemini = async (
  request: AiStreamRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  const contents = request.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));
  const system = request.messages.find((message) => message.role === "system");
  const response = await fetch(
    `${resolveEndpoint(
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
      }),
      signal,
    },
  );
  await assertOk(response);
  await parseSseChunks(response, (_eventName, data) => {
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text === "string") {
      onDelta(text);
    }
  });
};

const generateOpenAiImage = async (
  request: AiStreamRequest,
  apiKey: string,
  signal: AbortSignal,
) => {
  const imageModel = request.imageModel || request.model;
  const response = await fetch(
    resolveEndpoint(request.provider, "/images/generations"),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: imageModel,
        prompt: request.prompt,
        size: "1024x1024",
        n: 1,
      }),
      signal,
    },
  );
  await assertOk(response);
  const data = await response.json();
  const image = data?.data?.[0];
  const b64 = image?.b64_json || image?.base64 || image?.image_base64;
  if (typeof b64 === "string") {
    return {
      type: "image_final",
      imageBase64: b64,
      mimeType: "image/png",
      revisedPrompt: image?.revised_prompt,
    };
  }
  if (typeof image?.url === "string") {
    return {
      type: "image_final",
      imageUrl: image.url,
      mimeType: "image/png",
      revisedPrompt: image?.revised_prompt,
    };
  }
  throw new Error("Provider did not return an image");
};

const runTextStream = async (
  request: AiStreamRequest,
  apiKey: string,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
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

export const aiHandler = {
  saveProviderSecret: async (providerId: string, apiKey: string) => {
    if (!safeStorage.isEncryptionAvailable()) {
      return {
        success: false,
        message: "当前系统不支持安全密钥存储",
      };
    }
    const store = getSecretStore();
    const key = getSecretStorageKey(providerId);
    store[key] = {
      encrypted: safeStorage.encryptString(apiKey).toString("base64"),
      updatedAt: new Date().toISOString(),
    };
    appStore.set(config.appStoreKeys.aiProviderSecrets, store);
    return { success: true, updatedAt: store[key].updatedAt };
  },

  deleteProviderSecret: async (providerId: string) => {
    const store = getSecretStore();
    delete store[getSecretStorageKey(providerId)];
    appStore.set(config.appStoreKeys.aiProviderSecrets, store);
    return { success: true };
  },

  getProviderSecretStatus: async (providerId: string) => {
    const record = getSecretStore()[getSecretStorageKey(providerId)];
    return {
      configured: Boolean(record),
      encrypted: safeStorage.isEncryptionAvailable(),
      updatedAt: record?.updatedAt || null,
    };
  },

  testProvider: async (provider: AiProviderConfig, model: string) => {
    const apiKey = requireApiKey(provider.id);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      let received = "";
      await runTextStream(
        {
          streamId: "test",
          provider,
          model,
          mode: "chat",
          prompt: "ping",
          messages: [{ role: "user", content: "Reply with OK." }],
        },
        apiKey,
        controller.signal,
        (delta) => {
          received += delta;
        },
      );
      return { success: true, sample: received.trim().slice(0, 80) };
    } finally {
      clearTimeout(timer);
    }
  },

  startStream: async (mainWindow: BrowserWindow, request: AiStreamRequest) => {
    const apiKey = requireApiKey(request.provider.id);
    const controller = new AbortController();
    streamControllers.set(request.streamId, controller);

    void (async () => {
      try {
        sendStreamEvent(mainWindow, request.streamId, { type: "started" });
        if (request.mode === "image") {
          if (!request.provider.capabilities?.image) {
            throw new Error("当前 Provider 不支持图片生成");
          }
          const event = await generateOpenAiImage(
            request,
            apiKey,
            controller.signal,
          );
          sendStreamEvent(mainWindow, request.streamId, event);
        } else {
          await runTextStream(request, apiKey, controller.signal, (delta) => {
            sendStreamEvent(mainWindow, request.streamId, {
              type: "text_delta",
              delta,
            });
          });
        }
        sendStreamEvent(mainWindow, request.streamId, { type: "done" });
      } catch (error: any) {
        const aborted = controller.signal.aborted;
        sendStreamEvent(mainWindow, request.streamId, {
          type: aborted ? "cancelled" : "error",
          message: aborted
            ? "cancelled"
            : error?.message || "AI request failed",
        });
      } finally {
        streamControllers.delete(request.streamId);
      }
    })();

    return { success: true };
  },

  cancelStream: async (streamId: string) => {
    const controller = streamControllers.get(streamId);
    if (controller) {
      controller.abort();
      streamControllers.delete(streamId);
    }
    return { success: true };
  },
};
