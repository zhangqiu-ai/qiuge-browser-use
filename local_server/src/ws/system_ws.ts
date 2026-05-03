import { WebSocketServer } from "ws";

export function createSystemWSS() {
  const wssSystem = new WebSocketServer({ noServer: true });

  wssSystem.on("connection", (ws: any) => {
    ws.send(
      JSON.stringify({
        type: "SYSTEM_HEALTH_CHECK",
        payload: { ok: true, ts: Date.now() },
      }),
    );

    const heartbeat = setInterval(() => {
      if (ws.readyState === ws.OPEN) {
        ws.send(
          JSON.stringify({ type: "HEARTBEAT", ts: new Date().toISOString() }),
        );
      }
    }, 30000);

    ws.on("message", () => {
      // ignore
    });

    ws.on("close", () => {
      clearInterval(heartbeat);
    });
  });

  return wssSystem;
}
