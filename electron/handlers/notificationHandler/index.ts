import { BrowserWindow, screen, powerMonitor } from "electron";
import path from "path";
import log from "../../common/logger";
import { MAIN_DIST, RENDERER_DIST, VITE_DEV_SERVER_URL } from "../../main";

const DEBUG_RUN_ID = "pre-fix";

export interface NotificationData {
  id: string;
  title: string;
  content: string;
  type: "recurring_task" | "deadline" | "info" | "warning";
  taskId?: string;
  instanceId?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  scheduledAt?: string;
  duration?: number; // 自动关闭时间（毫秒），默认 8000
}

interface NotificationWindow {
  window: BrowserWindow;
  data: NotificationData;
  closeTimer?: NodeJS.Timeout;
}

class NotificationHandler {
  private notifications: Map<string, NotificationWindow> = new Map();
  private mainWindow: BrowserWindow | null = null;
  private readonly MAX_NOTIFICATIONS = 3;
  private readonly WINDOW_WIDTH = 380;
  private readonly WINDOW_HEIGHT = 160;
  private readonly MARGIN = 16;
  private readonly ANIMATION_DURATION = 300;

  constructor() {
    powerMonitor.on("suspend", () => {
      // #region agent log
      fetch(
        "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "3324eb",
          },
          body: JSON.stringify({
            sessionId: "3324eb",
            runId: DEBUG_RUN_ID,
            hypothesisId: "H8",
            location:
              "electron/handlers/notificationHandler/index.ts:powerMonitor.suspend",
            message: "system suspend with active notifications snapshot",
            data: {
              activeCount: this.notifications.size,
              activeIds: Array.from(this.notifications.keys()),
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
    });

    powerMonitor.on("resume", () => {
      const activeWindows = Array.from(this.notifications.entries()).map(
        ([id, item]) => {
          const win = item.window;
          return {
            id,
            isDestroyed: win.isDestroyed(),
            isVisible: !win.isDestroyed() ? win.isVisible() : false,
            opacity: !win.isDestroyed() ? win.getOpacity() : -1,
          };
        },
      );

      // #region agent log
      fetch(
        "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "3324eb",
          },
          body: JSON.stringify({
            sessionId: "3324eb",
            runId: DEBUG_RUN_ID,
            hypothesisId: "H8",
            location:
              "electron/handlers/notificationHandler/index.ts:powerMonitor.resume",
            message: "system resume with active notifications snapshot",
            data: {
              activeCount: this.notifications.size,
              activeWindows,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
    });
  }

  setMainWindow(win: BrowserWindow) {
    this.mainWindow = win;
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  async show(data: NotificationData): Promise<boolean> {
    try {
      // 如果已存在相同 ID 的通知，先从 Map 移除并关闭
      if (this.notifications.has(data.id)) {
        const existing = this.notifications.get(data.id)!;
        this.notifications.delete(data.id);
        this._closeWindow(existing);
      }

      // 限制最大弹窗数量，移除最早的
      if (this.notifications.size >= this.MAX_NOTIFICATIONS) {
        const oldestId = this.notifications.keys().next().value;
        if (oldestId) {
          const oldest = this.notifications.get(oldestId)!;
          this.notifications.delete(oldestId);
          this._closeWindow(oldest);
        }
      }

      const display = screen.getPrimaryDisplay();
      const { width: screenWidth, height: screenHeight } = display.workAreaSize;

      // 计算位置（右下角堆叠）
      // 注意：这里使用的是 Map 中剩余的数量，刚被移除的窗口位置会被新窗口占据或重新排列
      const index = this.notifications.size;
      const x = screenWidth - this.WINDOW_WIDTH - this.MARGIN;
      const y = screenHeight - (this.WINDOW_HEIGHT + this.MARGIN) * (index + 1);

      const win = new BrowserWindow({
        width: this.WINDOW_WIDTH,
        height: this.WINDOW_HEIGHT,
        x,
        y,
        frame: false,
        transparent: true,
        backgroundColor: "#00000000", // 完全透明背景
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        closable: true,
        focusable: false, // 不抢焦点
        show: false,
        hasShadow: false,
        webPreferences: {
          preload: path.join(MAIN_DIST, "index.mjs"),
          contextIsolation: true,
          nodeIntegration: false,
        },
      });

      win.on("closed", () => {
        // #region agent log
        fetch(
          "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Debug-Session-Id": "3324eb",
            },
            body: JSON.stringify({
              sessionId: "3324eb",
              runId: DEBUG_RUN_ID,
              hypothesisId: "H3",
              location:
                "electron/handlers/notificationHandler/index.ts:win.on(closed)",
              message: "notification browser window closed event fired",
              data: { id: data.id },
              timestamp: Date.now(),
            }),
          },
        ).catch(() => {});
        // #endregion
      });

      // 监听加载错误
      win.webContents.on("did-fail-load", (_, errorCode, errorDescription) => {
        log.error(
          `[Notification] 页面加载失败: ${errorCode} - ${errorDescription}`,
        );
      });

      win.webContents.on("console-message", (_, level, message) => {
        if (level >= 2) {
          // warning 或 error
          log.warn(`[Notification Console] ${message}`);
        }
      });

      // 先绑定事件再加载页面
      win.webContents.once("did-finish-load", () => {
        log.info(`[Notification] 页面加载完成，发送数据: ${data.id}`);
        win.webContents.send("notification-data", data);
      });

      // 加载独立的通知页面（轻量级，不加载主应用）
      const notificationUrl = VITE_DEV_SERVER_URL
        ? `${VITE_DEV_SERVER_URL}notification.html`
        : "";
      log.info(`[Notification] 加载 URL: ${notificationUrl || "生产模式"}`);
      log.info(
        `[Notification] Preload 路径: ${path.join(MAIN_DIST, "index.mjs")}`,
      );

      if (VITE_DEV_SERVER_URL) {
        // 开发模式：加载独立的 notification.html
        await win.loadURL(notificationUrl);
      } else {
        // 生产模式：加载打包后的 notification.html
        await win.loadFile(path.join(RENDERER_DIST, "notification.html"));
      }

      // 渐入动画
      win.setOpacity(0);
      win.showInactive(); // 不抢焦点显示
      await this.fadeIn(win);

      // 设置自动关闭定时器（duration 为 0 表示永不自动关闭）
      const duration = data.duration ?? 8000;
      let closeTimer: NodeJS.Timeout | undefined;
      if (duration > 0) {
        closeTimer = setTimeout(() => {
          log.info(`[Notification] 定时器触发，关闭通知: ${data.id}`);
          this.hide(data.id);
        }, duration);
      }

      this.notifications.set(data.id, {
        window: win,
        data,
        closeTimer,
      });

      // #region agent log
      fetch(
        "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "3324eb",
          },
          body: JSON.stringify({
            sessionId: "3324eb",
            runId: DEBUG_RUN_ID,
            hypothesisId: "H2",
            location: "electron/handlers/notificationHandler/index.ts:show",
            message: "notification stored in map after show",
            data: {
              id: data.id,
              mapSize: this.notifications.size,
              type: data.type,
              priority: data.priority,
              priorityType: typeof data.priority,
              duration,
              durationType: typeof duration,
              hasTimer: !!closeTimer,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion

      log.info(`[Notification] 显示通知: ${data.id} - ${data.title}`);
      return true;
    } catch (error) {
      log.error("[Notification] 显示通知失败", error as Error);
      return false;
    }
  }

  async hide(id: string): Promise<void> {
    const notification = this.notifications.get(id);
    // #region agent log
    fetch("http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "3324eb",
      },
      body: JSON.stringify({
        sessionId: "3324eb",
        runId: DEBUG_RUN_ID,
        hypothesisId: "H2",
        location: "electron/handlers/notificationHandler/index.ts:hide",
        message: "hide called for notification id",
        data: {
          id,
          found: !!notification,
          mapSizeBeforeDelete: this.notifications.size,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
    if (!notification) return;

    // 立即从 Map 移除，防止并发调用
    this.notifications.delete(id);
    this.repositionWindows();

    await this._closeWindow(notification);
  }

  async hideAll(): Promise<void> {
    const notifications = Array.from(this.notifications.values());
    this.notifications.clear();

    for (const notification of notifications) {
      await this._closeWindow(notification);
    }
  }

  // 内部关闭窗口逻辑
  private async _closeWindow(notification: NotificationWindow): Promise<void> {
    try {
      const { window: win, closeTimer, data } = notification;
      // #region agent log
      fetch(
        "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "3324eb",
          },
          body: JSON.stringify({
            sessionId: "3324eb",
            runId: DEBUG_RUN_ID,
            hypothesisId: "H3",
            location:
              "electron/handlers/notificationHandler/index.ts:_closeWindow:start",
            message: "close window flow started",
            data: {
              id: data.id,
              hasTimer: !!closeTimer,
              isDestroyedAtStart: win.isDestroyed(),
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion

      if (closeTimer) {
        clearTimeout(closeTimer);
      }

      if (!win.isDestroyed()) {
        // 透明阶段不阻挡点击
        win.setIgnoreMouseEvents(true, { forward: true });
        await this.fadeOut(win);
        if (!win.isDestroyed()) {
          win.close();
        }
      }
      log.info(`[Notification] 关闭通知: ${data.id}`);
      // #region agent log
      fetch(
        "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "3324eb",
          },
          body: JSON.stringify({
            sessionId: "3324eb",
            runId: DEBUG_RUN_ID,
            hypothesisId: "H3",
            location:
              "electron/handlers/notificationHandler/index.ts:_closeWindow:end",
            message: "close window flow completed",
            data: {
              id: data.id,
              isDestroyedAtEnd: win.isDestroyed(),
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
    } catch (error) {
      log.error(`[Notification] 关闭窗口失败`, error as Error);
      try {
        if (!notification.window.isDestroyed()) {
          notification.window.destroy();
        }
      } catch (e) {
        // ignore
      }
    }
  }

  private fadeIn(win: BrowserWindow): Promise<void> {
    return new Promise((resolve) => {
      let opacity = 0;
      const step = 0.1;
      const interval = setInterval(() => {
        opacity += step;
        if (opacity >= 1) {
          if (!win.isDestroyed()) {
            win.setOpacity(1);
          }
          clearInterval(interval);
          resolve();
        } else if (!win.isDestroyed()) {
          win.setOpacity(opacity);
        } else {
          clearInterval(interval);
          resolve();
        }
      }, this.ANIMATION_DURATION / 10);
    });
  }

  private fadeOut(win: BrowserWindow): Promise<void> {
    return new Promise((resolve) => {
      if (win.isDestroyed()) {
        resolve();
        return;
      }
      let opacity = 1;
      const step = 0.15;
      const interval = setInterval(() => {
        opacity -= step;
        if (opacity <= 0 || win.isDestroyed()) {
          if (!win.isDestroyed()) {
            win.setOpacity(0);
          }
          clearInterval(interval);
          resolve();
        } else {
          win.setOpacity(opacity);
        }
      }, 150 / 10);
    });
  }

  private repositionWindows(): void {
    const display = screen.getPrimaryDisplay();
    const { width: screenWidth, height: screenHeight } = display.workAreaSize;

    let index = 0;
    for (const notification of this.notifications.values()) {
      if (!notification.window.isDestroyed()) {
        const x = screenWidth - this.WINDOW_WIDTH - this.MARGIN;
        const y =
          screenHeight - (this.WINDOW_HEIGHT + this.MARGIN) * (index + 1);
        // 平滑移动
        notification.window.setPosition(x, y, true);
        index++;
      }
    }
  }

  // 处理用户操作
  handleAction(
    id: string,
    action: "accept" | "complete" | "skip" | "view" | "close",
    actionData?: Record<string, unknown>,
  ): void {
    const notification = this.notifications.get(id);

    // 无论什么操作，先关闭通知
    this.hide(id);

    if (notification) {
      // 通知主窗口处理操作
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send("notification-action", {
          id,
          action,
          data: notification.data,
          actionData,
        });

        // 如果是查看操作，显示并聚焦主窗口
        if (action === "view") {
          if (this.mainWindow.isMinimized()) {
            this.mainWindow.restore();
          }
          this.mainWindow.show();
          this.mainWindow.focus();
        }
      }
    }

    log.info(`[Notification] 用户操作: ${id} - ${action}`);
  }

  // 获取当前通知数量
  getNotificationCount(): number {
    return this.notifications.size;
  }
}

export const notificationHandler = new NotificationHandler();
