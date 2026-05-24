import { cloudAuthApi } from "../../api/slice/cloud-auth";
import { getEnvironment, myAxios } from "../../common/utils";
import { useAuthStore } from "../../stores";
import type {
  AiExecutionRequest,
  AiProviderConfig,
  AiStreamEventEnvelope,
} from "../../types";

type StreamChannel = "ai" | "translation";
type StreamListener = (payload: AiStreamEventEnvelope) => void;

type ProviderActionResult = {
  success: boolean;
  message?: string;
};

type ProviderModelsResult = ProviderActionResult & {
  models?: Array<string | { id: string; name?: string }>;
};

const aiListeners = new Set<StreamListener>();
const translationListeners = new Set<StreamListener>();
const activeEventSources = new Map<string, EventSource>();
const streamChannels = new Map<string, StreamChannel>();

const isElectronRuntimeAvailable = () => Boolean(window.ipcRenderer?.invoke);

const isLocalhost = (url: string) => {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  } catch {
    return false;
  }
};

const getBridgeBaseUrl = () => {
  const baseUrl = getEnvironment.getUrl();
  if (!baseUrl || !isLocalhost(baseUrl)) {
    throw new Error("AI 浏览器调试桥仅支持 localhost 本地服务");
  }
  return baseUrl.replace(/\/+$/, "");
};

const getLocalAuthToken = () => {
  const token = useAuthStore.getState().token;
  if (!token) {
    throw new Error("AI 浏览器调试桥需要先登录本地工作台");
  }
  return token;
};

const dispatchStreamEvent = (payload: AiStreamEventEnvelope) => {
  const channel = streamChannels.get(payload.streamId) || "ai";
  const listeners =
    channel === "translation" ? translationListeners : aiListeners;
  listeners.forEach((listener) => listener(payload));
};

const closeStreamEvents = (streamId: string) => {
  activeEventSources.get(streamId)?.close();
  activeEventSources.delete(streamId);
  streamChannels.delete(streamId);
};

const openStreamEvents = (streamId: string, channel: StreamChannel) => {
  closeStreamEvents(streamId);
  const baseUrl = getBridgeBaseUrl();
  const token = encodeURIComponent(getLocalAuthToken());
  const eventSource = new EventSource(
    `${baseUrl}/api/v1/ai/runtime/streams/${encodeURIComponent(
      streamId,
    )}/events?token=${token}`,
    { withCredentials: true },
  );
  streamChannels.set(streamId, channel);
  activeEventSources.set(streamId, eventSource);
  eventSource.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data) as AiStreamEventEnvelope;
      dispatchStreamEvent(payload);
      if (
        ["done", "error", "cancelled", "run_completed", "run_failed"].includes(
          payload.event.type,
        )
      ) {
        closeStreamEvents(payload.streamId);
      }
    } catch (error) {
      console.warn("[AI] Failed to parse HTTP bridge stream event", error);
    }
  };
  eventSource.onerror = () => {
    if (eventSource.readyState === EventSource.CLOSED) {
      closeStreamEvents(streamId);
    }
  };
};

const getManagedLease = async () => {
  const cloudToken = useAuthStore.getState().cloudToken;
  if (!cloudToken) {
    throw new Error("浏览器模式下测试 Provider 需要先登录平台账号");
  }
  return await cloudAuthApi.createCredentialLease(cloudToken, {
    capability: "chat",
  });
};

export const aiRuntimeTransport = {
  isElectronRuntimeAvailable,

  startStream: async (
    request: AiExecutionRequest,
    channel: StreamChannel,
  ): Promise<ProviderActionResult> => {
    if (
      request.mode !== "managed-direct-unsafe" ||
      !request.managedCredential
    ) {
      throw new Error("浏览器模式仅支持通用 AI 平台临时凭据，请登录后使用");
    }
    const response = await myAxios.post("/api/v1/ai/runtime/streams", request);
    openStreamEvents(request.streamId, channel);
    return response.data;
  },

  cancelStream: async (streamId: string): Promise<ProviderActionResult> => {
    const response = await myAxios.post(
      `/api/v1/ai/runtime/streams/${encodeURIComponent(streamId)}/cancel`,
    );
    closeStreamEvents(streamId);
    return response.data;
  },

  pauseStream: async (streamId: string): Promise<ProviderActionResult> => {
    const response = await myAxios.post(
      `/api/v1/ai/runtime/streams/${encodeURIComponent(streamId)}/pause`,
    );
    closeStreamEvents(streamId);
    return response.data;
  },

  fetchProviderModels: async (
    provider: AiProviderConfig,
  ): Promise<ProviderModelsResult> => {
    const lease = await getManagedLease();
    const response = await myAxios.post("/api/v1/ai/runtime/providers/models", {
      provider: {
        ...provider,
        id: lease.providerId,
        name: lease.providerName || provider.name,
        type: lease.providerType,
        baseUrl: lease.baseUrl,
      },
      managedCredential: {
        leaseId: lease.leaseId,
        providerId: lease.providerId,
        apiKey: lease.apiKey,
        expiresAt: lease.expiresAt,
      },
    });
    return response.data;
  },

  testProvider: async (
    provider: AiProviderConfig,
    model: string,
  ): Promise<ProviderActionResult> => {
    const lease = await getManagedLease();
    const response = await myAxios.post("/api/v1/ai/runtime/providers/test", {
      provider: {
        ...provider,
        id: lease.providerId,
        name: lease.providerName || provider.name,
        type: lease.providerType,
        baseUrl: lease.baseUrl,
      },
      model: lease.model || model,
      managedCredential: {
        leaseId: lease.leaseId,
        providerId: lease.providerId,
        apiKey: lease.apiKey,
        expiresAt: lease.expiresAt,
      },
    });
    return response.data;
  },

  onAiStreamEvent: (listener: StreamListener) => {
    aiListeners.add(listener);
    return () => {
      aiListeners.delete(listener);
    };
  },

  onTranslationStreamEvent: (listener: StreamListener) => {
    translationListeners.add(listener);
    return () => {
      translationListeners.delete(listener);
    };
  },
};
