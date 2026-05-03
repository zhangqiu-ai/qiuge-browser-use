import type {
  AiChatMessage,
  AiInputAttachment,
  AiProviderConfig,
  AiStreamEvent,
} from "../../../shared/ai";
import { parseSseChunks } from "../streaming";

export interface AiTextRequest {
  provider: AiProviderConfig;
  model: string;
  messages: AiChatMessage[];
}

export interface AiImageRequest {
  provider: AiProviderConfig;
  model: string;
  imageModel?: string;
  prompt: string;
}

export interface ProviderModelInfo {
  id: string;
  name?: string;
}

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
      return {
        role: message.role,
        content: message.content,
      };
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
      return {
        role: message.role,
        content: message.content,
      };
    }

    return {
      role: message.role,
      content: [
        ...(message.content ? [{ type: "text", text: message.content }] : []),
        ...attachments.map((attachment) => ({
          type: "image_url",
          image_url: {
            url: toAttachmentDataUrl(attachment),
          },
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
    .map((message) => {
      const attachments = (message.attachments || []).filter((attachment) =>
        attachment.mimeType.startsWith("image/"),
      );

      if (message.role === "assistant" || attachments.length === 0) {
        return {
          role: message.role === "assistant" ? "assistant" : "user",
          content: message.content,
        };
      }

      return {
        role: "user",
        content: [
          ...(message.content ? [{ type: "text", text: message.content }] : []),
          ...attachments.map((attachment) => ({
            type: "image",
            source: {
              type: "base64",
              media_type: attachment.mimeType,
              data: normalizeAttachmentData(attachment.data),
            },
          })),
        ],
      };
    });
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
    .map((message) => {
      const attachments = (message.attachments || []).filter((attachment) =>
        attachment.mimeType.startsWith("image/"),
      );
      const parts = [
        ...(message.content ? [{ text: message.content }] : []),
        ...attachments.map((attachment) => ({
          inline_data: {
            mime_type: attachment.mimeType,
            data: normalizeAttachmentData(attachment.data),
          },
        })),
      ];

      return {
        role: message.role === "assistant" ? "model" : "user",
        parts: parts.length ? parts : [{ text: "" }],
      };
    });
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

export const generateProviderImage = async (
  request: AiImageRequest,
  apiKey: string,
  signal: AbortSignal,
): Promise<AiStreamEvent> => {
  const imageModel = request.imageModel || request.model;
  const response = await fetch(
    resolveProviderEndpoint(request.provider, "/images/generations"),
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
        quality: "auto",
        output_format: "png",
        n: 1,
      }),
      signal,
    },
  );
  await assertProviderOk(response);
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
    const imageResponse = await fetch(image.url, { signal });
    await assertProviderOk(imageResponse);
    const mimeType =
      imageResponse.headers.get("content-type")?.split(";")[0] || "image/png";
    const buffer = Buffer.from(await imageResponse.arrayBuffer());
    return {
      type: "image_final",
      imageBase64: buffer.toString("base64"),
      mimeType,
      revisedPrompt: image?.revised_prompt,
    };
  }
  throw new Error("Provider did not return an image");
};

const normalizeProviderModels = (body: any): ProviderModelInfo[] => {
  const source = Array.isArray(body?.data)
    ? body.data
    : Array.isArray(body?.models)
      ? body.models
      : [];
  const seen = new Set<string>();

  return source
    .map((item: any) => {
      const rawId =
        typeof item === "string"
          ? item
          : item?.id || item?.name || item?.model || item?.model_name;
      const id =
        typeof rawId === "string" ? rawId.replace(/^models\//, "").trim() : "";
      if (!id || seen.has(id)) return null;
      seen.add(id);
      return {
        id,
        name: typeof item?.display_name === "string" ? item.display_name : id,
      };
    })
    .filter(Boolean) as ProviderModelInfo[];
};

const fetchOpenAiCompatibleModels = async (
  provider: AiProviderConfig,
  apiKey: string,
  signal: AbortSignal,
) => {
  const response = await fetch(resolveProviderEndpoint(provider, "/models"), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal,
  });
  await assertProviderOk(response);
  return normalizeProviderModels(await response.json());
};

const fetchGeminiModels = async (
  provider: AiProviderConfig,
  apiKey: string,
  signal: AbortSignal,
) => {
  const endpoint = new URL(resolveProviderEndpoint(provider, "/models"));
  endpoint.searchParams.set("key", apiKey);
  const response = await fetch(endpoint.toString(), {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
    signal,
  });
  await assertProviderOk(response);
  return normalizeProviderModels(await response.json());
};

export const fetchProviderModels = async (
  provider: AiProviderConfig,
  apiKey: string,
  signal: AbortSignal,
) =>
  provider.type === "gemini"
    ? await fetchGeminiModels(provider, apiKey, signal)
    : await fetchOpenAiCompatibleModels(provider, apiKey, signal);
