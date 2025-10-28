import { createSystemWSS } from "./system_ws";
import { createJobTaskWSS } from "./job_task_ws";
import { createChatWSS } from "./chat_ws";

export function registerWebSockets(
  server: any,
  paths: { systemPath: string; jobTaskPath: string; chatPath: string },
) {
  const wssSystem = createSystemWSS();
  const wssJob = createJobTaskWSS();
  const wssChat = createChatWSS();

  server.on("upgrade", (req: any, socket: any, head: any) => {
    try {
      const { pathname } = new URL(req.url || "", `http://${req.headers.host}`);
      if (pathname === paths.systemPath) {
        wssSystem.handleUpgrade(req, socket, head, (ws) =>
          wssSystem.emit("connection", ws, req),
        );
        return;
      }
      if (pathname === paths.jobTaskPath) {
        wssJob.handleUpgrade(req, socket, head, (ws) =>
          wssJob.emit("connection", ws, req),
        );
        return;
      }
      if (pathname === paths.chatPath) {
        wssChat.handleUpgrade(req, socket, head, (ws) =>
          wssChat.emit("connection", ws, req),
        );
        return;
      }
      socket.destroy();
    } catch (e) {
      try {
        socket.destroy();
      } catch {
        // ignore
      }
    }
  });
}
