import { request } from "./api";
import { DEMO_MODE } from "./auth";
import { demoStudentData } from "./demoStudentData";

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export const notificationsApi = {
  list: (page = 1, limit = 30) => DEMO_MODE
    ? Promise.resolve(demoStudentData.listNotifications(page, limit))
    : request<{ notifications: NotificationItem[]; unreadCount: number; total: number }>(
        `/api/student/notifications?page=${page}&limit=${limit}`,
      ),
  unreadCount: async (): Promise<number> => DEMO_MODE
    ? demoStudentData.unreadCount()
    : (await request<{ unreadCount: number }>("/api/student/notifications/unread-count")).unreadCount,
  markRead: async (id: string): Promise<NotificationItem> => DEMO_MODE
    ? demoStudentData.markNotificationRead(id)
    : (await request<{ notification: NotificationItem }>(`/api/student/notifications/${id}/read`, { method: "PATCH" })).notification,
  markAllRead: () => DEMO_MODE
    ? Promise.resolve(demoStudentData.markAllNotificationsRead())
    : request<{ updatedCount: number }>("/api/student/notifications/read-all", { method: "PATCH" }),
};
