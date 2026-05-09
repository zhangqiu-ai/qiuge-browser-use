import { translate } from "@docusaurus/Translate";
import type { GlyphKind } from "@site/src/components/SiteGlyph";

export type SiteCustomFields = {
  cloudApiBaseUrl: string;
  currentVersion: string;
  latestReleaseDate: string;
  releaseNotesPath: string;
  windowsDownloadRelayPath: string;
  windowsDownloadUrl: string;
  windowsInstallerName: string;
};

export type FeatureCard = {
  bullets: string[];
  description: string;
  eyebrow: string;
  icon: GlyphKind;
  title: string;
};

export type LinkCard = {
  description: string;
  href: string;
  title: string;
};

export type FAQItem = {
  answer: string;
  question: string;
};

export const getHeroSignals = () => [
  translate({ id: "site.hero.signal.windows", message: "Windows 优先交付" }),
  translate({
    id: "site.hero.signal.localFirst",
    message: "本地优先与弱联网可用",
  }),
  translate({ id: "site.hero.signal.modules", message: "邀请码驱动模块授权" }),
  translate({
    id: "site.hero.signal.fileWorkbench",
    message: "内置文件工作台与站点传输",
  }),
];

export const getCoreFeatures = (): FeatureCard[] => [
  {
    eyebrow: translate({
      id: "site.feature.workbench.eyebrow",
      message: "Unified Workbench",
    }),
    title: translate({
      id: "site.feature.workbench.title",
      message: "统一工作台与服务器切换",
    }),
    description: translate({
      id: "site.feature.workbench.description",
      message:
        "一个服务器入口就是一个工作台。业务页面、工具页和发现页在同一个桌面壳层中切换，尽量减少重启、重登和上下文丢失。",
    }),
    bullets: [
      translate({
        id: "site.feature.workbench.bullet.restore",
        message: "记住上次停留页面与导航展开状态",
      }),
      translate({
        id: "site.feature.workbench.bullet.rollback",
        message: "远程工作台不可达时自动回退到本机工作台",
      }),
      translate({
        id: "site.feature.workbench.bullet.discovery",
        message: "发现、工具等全局模块不受服务器切换干扰",
      }),
    ],
    icon: "desktop",
  },
  {
    eyebrow: translate({
      id: "site.feature.tasks.eyebrow",
      message: "Task Collaboration",
    }),
    title: translate({
      id: "site.feature.tasks.title",
      message: "任务协同与看板",
    }),
    description: translate({
      id: "site.feature.tasks.description",
      message:
        "常规任务和循环任务拆分授权，任务创建、查看、编辑统一到同一工作模态，卡片看板、附件预览和任务池更适合持续推进制造业务。",
    }),
    bullets: [
      translate({
        id: "site.feature.tasks.bullet.modal",
        message: "双击进入只读详情，原地切换编辑态",
      }),
      translate({
        id: "site.feature.tasks.bullet.kanban",
        message: "看板列位和任务池状态本地与服务端双重持久化",
      }),
      translate({
        id: "site.feature.tasks.bullet.attachments",
        message: "卡片中直接预览附件与摘要",
      }),
    ],
    icon: "task",
  },
  {
    eyebrow: translate({
      id: "site.feature.modules.eyebrow",
      message: "Business Modules",
    }),
    title: translate({
      id: "site.feature.modules.title",
      message: "模具、项目、产品、客户等业务模块",
    }),
    description: translate({
      id: "site.feature.modules.description",
      message:
        "面向制造团队的核心对象管理已覆盖模具管理、模具开发、改模管理、项目、产品、客户、供应商、材料等工作区。",
    }),
    bullets: [
      translate({
        id: "site.feature.modules.bullet.modal",
        message: "统一查看态与编辑态，不再拆多层抽屉和弹窗",
      }),
      translate({
        id: "site.feature.modules.bullet.links",
        message: "关联对象可在同一工作模态内切换查看",
      }),
      translate({
        id: "site.feature.modules.bullet.versions",
        message: "模具与产品支持版本记录与恢复",
      }),
    ],
    icon: "modules",
  },
  {
    eyebrow: translate({
      id: "site.feature.file.eyebrow",
      message: "File Workbench",
    }),
    title: translate({
      id: "site.feature.file.title",
      message: "Windows 优先的文件工作台",
    }),
    description: translate({
      id: "site.feature.file.description",
      message:
        "工具工作区内置文件助手和局域网助手，覆盖本地整理、站点连接、远端浏览、传输队列以及常见文件类型的应用内预览与编辑。",
    }),
    bullets: [
      translate({
        id: "site.feature.file.bullet.preview",
        message: "PDF、表格、Word、代码、JSON、图片、音视频均可工作台内打开",
      }),
      translate({
        id: "site.feature.file.bullet.transfer",
        message: "FTP / FTPS / SFTP 双栏传输与同步浏览",
      }),
      translate({
        id: "site.feature.file.bullet.remoteSave",
        message: "远端文件先写本地工作副本，再回写远端",
      }),
    ],
    icon: "file",
  },
  {
    eyebrow: translate({
      id: "site.feature.access.eyebrow",
      message: "Access Control",
    }),
    title: translate({
      id: "site.feature.access.title",
      message: "邀请码驱动的离线授权",
    }),
    description: translate({
      id: "site.feature.access.description",
      message:
        "模块开放状态由邀请码档位与本地激活记录共同决定，适合需要离线授权、弱联网部署和按模块售卖的桌面业务软件场景。",
    }),
    bullets: [
      translate({
        id: "site.feature.access.bullet.tiers",
        message: "免费、PLUS、PRO 档位按子模块精细开关",
      }),
      translate({
        id: "site.feature.access.bullet.refresh",
        message: "管理员切换邀请码后会话内静默刷新权限",
      }),
      translate({
        id: "site.feature.access.bullet.boundaries",
        message: "菜单、路由与接口权限保持同一授权边界",
      }),
    ],
    icon: "access",
  },
  {
    eyebrow: translate({
      id: "site.feature.desktop.eyebrow",
      message: "Desktop Quality",
    }),
    title: translate({
      id: "site.feature.desktop.title",
      message: "本地优先与桌面稳定性",
    }),
    description: translate({
      id: "site.feature.desktop.description",
      message:
        "应用内置数据库与服务能力，启动时优先恢复会话和工作台状态，对长时运行、弱网络和本地数据场景做了持续优化。",
    }),
    bullets: [
      translate({
        id: "site.feature.desktop.bullet.welcome",
        message: "欢迎页承接启动过程，减少白屏和硬切换",
      }),
      translate({
        id: "site.feature.desktop.bullet.session",
        message: "服务器短暂未就绪时自动保留并重试会话",
      }),
      translate({
        id: "site.feature.desktop.bullet.cache",
        message: "大文件预览优先复用缓存和主进程描述符",
      }),
    ],
    icon: "command",
  },
];

export const getScenarioCards = () => [
  {
    title: translate({
      id: "site.scenario.moldFactory.title",
      message: "模具厂与制造团队日常协作",
    }),
    description: translate({
      id: "site.scenario.moldFactory.description",
      message:
        "围绕模具、项目、产品、客户与任务形成统一工作台，减少 Excel、聊天、共享盘和多个本地工具之间来回切换。",
    }),
    bullets: [
      translate({
        id: "site.scenario.moldFactory.bullet.tasks",
        message: "任务和业务对象在同一桌面流程中联动",
      }),
      translate({
        id: "site.scenario.moldFactory.bullet.detail",
        message: "详情查看、编辑、版本记录与附件处理集中到统一模态",
      }),
      translate({
        id: "site.scenario.moldFactory.bullet.permissions",
        message: "模块授权与管理员权限边界清晰",
      }),
    ],
    icon: "team" as GlyphKind,
  },
  {
    title: translate({
      id: "site.scenario.fileOps.title",
      message: "文件流转与远端站点管理",
    }),
    description: translate({
      id: "site.scenario.fileOps.description",
      message:
        "面向本地文件、远端目录和生产资料流转，统一完成连接、浏览、拖放传输、预览、编辑、同步浏览和快捷路径管理。",
    }),
    bullets: [
      translate({
        id: "site.scenario.fileOps.bullet.transfer",
        message: "上传、下载、覆盖决策和失败重试全部在同一队列中追踪",
      }),
      translate({
        id: "site.scenario.fileOps.bullet.quickPreview",
        message: "常见文件格式无需跳出应用即可查看或处理",
      }),
      translate({
        id: "site.scenario.fileOps.bullet.restore",
        message: "最近站点、路径和同步浏览状态可自动恢复",
      }),
    ],
    icon: "sync" as GlyphKind,
  },
  {
    title: translate({
      id: "site.scenario.localFirst.title",
      message: "本地部署、弱联网与模块售卖场景",
    }),
    description: translate({
      id: "site.scenario.localFirst.description",
      message:
        "适合需要离线授权、本地数据库、弱联网运行和桌面端长期使用的业务软件场景，不依赖持续联网才能保障核心流程。",
    }),
    bullets: [
      translate({
        id: "site.scenario.localFirst.bullet.license",
        message: "邀请码激活历史与模块快照保存在本地数据库",
      }),
      translate({
        id: "site.scenario.localFirst.bullet.recover",
        message: "重启后优先恢复会话、服务器入口和工作台上下文",
      }),
      translate({
        id: "site.scenario.localFirst.bullet.windows",
        message: "Windows 环境是当前交付优先目标",
      }),
    ],
    icon: "access" as GlyphKind,
  },
];

export const getQuickLinks = (): LinkCard[] => [
  {
    title: translate({ id: "site.links.overview.title", message: "产品概览" }),
    description: translate({
      id: "site.links.overview.description",
      message: "先理解秋割助手的定位、适用团队和整体信息架构。",
    }),
    href: "/docs/intro",
  },
  {
    title: translate({
      id: "site.links.quickStart.title",
      message: "快速开始",
    }),
    description: translate({
      id: "site.links.quickStart.description",
      message: "从安装、登录到进入第一个工作台的最短上手路径。",
    }),
    href: "/docs/getting-started",
  },
  {
    title: translate({
      id: "site.links.fileWorkbench.title",
      message: "文件工作台",
    }),
    description: translate({
      id: "site.links.fileWorkbench.description",
      message: "查看工具工作区、预览能力和站点传输的核心交互。",
    }),
    href: "/docs/file-workbench",
  },
];

export const getReleaseHighlights = () => [
  {
    version: "0.3.6",
    title: translate({
      id: "site.release.v0360.title",
      message: "网站后台支持中英文切换，官网下载入口更顺手",
    }),
    description: translate({
      id: "site.release.v0360.description",
      message:
        "网站后台补齐中英文切换、控制台分区整理和下载入口细节，官网与后台体验开始一起收口。",
    }),
  },
  {
    version: "0.3.5",
    title: translate({
      id: "site.release.v0350.title",
      message: "云端管理后台与 AI 图片编辑同步上线",
    }),
    description: translate({
      id: "site.release.v0350.description",
      message:
        "云端管理后台、邮箱验证码流程和 AI 图片编辑链路一起落地，桌面端开始具备更完整的平台管理能力。",
    }),
  },
  {
    version: "0.3.4",
    title: translate({
      id: "site.release.v0340.title",
      message: "AI 图片查看、标注与生产稳定性一起升级",
    }),
    description: translate({
      id: "site.release.v0340.description",
      message:
        "AI 助手补齐图片画廊、轻量标注编辑与会话稳定性，文件工作区和官网发布链路也继续收敛。",
    }),
  },
  {
    version: "0.3.3",
    title: translate({
      id: "site.release.v0330.title",
      message: "翻译 Agent 与桌面自动更新正式可用",
    }),
    description: translate({
      id: "site.release.v0330.description",
      message:
        "翻译 Agent、滑词翻译和桌面自动更新上线，AI 助手正式从聊天入口扩展成持续可用的工具工作台。",
    }),
  },
];

export const getFAQItems = (): FAQItem[] => [
  {
    question: translate({
      id: "site.faq.platform.question",
      message: "当前最优先支持哪个平台？",
    }),
    answer: translate({
      id: "site.faq.platform.answer",
      message:
        "当前交付明确以 Windows 为优先目标，包括打包、安装、文件预览和本地文件系统交互。其他桌面平台可运行部分能力，但官网不把它们描述为首要路径。",
    }),
  },
  {
    question: translate({
      id: "site.faq.auth.question",
      message: "是否必须联网或在线授权才能使用？",
    }),
    answer: translate({
      id: "site.faq.auth.answer",
      message:
        "不是。秋割助手的模块开放状态由邀请码配置和本地数据库中的激活记录共同决定，适合需要离线授权、局域网部署或弱联网运行的场景。",
    }),
  },
  {
    question: translate({
      id: "site.faq.file.question",
      message: "工具工作区能处理哪些文件和传输场景？",
    }),
    answer: translate({
      id: "site.faq.file.answer",
      message:
        "当前已覆盖本地文件整理、FTP / FTPS / SFTP 站点连接、双栏浏览、上传下载队列、同步浏览，以及 PDF、表格、Word、代码、JSON、图片和音视频等应用内打开能力。",
    }),
  },
  {
    question: translate({
      id: "site.faq.modules.question",
      message: "业务模块是固定的，还是可以按套餐控制？",
    }),
    answer: translate({
      id: "site.faq.modules.answer",
      message:
        "模块由邀请码档位控制，并且已经细化到子模块粒度。常规任务、循环任务、模具、产品、客户、聊天和权限相关模块都可以按布尔开关决定是否开放。",
    }),
  },
  {
    question: translate({
      id: "site.faq.data.question",
      message: "本地数据与会话恢复表现如何？",
    }),
    answer: translate({
      id: "site.faq.data.answer",
      message:
        "应用内置数据库与本地状态持久化能力。重启后会优先恢复最近使用的工作台、导航展开状态、活跃站点以及部分工具页上下文，减少重复进入流程。",
    }),
  },
  {
    question: translate({
      id: "site.faq.download.question",
      message: "官网主要提供什么形式的下载入口？",
    }),
    answer: translate({
      id: "site.faq.download.answer",
      message:
        "首版官网把 Windows 安装包作为主 CTA，并在下载页展示当前版本号、安装包名称、最近更新时间和更新日志入口。",
    }),
  },
];
