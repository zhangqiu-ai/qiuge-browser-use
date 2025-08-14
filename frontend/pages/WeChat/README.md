# 微信功能模块

本模块完整复刻了微信桌面版的三个核心功能：聊天、通讯录和收藏。现在这三个功能作为独立的子路由页面，充分利用系统的侧边导航栏。

## 功能特性

### 🔥 聊天功能

- ✅ 聊天列表展示，支持搜索
- ✅ 实时消息显示
- ✅ 支持文本、图片、文件等多种消息类型
- ✅ 消息气泡样式，类似微信体验
- ✅ 置顶聊天、消息免打扰
- ✅ 右键菜单操作
- ✅ 未读消息数量显示

### 👥 通讯录功能

- ✅ 联系人分类管理（个人、群聊、公众号、服务号、企业微信）
- ✅ 按字母分组显示
- ✅ 搜索联系人
- ✅ 特殊功能项（新的朋友、群聊、标签等）
- ✅ 联系人详情展示

### ⭐ 收藏功能

- ✅ 多种收藏类型（文本、图片、链接、视频、音频、文件、笔记）
- ✅ 标签管理
- ✅ 搜索收藏内容
- ✅ 收藏内容预览
- ✅ 存储空间显示

## 技术架构

### 组件结构

```
WeChat/
├── Chat/
│   └── index.tsx          # 聊天页面
├── Contacts/
│   └── index.tsx          # 通讯录页面
├── Favorites/
│   └── index.tsx          # 收藏页面
├── components/
│   ├── ChatList.tsx       # 聊天列表组件
│   ├── ContactList.tsx    # 通讯录列表组件
│   ├── FavoriteList.tsx   # 收藏列表组件
│   ├── ChatWindow.tsx     # 聊天窗口组件
│   └── index.ts          # 组件导出
└── README.md             # 功能说明
```

### 状态管理

```
stores/slice/
├── useChatStore.ts        # 聊天状态管理
├── useContactStore.ts     # 联系人状态管理
└── useFavoriteStore.ts    # 收藏状态管理
```

### 数据模型

#### Chat (聊天)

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
}
```

#### Contact (联系人)

```typescript
interface Contact {
  id: string;
  name: string;
  avatar?: string;
  remark?: string;
  wechatId?: string;
  type: "person" | "group" | "official" | "service" | "enterprise";
  isStarred: boolean;
  tags: string[];
}
```

#### FavoriteItem (收藏)

```typescript
interface FavoriteItem {
  id: string;
  title: string;
  content: string;
  type: "text" | "image" | "link" | "video" | "audio" | "file" | "note";
  tags: string[];
  source: string;
  createdAt: string;
}
```

## 使用方式

1. 点击左侧导航栏的"微信"菜单
2. 展开后可以看到三个子菜单：
   - 聊天 (`/wechat/chat`)
   - 通讯录 (`/wechat/contacts`)
   - 收藏 (`/wechat/favorites`)
3. 点击对应菜单进入相应功能页面

## 样式特点

- 🎨 完全还原微信桌面版UI设计
- 📱 响应式布局，适配不同屏幕尺寸
- 🌈 符合微信品牌色彩规范
- ✨ 流畅的交互动画效果
- 🔧 支持右键菜单操作

## 数据说明

目前使用模拟数据，包含：

- 10+ 个聊天会话
- 14+ 个联系人（包含各种类型）
- 10+ 个收藏项目（包含各种类型）

## 扩展建议

1. **实时消息**：集成 WebSocket 实现实时消息推送
2. **文件上传**：添加图片、文件上传功能
3. **群聊管理**：增加群聊创建、成员管理等功能
4. **表情包**：添加表情包选择器
5. **语音消息**：支持录音和播放
6. **视频通话**：集成音视频通话功能

## 兼容性

- ✅ Chrome 88+
- ✅ Firefox 85+
- ✅ Safari 14+
- ✅ Edge 88+
