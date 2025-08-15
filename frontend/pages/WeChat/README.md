# WeChat 功能模块

## 概述

本模块实现了微信桌面版的核心功能，包括聊天、通讯录、收藏三大主要功能模块。

## 功能特性

### 1. 聊天功能 (Chat)

- **私聊对话**: 支持一对一聊天
- **群聊功能**: 支持多人群聊
- **消息类型**: 文本、图片、文件、音频、视频
- **实时消息**: 支持发送和接收消息
- **消息状态**: 已读/未读状态显示
- **聊天管理**: 置顶、静音、删除聊天

### 2. 通讯录功能 (Contacts)

- **联系人列表**: 显示所有联系人
- **分组管理**: 按类型分组显示
- **搜索功能**: 快速查找联系人
- **群聊创建**: 从通讯录发起群聊

### 3. 收藏功能 (Favorites)

- **收藏列表**: 显示所有收藏内容
- **内容类型**: 链接、图片、文本、视频、音频
- **搜索功能**: 快速查找收藏内容
- **笔记功能**: 创建和管理笔记

## 群聊功能详解

### 发起群聊

1. **入口**:
   - 聊天页面：点击搜索框旁的+号 → "发起群聊"
   - 通讯录页面：点击搜索框旁的+号 → "发起群聊"

2. **选择联系人**:
   - 支持搜索过滤联系人
   - 多选联系人（checkbox）
   - 已选联系人标签显示
   - 快速移除已选联系人

3. **创建群聊**:
   - 自动生成群聊名称
   - 创建成功后自动进入群聊
   - 群聊显示在聊天列表顶部

### 群聊界面

1. **群聊头部**:
   - 群聊名称和成员数量
   - 群聊操作菜单（群聊信息、群聊设置）

2. **消息显示**:
   - 显示发送者头像和姓名
   - 消息气泡样式
   - 时间戳显示
   - 自动滚动到最新消息

3. **消息输入**:
   - 支持文本输入
   - 回车发送消息
   - 附件和表情按钮（预留）

## 技术实现

### 状态管理

- **Zustand**: 使用Zustand进行状态管理
- **useChatStore**: 管理聊天相关状态
- **useContactStore**: 管理联系人状态
- **useFavoriteStore**: 管理收藏状态

### 组件架构

```
WeChat/
├── Chat/                 # 聊天页面
│   ├── index.tsx        # 聊天主页面
│   └── components/      # 聊天组件
├── Contacts/            # 通讯录页面
│   └── index.tsx        # 通讯录主页面
├── Favorites/           # 收藏页面
│   └── index.tsx        # 收藏主页面
└── components/          # 共享组件
    ├── ChatList.tsx     # 聊天列表
    ├── ChatWindow.tsx   # 私聊窗口
    ├── GroupChatWindow.tsx # 群聊窗口
    ├── ContactList.tsx  # 联系人列表
    ├── FavoriteList.tsx # 收藏列表
    └── CreateGroupChatModal.tsx # 创建群聊弹窗
```

### 路由结构

- `/wechat/chat` - 聊天页面
- `/wechat/contacts` - 通讯录页面
- `/wechat/favorites` - 收藏页面

### 数据模型

#### Chat 接口

```typescript
interface Chat {
  id: string;
  name: string;
  avatar?: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  isPinned: boolean;
  muted: boolean;
  type: "private" | "group";
  members?: ChatMember[]; // 群聊成员
}
```

#### Message 接口

```typescript
interface Message {
  id: string;
  chatId: string;
  type: "text" | "image" | "file" | "audio" | "video";
  content: string;
  imageUrl?: string;
  fileName?: string;
  fileSize?: string;
  timestamp: string;
  sender: {
    id: string;
    name: string;
    avatar?: string;
  };
  isRead: boolean;
}
```

## 使用说明

### 创建群聊

1. 进入聊天或通讯录页面
2. 点击搜索框旁的+号
3. 选择"发起群聊"
4. 在弹窗中选择联系人
5. 点击"完成"创建群聊
6. 自动进入群聊界面开始聊天

### 群聊聊天

1. 在聊天列表中选择群聊
2. 在群聊界面发送消息
3. 查看群聊成员信息
4. 使用群聊设置功能

## 设计亮点

1. **响应式设计**: 适配不同屏幕尺寸
2. **微信风格**: 完全还原微信界面风格
3. **流畅交互**: 平滑的动画和过渡效果
4. **类型安全**: 完整的TypeScript类型定义
5. **模块化**: 组件化设计，易于维护和扩展
6. **国际化**: 支持中英文切换
7. **状态管理**: 统一的状态管理方案

## 扩展功能

- [ ] 表情包支持
- [ ] 语音消息
- [ ] 视频通话
- [ ] 文件传输
- [ ] 群聊管理
- [ ] 消息撤回
- [ ] 消息转发
- [ ] 消息搜索
