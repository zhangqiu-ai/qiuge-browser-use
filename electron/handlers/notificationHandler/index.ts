import { BrowserWindow, screen } from "electron";
import path from "path";
import log from "../../common/logger";
import { MAIN_DIST, RENDERER_DIST, VITE_DEV_SERVER_URL } from "../../main";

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

  setMainWindow(win: BrowserWindow) {
    this.mainWindow = win;
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  async show(data: NotificationData): Promise<boolean> {
    try {
      // 如果已存在相同 ID 的通知，先关闭
      if (this.notifications.has(data.id)) {
        await this.hide(data.id);
      }

      // 限制最大弹窗数量，关闭最早的
      if (this.notifications.size >= this.MAX_NOTIFICATIONS) {
        const oldestId = this.notifications.keys().next().value;
        if (oldestId) {
          await this.hide(oldestId);
        }
      }

      const display = screen.getPrimaryDisplay();
      const { width: screenWidth, height: screenHeight } = display.workAreaSize;

      // 计算位置（右下角堆叠）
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
      log.info(
        `[Notification] 窗口位置: x=${x}, y=${y}, w=${this.WINDOW_WIDTH}, h=${this.WINDOW_HEIGHT}`,
      );

      if (VITE_DEV_SERVER_URL) {
        // 开发模式：加载独立的 notification.html
        await win.loadURL(notificationUrl);
      } else {
        // 生产模式：加载打包后的 notification.html
        await win.loadFile(path.join(RENDERER_DIST, "notification.html"));
      }

      log.info(`[Notification] 页面加载调用完成，准备显示窗口`);

      // 渐入动画
      win.setOpacity(0);
      win.showInactive(); // 不抢焦点显示
      log.info(`[Notification] 窗口已调用 showInactive`);
      await this.fadeIn(win);
      log.info(`[Notification] 渐入动画完成，当前透明度: ${win.getOpacity()}`);

      // 设置自动关闭定时器（duration 为 0 表示永不自动关闭）
      const duration = data.duration ?? 8000;
      log.info(
        `[Notification] 自动关闭设置: duration=${duration}ms (原始值=${data.duration})`,
      );
      let closeTimer: NodeJS.Timeout | undefined;
      if (duration > 0) {
        log.info(`[Notification] 设置 ${duration}ms 后自动关闭: ${data.id}`);
        closeTimer = setTimeout(() => {
          log.info(`[Notification] 定时器触发，关闭通知: ${data.id}`);
          this.hide(data.id);
        }, duration);
      } else {
        log.info(`[Notification] duration=0，不自动关闭: ${data.id}`);
      }

      this.notifications.set(data.id, {
        window: win,
        data,
        closeTimer,
      });

      log.info(`[Notification] 显示通知: ${data.id} - ${data.title}`);
      return true;
    } catch (error) {
      log.error("[Notification] 显示通知失败", error as Error);
      return false;
    }
  }

  async hide(id: string): Promise<void> {
    const notification = this.notifications.get(id);
    if (!notification) return;

    try {
      // 清除自动关闭定时器
      if (notification.closeTimer) {
        clearTimeout(notification.closeTimer);
      }

      // 渐出动画
      if (!notification.window.isDestroyed()) {
        // 透明阶段不阻挡点击（让底层可点击）
        notification.window.setIgnoreMouseEvents(true, { forward: true });
        await this.fadeOut(notification.window);
        if (!notification.window.isDestroyed()) {
          notification.window.close();
        }
      }

      log.info(`[Notification] 关闭通知: ${id}`);
    } catch (error) {
      log.error(`[Notification] 关闭通知失败: ${id}`, error as Error);
      // 确保窗口被销毁，避免透明窗口残留
      if (notification && !notification.window.isDestroyed()) {
        notification.window.destroy();
      }
    } finally {
      // 确保从 Map 中移除并重新排列
      this.notifications.delete(id);
      this.repositionWindows();
    }
  }

  async hideAll(): Promise<void> {
    const ids = Array.from(this.notifications.keys());
    for (const id of ids) {
      await this.hide(id);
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

    // 关闭通知
    this.hide(id);

    // 通知主窗口处理操作
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send("notification-action", {
        id,
        action,
        data: notification?.data,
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

    log.info(`[Notification] 用户操作: ${id} - ${action}`);
  }

  // 获取当前通知数量
  getNotificationCount(): number {
    return this.notifications.size;
  }
}

export const notificationHandler = new NotificationHandler();
