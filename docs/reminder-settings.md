# 任务提醒设置功能说明

## 概述

任务提醒设置功能允许用户精细化配置任务到期提醒的行为，包括检查周期、弹窗提醒和提醒时机等参数。

## 功能位置

在"工作任务"页面，点击右上角的"设置"按钮，选择"提醒设置"标签页。

## 配置参数

### 1. 检查周期设置

- **定时检查周期**：系统定期检查任务到期情况的时间间隔
  - 单位：分钟
  - 范围：1-1440 分钟（1 分钟到 24 小时）
  - 默认值：30 分钟
  - 建议：15-60 分钟之间

### 2. 弹窗提醒设置

- **启用弹窗提醒**：是否在任务到期时弹出桌面通知窗口
  - 默认：开启
  - 说明：关闭后将不会显示桌面弹窗，但仍会在应用内显示提醒

- **自动关闭时间**：弹窗自动关闭的时间
  - 单位：秒
  - 范围：0-3600 秒（0 秒到 1 小时）
  - 默认值：0（永不自动关闭）
  - 特殊值：0 表示永不自动关闭，需要手动关闭

- **声音提醒**：弹窗时是否播放提示音
  - 默认：开启
  - 说明：开启后在弹窗显示时会播放系统提示音

### 3. 提醒时机设置

- **临近提醒天数**：距离截止日期多少天时开始提醒
  - 单位：天
  - 范围：1-30 天
  - 默认值：3 天
  - 说明：任务进入"临近"状态的天数阈值

- **紧急提醒天数**：距离截止日期多少天时标记为紧急
  - 单位：天
  - 范围：0-29 天
  - 默认值：1 天
  - 说明：任务进入"紧急"状态的天数阈值
  - 限制：必须小于临近提醒天数

## 使用方式

### 用户界面操作

1. 打开"工作任务"页面
2. 点击页面右上角的"设置"按钮（齿轮图标）
3. 在弹出的设置面板中，选择"提醒设置"标签页
4. 根据需要调整各项参数
5. 点击"保存设置"按钮保存更改
6. 如需恢复默认值，点击"恢复默认"按钮

### 程序化访问

开发人员可以通过 `useReminderSettings` Hook 访问和修改提醒设置：

```typescript
import { useReminderSettings } from "@/hooks/slice/useReminderSettings";

function MyComponent() {
  const { settings, loading, saveSettings, resetSettings } =
    useReminderSettings();

  // 读取当前设置
  console.log(settings.checkIntervalMinutes);

  // 修改设置
  saveSettings({
    ...settings,
    checkIntervalMinutes: 15,
    enablePopupReminder: true,
  });

  // 恢复默认设置
  resetSettings();
}
```

## 存储机制

- 所有设置保存在浏览器的 `localStorage` 中
- 存储键：`job_task_reminder_settings`
- 持久化存储，关闭浏览器后设置仍然保留

## 默认配置

```typescript
{
  checkIntervalMinutes: 30,        // 30 分钟检查一次
  enablePopupReminder: true,        // 启用弹窗提醒
  popupAutoCloseSeconds: 0,         // 永不自动关闭
  approachingDays: 3,               // 3 天内视为临近
  urgentDays: 1,                    // 1 天内视为紧急
  enableSoundAlert: true,           // 启用声音提醒
}
```

## 注意事项

1. **检查周期**：较短的检查周期会更及时地发现到期任务，但会增加系统负担
2. **弹窗关闭时间**：设置为 0 时弹窗将保持显示直到手动关闭，适合重要任务提醒
3. **提醒天数**：紧急提醒天数必须小于临近提醒天数，系统会在保存时验证
4. **声音提醒**：确保系统音量已开启，否则无法听到提示音

## 与循环任务的关系

循环任务有自己独立的提醒设置（在创建/编辑循环任务时配置），这些设置仅影响常规工作任务的提醒行为。

## 技术实现

### 文件结构

```
frontend/
├── pages/JobTasks/RegularTasks/components/
│   ├── JobTaskSettings.tsx           # 设置面板主组件
│   └── ReminderSettings.tsx          # 提醒设置组件
└── hooks/slice/
    └── useReminderSettings.ts        # 提醒设置 Hook
```

### 类型定义

```typescript
interface ReminderSettingsData {
  checkIntervalMinutes: number;
  enablePopupReminder: boolean;
  popupAutoCloseSeconds: number;
  approachingDays: number;
  urgentDays: number;
  enableSoundAlert: boolean;
}
```

## 未来改进方向

1. 支持不同优先级任务使用不同的提醒参数
2. 支持自定义提示音
3. 支持更多提醒方式（邮件、短信等）
4. 支持工作时间/非工作时间不同的提醒策略
5. 支持提醒历史记录查看

## 更新日志

- 2025-12-24: 初始版本发布，包含基本的提醒参数配置功能
