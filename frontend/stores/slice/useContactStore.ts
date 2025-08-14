import { create } from "zustand";
import { message } from "antd";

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

// 模拟数据
const mockContacts: Contact[] = [
  {
    id: "1",
    name: "哈喽英语",
    avatar: "",
    wechatId: "hello_english",
    type: "official",
    isStarred: false,
    tags: ["学习", "英语"],
    signature: "每天学点英语",
    isBlocked: false,
  },
  {
    id: "2",
    name: "哈喽英语",
    avatar: "",
    wechatId: "hello_english_2",
    type: "person",
    isStarred: false,
    tags: [],
    signature: "好好学习，天天向上",
    isBlocked: false,
  },
  {
    id: "3",
    name: "张秋",
    avatar: "",
    wechatId: "zhangqiu",
    phone: "13800138000",
    type: "person",
    isStarred: true,
    tags: ["朋友", "工作"],
    signature: "生活不易，且行且珍惜",
    isBlocked: false,
  },
  {
    id: "4",
    name: "渠县政法委五...",
    avatar: "",
    wechatId: "quxian_group",
    type: "group",
    isStarred: false,
    tags: ["工作群"],
    isBlocked: false,
  },
  {
    id: "5",
    name: "AI 咨询 & LLM交流群",
    avatar: "",
    wechatId: "ai_llm_group",
    type: "group",
    isStarred: false,
    tags: ["技术", "AI"],
    isBlocked: false,
  },
  {
    id: "6",
    name: "我们的大家族in",
    avatar: "",
    wechatId: "family_group",
    type: "group",
    isStarred: true,
    tags: ["家庭"],
    isBlocked: false,
  },
  {
    id: "7",
    name: "张天国",
    avatar: "",
    wechatId: "zhangtianguo",
    phone: "13900139000",
    type: "person",
    isStarred: false,
    tags: ["朋友"],
    signature: "做最好的自己",
    isBlocked: false,
  },
  {
    id: "8",
    name: "横行天下",
    avatar: "",
    wechatId: "hengxingtianxia",
    type: "person",
    isStarred: false,
    tags: [],
    signature: "自由自在",
    isBlocked: false,
  },
  {
    id: "9",
    name: "三剑客",
    avatar: "",
    wechatId: "sanjianka_group",
    type: "group",
    isStarred: false,
    tags: ["朋友群"],
    isBlocked: false,
  },
  {
    id: "10",
    name: "吐大信成都日",
    avatar: "",
    wechatId: "chengdu_daily",
    type: "official",
    isStarred: false,
    tags: ["新闻", "资讯"],
    signature: "成都最新资讯",
    isBlocked: false,
  },
  {
    id: "11",
    name: "李明",
    avatar: "",
    wechatId: "liming123",
    phone: "13700137000",
    type: "person",
    isStarred: false,
    tags: ["同事"],
    signature: "努力工作，快乐生活",
    isBlocked: false,
  },
  {
    id: "12",
    name: "王芳",
    avatar: "",
    wechatId: "wangfang_wf",
    phone: "13600136000",
    type: "person",
    isStarred: true,
    tags: ["朋友", "同学"],
    signature: "岁月静好",
    isBlocked: false,
  },
  {
    id: "13",
    name: "企业服务号",
    avatar: "",
    wechatId: "enterprise_service",
    type: "enterprise",
    isStarred: false,
    tags: ["企业"],
    signature: "专业企业服务",
    isBlocked: false,
  },
  {
    id: "14",
    name: "微信支付",
    avatar: "",
    wechatId: "wechat_pay",
    type: "service",
    isStarred: false,
    tags: ["支付"],
    signature: "微信支付，生活更便利",
    isBlocked: false,
  },
];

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
      set({ isLoading: true, error: null });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 500));

      set({ contacts: mockContacts, isLoading: false });
    } catch (error) {
      console.error("Error fetching contacts:", error);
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
