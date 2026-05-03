import { createSystemWSS } from "./system_ws";
import { createJobTaskWSS } from "./job_task_ws";
import { createChatWSS } from "./chat_ws";

type RegisterPaths = {
  systemPath: string;
  jobTaskPath: string;
  chatPath: string;
};

export type JobTaskWSModule = ReturnType<typeof createJobTaskWSS>;

export function registerWebSockets(server: any, paths: RegisterPaths) {
  const wssSystem = createSystemWSS();
  const jobTaskModule = createJobTaskWSS();
  const chatModule = createChatWSS();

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
        jobTaskModule.wss.handleUpgrade(req, socket, head, (ws) =>
          jobTaskModule.wss.emit("connection", ws, req),
        );
        return;
      }
      if (pathname === paths.chatPath) {
        chatModule.wss.handleUpgrade(req, socket, head, (ws) =>
          chatModule.wss.emit("connection", ws, req),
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

  return {
    system: wssSystem,
    jobTask: jobTaskModule,
    chat: chatModule,
  };
}
