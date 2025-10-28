import { WebSocketServer } from "ws";

export function createJobTaskWSS() {
  const wssJob = new WebSocketServer({ noServer: true });

  const userIdToClients = new Map<string, Set<any>>();

  const addClient = (userId: string, ws: any) => {
    const set = userIdToClients.get(userId) || new Set();
    set.add(ws);
    userIdToClients.set(userId, set);
  };

  const removeClient = (userId: string, ws: any) => {
    const set = userIdToClients.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) userIdToClients.delete(userId);
  };

  const sendTo = (ws: any, message: unknown) => {
    try {
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
    } catch (e) {
      console.error("JobTask WS send error:", e);
    }
  };

  wssJob.on("connection", (ws: any, req: any) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const userId = url.searchParams.get("user_id") || "unknown";

    addClient(userId, ws);

    sendTo(ws, {
      type: "JOB_TASK_WS_READY",
      payload: { ok: true, ts: Date.now() },
    });

    const heartbeat = setInterval(() => {
      sendTo(ws, { type: "HEARTBEAT", ts: new Date().toISOString() });
    }, 30000);

    ws.on("message", (msg: any) => {
      try {
        const data = JSON.parse(msg.toString());
        if (data?.type === "PING") sendTo(ws, { type: "PONG", ts: Date.now() });
      } catch {
        // ignore
      }
    });

    ws.on("close", () => {
      clearInterval(heartbeat);
      removeClient(userId, ws);
    });
  });

  return wssJob;
}
