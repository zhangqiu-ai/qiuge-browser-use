import { create } from "zustand";
import { message } from "antd";
import { userService } from "../../api/slice/user";
import { User } from "../../api/slice/user/types";

export interface Contact {
  id: string;
  name: string;
  avatar?: string;
  remark?: string;
  wechatId?: string;
  phone?: string;
  email?: string;
  type: "person" | "group" | "official" | "service" | "enterprise";
  isStarred: boolean;
  tags: string[];
  region?: string;
  signature?: string;
  lastContactTime?: string;
  isBlocked: boolean;
  position?: string;
  department?: string;
  createdAt?: string;
}

export interface ContactGroup {
  id: string;
  name: string;
  members: string[]; // Contact IDs
  description?: string;
  avatar?: string;
  createdAt: string;
}

interface ContactState {
  contacts: Contact[];
  groups: ContactGroup[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchContacts: () => Promise<void>;
  fetchGroups: () => Promise<void>;
  addContact: (contact: Omit<Contact, "id">) => Promise<void>;
  updateContact: (id: string, updates: Partial<Contact>) => Promise<void>;
  deleteContact: (id: string) => Promise<void>;
  starContact: (id: string) => Promise<void>;
  blockContact: (id: string) => Promise<void>;
  addToGroup: (contactId: string, groupId: string) => Promise<void>;
  removeFromGroup: (contactId: string, groupId: string) => Promise<void>;
}

const mockGroups: ContactGroup[] = [
  {
    id: "1",
    name: "工作群组",
    members: ["3", "11"],
    description: "工作相关讨论",
    createdAt: "2024-01-01T00:00:00Z",
  },
  {
    id: "2",
    name: "家人朋友",
    members: ["6", "7", "12"],
    description: "家人和朋友",
    createdAt: "2024-01-01T00:00:00Z",
  },
  {
    id: "3",
    name: "技术交流",
    members: ["5"],
    description: "技术相关交流",
    createdAt: "2024-01-01T00:00:00Z",
  },
];

export const useContactStore = create<ContactState>((set, get) => ({
  contacts: [],
  groups: [],
  isLoading: false,
  error: null,

  fetchContacts: async () => {
    try {
      console.log("🔄 [ContactStore] 开始获取联系人数据...");
      set({ isLoading: true, error: null });

      // 获取所有系统用户作为联系人
      console.log("📡 [ContactStore] 调用 userService.getPublicUsers API...");
      const response = await userService.getPublicUsers({ page: 1, size: 999 });

      console.log("📨 [ContactStore] API响应:", response);
      console.log("👥 [ContactStore] 用户数据:", response.data);
      console.log("📊 [ContactStore] 用户数量:", response.count);

      // 转换用户数据为联系人格式
      const contacts: Contact[] = response.data.map((user: User) => {
        console.log("👤 [ContactStore] 处理用户:", user);
        return {
          id: user.id,
          name: user.nickname || user.username || user.email || "未知用户",
          avatar: user.has_avatar
            ? userService.getUserAvatarUrl(user.id)
            : undefined,
          remark: user.nickname !== user.username ? user.username : undefined,
          wechatId: user.username || "未设置",
          email: user.email,
          type: "person" as const,
          isStarred: false,
          tags: [],
          signature: `员工ID: ${user.employee_id || "未设置"}`,
          isBlocked: false,
        };
      });

      console.log("✅ [ContactStore] 转换后的联系人数据:", contacts);
      console.log("📈 [ContactStore] 联系人数量:", contacts.length);

      set({ contacts, isLoading: false });
    } catch (error) {
      console.error("❌ [ContactStore] 获取联系人失败:", error);
      console.error("❌ [ContactStore] 错误详情:", error);
      set({ error: "获取联系人失败", isLoading: false });
      message.error("获取联系人失败");
    }
  },

  fetchGroups: async () => {
    try {
      set({ isLoading: true, error: null });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 300));

      set({ groups: mockGroups, isLoading: false });
    } catch (error) {
      console.error("Error fetching groups:", error);
      set({ error: "获取分组失败", isLoading: false });
      message.error("获取分组失败");
    }
  },

  addContact: async (contactData: Omit<Contact, "id">) => {
    try {
      const newContact: Contact = {
        id: Date.now().toString(),
        ...contactData,
      };

      const { contacts } = get();
      set({ contacts: [...contacts, newContact] });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));

      message.success("添加联系人成功");
    } catch (error) {
      console.error("Error adding contact:", error);
      message.error("添加联系人失败");
      throw error;
    }
  },

  updateContact: async (id: string, updates: Partial<Contact>) => {
    try {
      const { contacts } = get();
      const updatedContacts = contacts.map((contact) =>
        contact.id === id ? { ...contact, ...updates } : contact,
      );
      set({ contacts: updatedContacts });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));

      message.success("更新联系人成功");
    } catch (error) {
      console.error("Error updating contact:", error);
      message.error("更新联系人失败");
      throw error;
    }
  },

  deleteContact: async (id: string) => {
    try {
      const { contacts } = get();
      const updatedContacts = contacts.filter((contact) => contact.id !== id);
      set({ contacts: updatedContacts });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));

      message.success("删除联系人成功");
    } catch (error) {
      console.error("Error deleting contact:", error);
      message.error("删除联系人失败");
      throw error;
    }
  },

  starContact: async (id: string) => {
    try {
      const { contacts } = get();
      const updatedContacts = contacts.map((contact) =>
        contact.id === id
          ? { ...contact, isStarred: !contact.isStarred }
          : contact,
      );
      set({ contacts: updatedContacts });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (error) {
      console.error("Error starring contact:", error);
      message.error("标星操作失败");
    }
  },

  blockContact: async (id: string) => {
    try {
      const { contacts } = get();
      const updatedContacts = contacts.map((contact) =>
        contact.id === id
          ? { ...contact, isBlocked: !contact.isBlocked }
          : contact,
      );
      set({ contacts: updatedContacts });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));

      message.success("操作成功");
    } catch (error) {
      console.error("Error blocking contact:", error);
      message.error("操作失败");
    }
  },

  addToGroup: async (contactId: string, groupId: string) => {
    try {
      const { groups } = get();
      const updatedGroups = groups.map((group) =>
        group.id === groupId
          ? { ...group, members: [...group.members, contactId] }
          : group,
      );
      set({ groups: updatedGroups });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));

      message.success("添加到分组成功");
    } catch (error) {
      console.error("Error adding to group:", error);
      message.error("添加到分组失败");
    }
  },

  removeFromGroup: async (contactId: string, groupId: string) => {
    try {
      const { groups } = get();
      const updatedGroups = groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              members: group.members.filter((id) => id !== contactId),
            }
          : group,
      );
      set({ groups: updatedGroups });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));

      message.success("从分组移除成功");
    } catch (error) {
      console.error("Error removing from group:", error);
      message.error("从分组移除失败");
    }
  },
}));
