import type { Request, Response } from "express";
import type {
  AiExecutionRequest,
  AiProviderConfig,
  AiStreamEvent,
} from "../../../../shared/ai";
import {
  fetchProviderModels,
  localAgentRuntime,
  streamProviderText,
} from "../../../../shared/ai/runtime";

type StreamClient = Response;

interface RuntimeStreamRecord {
  streamId: string;
  clients: Set<StreamClient>;
  backlog: AiStreamEvent[];
  closed: boolean;
  createdAt: number;
}

const MAX_BACKLOG_EVENTS = 200;
const STREAM_TTL_MS = 30 * 60 * 1000;
const TERMINAL_STREAM_EVENTS = new Set([
  "done",
  "error",
  "cancelled",
  "run_failed",
]);
const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

const isDevelopment = () =>
  process.env.NODE_ENV === "development" ||
  process.env.VITE_ENABLE_AI_HTTP_BRIDGE === "true" ||
  process.env.ENABLE_AI_HTTP_BRIDGE === "true";

const isLocalOrigin = (origin?: string) => {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return (
      (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
      ["5173", "8008"].includes(url.port)
    );
  } catch {
    return false;
  }
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error || "AI runtime failed");

const getManagedApiKey = (request: {
  managedCredential?: {
    providerId?: string;
    apiKey?: string;
    expiresAt?: string;
  };
  provider?: AiProviderConfig;
}) => {
  const credential = request.managedCredential;
  const providerId = request.provider?.id;
  if (!credential?.apiKey || !credential.providerId || !credential.expiresAt) {
    throw new Error("浏览器调试桥仅支持平台临时凭据，请登录后使用通用 AI");
  }
  if (providerId && credential.providerId !== providerId) {
    throw new Error("平台 AI 临时凭据与供应商不匹配");
  }
  if (new Date(credential.expiresAt).getTime() <= Date.now()) {
    throw new Error("平台 AI 临时凭据已过期，请重新发起请求");
  }
  return credential.apiKey;
};

export class AiHttpRuntimeBridge {
  private streams = new Map<string, RuntimeStreamRecord>();
  private lastCleanupAt = 0;

  ensureEnabled(req: Request, res: Response): boolean {
    if (!isDevelopment()) {
      res.status(404).json({ error: "AI 浏览器调试桥仅在开发环境启用" });
      return false;
    }

    if (!isLocalOrigin(req.headers.origin)) {
      res.status(403).json({ error: "AI 浏览器调试桥仅允许 localhost 调试" });
      return false;
    }

    return true;
  }

  startStream(req: Request, res: Response) {
    if (!this.ensureEnabled(req, res)) return;

    const request = req.body as AiExecutionRequest;
    if (!request?.streamId) {
      res.status(400).json({ error: "streamId is required" });
      return;
    }

    if (
      request.mode !== "managed-direct-unsafe" ||
      !request.managedCredential
    ) {
      res.status(400).json({
        error: "浏览器调试桥仅支持平台临时凭据，不读取本机 BYOK 密钥",
      });
      return;
    }

    this.cleanupExpiredStreams();
    const record = this.ensureStreamRecord(request.streamId);

    try {
      const result = localAgentRuntime.execute(request, (streamId, event) => {
        this.publishEvent(streamId, event);
      });
      res.json(result);
    } catch (error) {
      const message = getErrorMessage(error);
      this.publishEvent(request.streamId, { type: "error", message });
      record.closed = true;
      res.status(400).json({ success: false, message });
    }
  }

  connectEvents(req: Request, res: Response) {
    if (!this.ensureEnabled(req, res)) return;

    const streamId = String(req.params.streamId || "");
    if (!streamId) {
      res.status(400).json({ error: "streamId is required" });
      return;
    }

    const record = this.ensureStreamRecord(streamId);
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write(": connected\n\n");

    for (const event of record.backlog) {
      this.writeEvent(res, streamId, event);
    }
    if (record.closed) {
      res.end();
      return;
    }

    record.clients.add(res);

    req.on("close", () => {
      record.clients.delete(res);
    });
  }

  cancelStream(req: Request, res: Response) {
    if (!this.ensureEnabled(req, res)) return;
    const streamId = String(req.params.streamId || "");
    res.json(localAgentRuntime.cancelStream(streamId));
  }

  pauseStream(req: Request, res: Response) {
    if (!this.ensureEnabled(req, res)) return;
    const streamId = String(req.params.streamId || "");
    res.json(localAgentRuntime.pauseStream(streamId));
  }

  async fetchProviderModels(req: Request, res: Response) {
    if (!this.ensureEnabled(req, res)) return;
    try {
      const provider = req.body?.provider as AiProviderConfig | undefined;
      if (!provider) throw new Error("provider is required");
      const apiKey = getManagedApiKey(req.body || {});
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const models = await fetchProviderModels(
          provider,
          apiKey,
          controller.signal,
        );
        res.json({ success: true, models });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      res.status(400).json({ success: false, message: getErrorMessage(error) });
    }
  }

  async testProvider(req: Request, res: Response) {
    if (!this.ensureEnabled(req, res)) return;
    try {
      const provider = req.body?.provider as AiProviderConfig | undefined;
      const model = String(req.body?.model || "");
      if (!provider) throw new Error("provider is required");
      if (!model) throw new Error("model is required");
      const apiKey = getManagedApiKey(req.body || {});
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        let received = "";
        await streamProviderText(
          {
            provider,
            model,
            messages: [{ role: "user", content: "Reply with OK." }],
          },
          apiKey,
          controller.signal,
          (delta) => {
            received += delta;
          },
        );
        res.json({ success: true, sample: received.trim().slice(0, 80) });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      res.status(400).json({ success: false, message: getErrorMessage(error) });
    }
  }

  private ensureStreamRecord(streamId: string): RuntimeStreamRecord {
    const existing = this.streams.get(streamId);
    if (existing) return existing;
    const record: RuntimeStreamRecord = {
      streamId,
      clients: new Set(),
      backlog: [],
      closed: false,
      createdAt: Date.now(),
    };
    this.streams.set(streamId, record);
    return record;
  }

  private publishEvent(streamId: string, event: AiStreamEvent) {
    const record = this.ensureStreamRecord(streamId);
    record.backlog.push(event);
    if (record.backlog.length > MAX_BACKLOG_EVENTS) {
      record.backlog.splice(0, record.backlog.length - MAX_BACKLOG_EVENTS);
    }

    for (const client of record.clients) {
      this.writeEvent(client, streamId, event);
    }

    if (TERMINAL_STREAM_EVENTS.has(event.type)) {
      record.closed = true;
      for (const client of record.clients) {
        client.end();
      }
      record.clients.clear();
    }
  }

  private writeEvent(
    res: StreamClient,
    streamId: string,
    event: AiStreamEvent,
  ) {
    res.write(`data: ${JSON.stringify({ streamId, event })}\n\n`);
  }

  private cleanupExpiredStreams() {
    const now = Date.now();
    if (now - this.lastCleanupAt < 60 * 1000) return;
    this.lastCleanupAt = now;
    for (const [streamId, record] of this.streams.entries()) {
      if (record.closed && now - record.createdAt > STREAM_TTL_MS) {
        this.streams.delete(streamId);
      }
    }
  }
}
