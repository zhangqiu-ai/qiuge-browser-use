import type {
  AiChatMessage,
  AiExecutionRequest,
  AiProviderConfig,
  AiStreamEvent,
  AiStreamRequest,
} from "../../contracts";
import { AI_MANAGED_CLOUD_DISABLED, AiRuntimeError } from "../../contracts";
import {
  fetchProviderModels,
  generateProviderImage,
  streamProviderText,
  type AiTextRequest,
} from "../providers";
import { streamControllerRegistry } from "../streaming";

type SendStreamEvent = (streamId: string, event: AiStreamEvent) => void;

type ApiKeyResolver = (
  providerId: string,
  request?: AiExecutionRequest,
) => string;

interface LocalAiExecutorOptions {
  requireApiKey?: ApiKeyResolver;
}

type LocalAiExecuteOptions = {
  onTextDelta?: (currentText: string, nextChunk: string) => string;
  failureMessage?: string;
};

const withTimeout = async <T>(
  timeoutMs: number,
  action: (signal: AbortSignal) => Promise<T>,
): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await action(controller.signal);
  } finally {
    clearTimeout(timer);
  }
};

const getPromptFromRequest = (request: AiExecutionRequest): string =>
  request.prompt ||
  [...request.messages].reverse().find((message) => message.role === "user")
    ?.content ||
  "";

const getImageAttachmentsFromRequest = (request: AiExecutionRequest) => {
  const directAttachments = (request.attachments || []).filter((attachment) =>
    attachment.mimeType.startsWith("image/"),
  );
  if (directAttachments.length > 0) return directAttachments;

  const latestUserMessage = [...request.messages]
    .reverse()
    .find(
      (message) =>
        message.role === "user" &&
        message.attachments?.some((attachment) =>
          attachment.mimeType.startsWith("image/"),
        ),
    );
  return (latestUserMessage?.attachments || []).filter((attachment) =>
    attachment.mimeType.startsWith("image/"),
  );
};

const legacyStreamToExecutionRequest = (
  request: AiStreamRequest,
): AiExecutionRequest => ({
  streamId: request.streamId,
  mode: "byok-local",
  agentId: request.mode === "image" ? "image-agent" : "chat-agent",
  capability: request.mode === "image" ? "image" : "chat",
  provider: request.provider,
  preferredModel: request.model,
  imageModel: request.imageModel,
  prompt: request.prompt,
  messages: request.messages,
  metadata: {
    legacyRequest: true,
  },
});

const assertExecutableLocalRequest = (request: AiExecutionRequest) => {
  if (request.mode === "managed-cloud") {
    throw new AiRuntimeError(
      AI_MANAGED_CLOUD_DISABLED,
      "Managed cloud AI execution is reserved but not enabled.",
    );
  }
  if (!request.provider) {
    throw new Error("AI provider is required for BYOK local execution.");
  }
  if (!request.preferredModel) {
    throw new Error("AI model is required for BYOK local execution.");
  }
};

const createDefaultApiKeyResolver = (): ApiKeyResolver => () => {
  throw new Error("浏览器调试桥仅支持平台临时凭据，不支持读取本机 BYOK 密钥");
};

export const createLocalAiExecutor = (options: LocalAiExecutorOptions = {}) => {
  const requireApiKey = options.requireApiKey || createDefaultApiKeyResolver();

  const resolveRequestApiKey = (
    request: AiExecutionRequest,
    providerId: string,
  ): string => {
    if (request.mode === "managed-direct-unsafe") {
      const credential = request.managedCredential;
      if (!credential?.apiKey) {
        throw new Error("平台 AI 临时凭据缺失，请重新发起请求");
      }
      if (credential.providerId !== providerId) {
        throw new Error("平台 AI 临时凭据与供应商不匹配");
      }
      if (new Date(credential.expiresAt).getTime() <= Date.now()) {
        throw new Error("平台 AI 临时凭据已过期，请重新发起请求");
      }
      return credential.apiKey;
    }

    return requireApiKey(providerId, request);
  };

  return {
    async streamText(
      request: AiTextRequest,
      signal: AbortSignal,
      onDelta: (delta: string) => void,
    ) {
      const apiKey = requireApiKey(request.provider.id);
      await streamProviderText(request, apiKey, signal, onDelta);
    },

    async fetchProviderModels(provider: AiProviderConfig) {
      const apiKey = requireApiKey(provider.id);
      return await withTimeout(15000, async (signal) => ({
        success: true,
        models: await fetchProviderModels(provider, apiKey, signal),
      }));
    },

    async testProvider(provider: AiProviderConfig, model: string) {
      const apiKey = requireApiKey(provider.id);
      return await withTimeout(15000, async (signal) => {
        let received = "";
        await streamProviderText(
          {
            provider,
            model,
            messages: [{ role: "user", content: "Reply with OK." }],
          },
          apiKey,
          signal,
          (delta) => {
            received += delta;
          },
        );
        return { success: true, sample: received.trim().slice(0, 80) };
      });
    },

    async collectText(
      request: AiExecutionRequest,
      signal: AbortSignal,
      onDelta?: (delta: string, currentText: string) => void,
    ) {
      assertExecutableLocalRequest(request);
      const provider = request.provider!;
      const model = request.preferredModel!;
      const apiKey = resolveRequestApiKey(request, provider.id);
      let text = "";
      await streamProviderText(
        {
          provider,
          model,
          messages: request.messages,
        },
        apiKey,
        signal,
        (delta) => {
          text += delta;
          onDelta?.(delta, text);
        },
      );
      return text;
    },

    execute(
      request: AiExecutionRequest,
      sendEvent: SendStreamEvent,
      options: LocalAiExecuteOptions = {},
    ) {
      assertExecutableLocalRequest(request);
      const provider = request.provider!;
      const model = request.preferredModel!;
      const apiKey = resolveRequestApiKey(request, provider.id);
      const controller = streamControllerRegistry.create(request.streamId);

      void (async () => {
        let emittedText = "";
        try {
          sendEvent(request.streamId, { type: "started" });
          if (request.capability === "image") {
            if (!provider.capabilities?.image) {
              throw new Error("当前 Provider 不支持图片生成");
            }
            const event = await generateProviderImage(
              {
                provider,
                model,
                imageModel: request.imageModel || model,
                prompt: getPromptFromRequest(request),
                attachments: getImageAttachmentsFromRequest(request),
              },
              apiKey,
              controller.signal,
            );
            sendEvent(request.streamId, event);
          } else {
            await streamProviderText(
              {
                provider,
                model,
                messages: request.messages,
              },
              apiKey,
              controller.signal,
              (delta) => {
                const nextDelta = options.onTextDelta
                  ? options.onTextDelta(emittedText, delta)
                  : delta;
                if (!nextDelta) return;
                emittedText += nextDelta;
                sendEvent(request.streamId, {
                  type: "text_delta",
                  delta: nextDelta,
                });
              },
            );
          }
          sendEvent(request.streamId, { type: "done" });
        } catch (error: any) {
          const aborted = controller.signal.aborted;
          sendEvent(request.streamId, {
            type: aborted ? "cancelled" : "error",
            message: aborted
              ? "cancelled"
              : error?.message || options.failureMessage || "AI request failed",
          });
        } finally {
          streamControllerRegistry.release(request.streamId);
        }
      })();

      return { success: true };
    },

    startAiStream(request: AiStreamRequest, sendEvent: SendStreamEvent) {
      return this.execute(legacyStreamToExecutionRequest(request), sendEvent);
    },

    startTextStream(
      streamId: string,
      request: {
        provider: AiProviderConfig;
        model: string;
        messages: AiChatMessage[];
      },
      sendEvent: SendStreamEvent,
      onTextDelta?: (currentText: string, delta: string) => string,
      failureMessage = "AI request failed",
    ) {
      return this.execute(
        {
          streamId,
          mode: "byok-local",
          agentId: "chat-agent",
          capability: "chat",
          provider: request.provider,
          preferredModel: request.model,
          messages: request.messages,
        },
        sendEvent,
        {
          onTextDelta,
          failureMessage,
        },
      );
    },

    cancelStream(streamId: string) {
      streamControllerRegistry.cancel(streamId);
      return { success: true };
    },
  };
};

export type LocalAiExecutor = ReturnType<typeof createLocalAiExecutor>;

export const localAiExecutor = createLocalAiExecutor();
