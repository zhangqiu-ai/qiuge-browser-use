import type {
  AiChatMessage,
  AiInputAttachment,
  AiProviderConfig,
  AiStreamEvent,
} from "../../contracts";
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
  attachments?: AiInputAttachment[];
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
  const detail = await readProviderErrorDetail(response);
  throw new Error(detail || `Provider request failed: ${response.status}`);
};

const readProviderErrorDetail = async (response: Response) => {
  let detail = response.statusText;
  try {
    const body = (await response.json()) as Record<string, any>;
    detail = body?.error?.message || body?.message || detail;
  } catch {
    try {
      detail = await response.text();
    } catch {
      // ignore
    }
  }
  return detail;
};

const isAbortError = (error: unknown) => {
  const item = error as { name?: string; message?: string };
  return item?.name === "AbortError" || item?.message === "cancelled";
};

const getErrorDetail = (error: unknown) => {
  const item = error as {
    message?: string;
    cause?: { code?: string; message?: string };
  };
  const cause = item?.cause;
  if (cause?.code && cause?.message) {
    return `${item.message || "request failed"} (${cause.code}: ${cause.message})`;
  }
  return item?.message || "request failed";
};

const isRetryableFetchError = (error: unknown) => {
  if (isAbortError(error)) return false;
  const item = error as {
    message?: string;
    cause?: { code?: string };
  };
  const code = item?.cause?.code || "";
  return (
    /fetch failed|network|socket|timeout/i.test(item?.message || "") ||
    [
      "ECONNRESET",
      "ECONNREFUSED",
      "ENOTFOUND",
      "ETIMEDOUT",
      "UND_ERR_SOCKET",
      "UND_ERR_CONNECT_TIMEOUT",
      "UND_ERR_HEADERS_TIMEOUT",
      "UND_ERR_BODY_TIMEOUT",
    ].includes(code)
  );
};

const isRetryableStatus = (status: number) =>
  status === 408 ||
  status === 429 ||
  status === 500 ||
  status === 502 ||
  status === 503 ||
  status === 504;

const delay = async (ms: number, signal: AbortSignal) =>
  await new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("cancelled"));
      return;
    }
    const timerRef: { current?: ReturnType<typeof setTimeout> } = {};
    const onAbort = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      reject(new Error("cancelled"));
    };
    timerRef.current = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });

const fetchWithRetry = async (
  input: string,
  init: RequestInit & { signal: AbortSignal },
  context: string,
  maxAttempts = 3,
) => {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(input, init);
      if (
        !response.ok &&
        isRetryableStatus(response.status) &&
        attempt < maxAttempts
      ) {
        lastError = new Error(await readProviderErrorDetail(response));
        await delay(1000 * attempt, init.signal);
        continue;
      }
      return response;
    } catch (error) {
      if (isAbortError(error) || !isRetryableFetchError(error)) {
        throw error;
      }
      lastError = error;
      if (attempt >= maxAttempts) break;
      await delay(1000 * attempt, init.signal);
    }
  }

  throw new Error(`${context}失败：${getErrorDetail(lastError)}`);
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

const shouldRequestBase64Image = (
  provider: AiProviderConfig,
  imageModel: string,
) => provider.type === "openai-compatible" || /dall[-_ ]?e/i.test(imageModel);

const shouldRetryWithoutResponseFormat = (status: number, detail: string) =>
  status === 400 &&
  /response_format|unsupported|not supported|unknown parameter|unrecognized/i.test(
    detail,
  );

const createImageGenerationBody = (
  request: AiImageRequest,
  imageModel: string,
  requestBase64: boolean,
) => ({
  model: imageModel,
  prompt: request.prompt,
  size: "1024x1024",
  quality: "auto",
  output_format: "png",
  ...(requestBase64 ? { response_format: "b64_json" } : {}),
  n: 1,
});

const createImageEditFormData = (
  request: AiImageRequest,
  imageModel: string,
  requestBase64: boolean,
) => {
  const formData = new FormData();
  formData.append("model", imageModel);
  formData.append("prompt", request.prompt);
  formData.append("size", "1024x1024");
  formData.append("quality", "auto");
  formData.append("output_format", "png");
  if (requestBase64) {
    formData.append("response_format", "b64_json");
  }

  (request.attachments || []).slice(0, 16).forEach((attachment, index) => {
    const buffer = Buffer.from(
      normalizeAttachmentData(attachment.data),
      "base64",
    );
    const blob = new Blob([buffer], {
      type: attachment.mimeType || "image/png",
    });
    formData.append(
      "image[]",
      blob,
      attachment.fileName || `input-image-${index + 1}.png`,
    );
  });

  return formData;
};

const parseImageDataUrl = (value: string) => {
  const match = value.match(/^data:([^;,]+);base64,(.+)$/);
  if (!match) return null;
  return {
    mimeType: match[1] || "image/png",
    imageBase64: match[2],
  };
};

const findImageCandidate = (body: any): any => {
  const candidates = [
    ...(Array.isArray(body?.data) ? body.data : []),
    ...(Array.isArray(body?.images) ? body.images : []),
    ...(Array.isArray(body?.result?.images) ? body.result.images : []),
    ...(Array.isArray(body?.data?.result?.images)
      ? body.data.result.images
      : []),
    body?.image,
    body?.result?.image,
    body?.data?.image,
  ].filter(Boolean);

  return (
    candidates.find((item) => {
      const url = Array.isArray(item?.url) ? item.url[0] : item?.url;
      return (
        item?.b64_json ||
        item?.base64 ||
        item?.image_base64 ||
        item?.image_url ||
        url
      );
    }) || null
  );
};

const findImageTaskId = (body: any): string | null => {
  const candidate =
    body?.task_id ||
    body?.data?.task_id ||
    body?.data?.id ||
    body?.result?.task_id ||
    body?.id ||
    (Array.isArray(body?.data)
      ? body.data.find((item: any) => item?.task_id || item?.id)
      : null);
  const taskId =
    typeof candidate === "string"
      ? candidate
      : candidate?.task_id || candidate?.id;
  if (typeof taskId !== "string" || !taskId.trim()) return null;

  const status = String(candidate?.status || body?.status || "").toLowerCase();
  if (status && !/(submitted|queued|pending|processing|running)/.test(status)) {
    return null;
  }
  return taskId.trim();
};

const resolveImageUrl = (provider: AiProviderConfig, imageUrl: string) =>
  new URL(imageUrl, `${normalizeBaseUrl(provider.baseUrl)}/`).toString();

const shouldAuthorizeImageDownload = (
  provider: AiProviderConfig,
  imageUrl: string,
) => {
  try {
    return (
      new URL(imageUrl).origin ===
      new URL(normalizeBaseUrl(provider.baseUrl)).origin
    );
  } catch {
    return false;
  }
};

const imageCandidateToEvent = async (
  provider: AiProviderConfig,
  image: any,
  apiKey: string,
  signal: AbortSignal,
): Promise<AiStreamEvent | null> => {
  const rawBase64 = image?.b64_json || image?.base64 || image?.image_base64;
  if (typeof rawBase64 === "string") {
    const dataUrl = parseImageDataUrl(rawBase64);
    return {
      type: "image_final",
      imageBase64: dataUrl?.imageBase64 || rawBase64,
      mimeType: dataUrl?.mimeType || image?.mime_type || "image/png",
      revisedPrompt: image?.revised_prompt,
    };
  }

  const rawUrl = Array.isArray(image?.url) ? image.url[0] : image?.url;
  const imageUrl = rawUrl || image?.image_url || image?.output_url;
  if (typeof imageUrl !== "string") return null;

  const dataUrl = parseImageDataUrl(imageUrl);
  if (dataUrl) {
    return {
      type: "image_final",
      imageBase64: dataUrl.imageBase64,
      mimeType: dataUrl.mimeType,
      revisedPrompt: image?.revised_prompt,
    };
  }

  const downloadUrl = resolveImageUrl(provider, imageUrl);
  const headers: Record<string, string> = {};
  if (shouldAuthorizeImageDownload(provider, downloadUrl)) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const imageResponse = await fetchWithRetry(
    downloadUrl,
    { method: "GET", headers, signal },
    "图片下载",
  );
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
};

const pollImageTask = async (
  provider: AiProviderConfig,
  taskId: string,
  apiKey: string,
  signal: AbortSignal,
) => {
  await delay(5000, signal);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await fetchWithRetry(
      resolveProviderEndpoint(provider, `/tasks/${encodeURIComponent(taskId)}`),
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal,
      },
      "图片任务查询",
    );
    await assertProviderOk(response);
    const body = (await response.json()) as Record<string, any>;
    const image = findImageCandidate(body);
    if (image) return image;

    const status = String(
      body?.data?.status || body?.status || "",
    ).toLowerCase();
    if (/(failed|error|cancelled|canceled)/.test(status)) {
      throw new Error(
        body?.data?.error?.message ||
          body?.error?.message ||
          body?.message ||
          "图片生成任务失败",
      );
    }
    await delay(3000, signal);
  }
  throw new Error("图片生成任务超时");
};

export const generateProviderImage = async (
  request: AiImageRequest,
  apiKey: string,
  signal: AbortSignal,
): Promise<AiStreamEvent> => {
  const imageModel = request.imageModel || request.model;
  const attachments = (request.attachments || []).filter((attachment) =>
    attachment.mimeType.startsWith("image/"),
  );
  const isEditRequest = attachments.length > 0;
  const endpoint = resolveProviderEndpoint(
    request.provider,
    isEditRequest ? "/images/edits" : "/images/generations",
  );
  const createRequest = async (requestBase64: boolean) =>
    await fetchWithRetry(
      endpoint,
      isEditRequest
        ? {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
            body: createImageEditFormData(
              { ...request, attachments },
              imageModel,
              requestBase64,
            ),
            signal,
          }
        : {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(
              createImageGenerationBody(request, imageModel, requestBase64),
            ),
            signal,
          },
      "图片生成请求",
      1,
    );

  let requestedBase64 = shouldRequestBase64Image(request.provider, imageModel);
  let response = await createRequest(requestedBase64);
  if (!response.ok && requestedBase64) {
    const detail = await readProviderErrorDetail(response);
    if (shouldRetryWithoutResponseFormat(response.status, detail)) {
      requestedBase64 = false;
      response = await createRequest(false);
    } else {
      throw new Error(detail || `Provider request failed: ${response.status}`);
    }
  }
  await assertProviderOk(response);
  const data = await response.json();
  let image = findImageCandidate(data);
  if (!image) {
    const taskId = findImageTaskId(data);
    if (taskId) {
      image = await pollImageTask(request.provider, taskId, apiKey, signal);
    }
  }

  const event = image
    ? await imageCandidateToEvent(request.provider, image, apiKey, signal)
    : null;
  if (event) return event;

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
