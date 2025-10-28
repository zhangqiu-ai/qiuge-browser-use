import { WebSocketServer } from "ws";

export function createChatWSS() {
  const wssChat = new WebSocketServer({ noServer: true });

  const chatUserIdToClients = new Map<string, Set<any>>();

  const addChatClient = (userId: string, ws: any) => {
    const set = chatUserIdToClients.get(userId) || new Set();
    set.add(ws);
    chatUserIdToClients.set(userId, set);
  };

  const removeChatClient = (userId: string, ws: any) => {
    const set = chatUserIdToClients.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) chatUserIdToClients.delete(userId);
  };

  const sendToChatClient = (ws: any, message: unknown) => {
    try {
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
    } catch (e) {
      console.error("Chat WS send error:", e);
    }
  };

  const sendToChatUser = (userId: string, message: unknown) => {
    const set = chatUserIdToClients.get(userId);
    if (!set) return;
    for (const client of set) sendToChatClient(client, message);
  };

  wssChat.on("connection", (ws: any, req: any) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const userId = url.searchParams.get("user_id") || "unknown";
    const token = url.searchParams.get("token") || "";

    if (!token) {
      ws.close(1008, "No token provided");
      return;
    }

    addChatClient(userId, ws);

    sendToChatClient(ws, {
      type: "connection_established",
      data: { userId, timestamp: Date.now() },
    });

    const heartbeat = setInterval(() => {
      sendToChatClient(ws, { type: "pong", data: { timestamp: Date.now() } });
    }, 30000);

    ws.on("message", (msg: any) => {
      try {
        const data = JSON.parse(msg.toString());
        if (data.type === "ping") {
          sendToChatClient(ws, {
            type: "pong",
            data: { timestamp: Date.now() },
          });
        } else if (data.type === "send_message") {
          const messageData = data.data;
          sendToChatClient(ws, {
            type: "message_sent",
            data: { local_id: messageData.local_id, timestamp: Date.now() },
          });
          if (messageData.receiver_id) {
            sendToChatUser(messageData.receiver_id, {
              type: "new_message",
              data: {
                ...messageData,
                sender_id: userId,
                timestamp: Date.now(),
              },
            });
          }
        }
      } catch {
        // ignore
      }
    });

    ws.on("close", () => {
      clearInterval(heartbeat);
      removeChatClient(userId, ws);
    });
  });

  return wssChat;
}
