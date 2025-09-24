import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  Notification,
  NotificationState,
} from "../../types/slice/notificationType";

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set) => ({
      notifications: [],
      unreadCount: 0,
      wsStatus: {
        connected: false,
        reconnectAttempts: 0,
      },

      addNotification: (notification) => {
        const newNotification: Notification = {
          ...notification,
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
          isRead: false,
        };

        set((state) => ({
          notifications: [newNotification, ...state.notifications].slice(
            0,
            100,
          ), // 最多保存100条通知
          unreadCount: state.unreadCount + 1,
        }));
      },

      markAsRead: (id) => {
        set((state) => {
          const updatedNotifications = state.notifications.map(
            (notification) =>
              notification.id === id
                ? { ...notification, isRead: true }
                : notification,
          );
          const unreadCount = updatedNotifications.filter(
            (n) => !n.isRead,
          ).length;

          return {
            notifications: updatedNotifications,
            unreadCount,
          };
        });
      },

      markAllAsRead: () => {
        set((state) => ({
          notifications: state.notifications.map((notification) => ({
            ...notification,
            isRead: true,
          })),
          unreadCount: 0,
        }));
      },

      clearNotifications: () => {
        set({
          notifications: [],
          unreadCount: 0,
        });
      },

      updateWebSocketStatus: (status) => {
        set((state) => ({
          wsStatus: { ...state.wsStatus, ...status },
        }));
      },
    }),
    {
      name: "notification-storage",
      partialize: (state) => ({
        notifications: state.notifications,
        unreadCount: state.unreadCount,
      }),
    },
  ),
);
