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
  translate({ id: "site.hero.signal.windows", message: "Windows 优先" }),
  translate({
    id: "site.hero.signal.localFirst",
    message: "本地优先与弱联网可用",
  }),
  translate({ id: "site.hero.signal.modules", message: "邀请码模块授权" }),
  translate({
    id: "site.hero.signal.fileWorkbench",
    message: "文件工作台与站点传输",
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
      message: "工作台切换和统一桌面壳层",
    }),
    description: translate({
      id: "site.feature.workbench.description",
      message:
        "每个服务器入口对应一个工作台。业务页面、工具页和发现页都留在同一个桌面壳层里，减少重登和上下文丢失。",
    }),
    bullets: [
      translate({
        id: "site.feature.workbench.bullet.restore",
        message: "记住上次页面和导航展开状态",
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
      message: "任务推进和看板协同",
    }),
    description: translate({
      id: "site.feature.tasks.description",
      message:
        "常规任务和循环任务分开授权，新建、查看、编辑收进同一工作模态。看板、附件预览和任务池围绕持续推进的制造任务设计。",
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
      message: "模具、项目、产品和客户模块",
    }),
    description: translate({
      id: "site.feature.modules.description",
      message:
        "当前版本已经覆盖制造团队常用的模具、模具开发、改模、项目、产品、客户、供应商和材料。",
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
      message: "Windows 文件工作台",
    }),
    description: translate({
      id: "site.feature.file.description",
      message:
        "工具工作区把文件助手和局域网助手放在一起，处理本地整理、站点连接、远端浏览、传输队列和应用内预览编辑。",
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
      message: "邀请码离线授权",
    }),
    description: translate({
      id: "site.feature.access.description",
      message:
        "本地或离线账号会按邀请码档位和本地激活记录决定模块范围，适合弱联网部署和按模块交付的桌面业务场景。",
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
      message: "本地优先和桌面稳定性",
    }),
    description: translate({
      id: "site.feature.desktop.description",
      message:
        "应用带本地数据库和服务能力，启动时会先恢复会话和工作台状态，更适合长时运行、弱网络和本地数据场景。",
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
        "把模具、项目、产品、客户和任务放进同一工作台，少在 Excel、聊天、共享盘和多个本地工具之间来回切换。",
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
        "在一个工具工作区里处理站点连接、远端目录、本地文件、拖放传输、预览、编辑和同步浏览。",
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
        "适合需要本地数据库、弱联网运行、离线授权和 Windows 桌面交付的业务软件场景。",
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
      message: "先看产品定位、能力边界和适用团队。",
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
      message: "按最短路径完成安装、登录和第一次进入工作台。",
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
      message: "了解工具工作区、文件预览和站点传输怎么协同。",
    }),
    href: "/docs/file-workbench",
  },
];

export const getReleaseHighlights = () => [
  {
    version: "0.3.43",
    title: translate({
      id: "site.release.v0343.title",
      message: "左侧导航、反馈截图和同步助手继续打磨",
    }),
    description: translate({
      id: "site.release.v0343.description",
      message:
        "左侧导航动画不再冒出横向滚动条，反馈截图可点开大图查看，同步助手也补齐扫描态和逐步执行状态。",
    }),
  },
  {
    version: "0.3.42",
    title: translate({
      id: "site.release.v0342.title",
      message: "文件新建弹窗输入框不再溢出",
    }),
    description: translate({
      id: "site.release.v0342.description",
      message:
        "文件助手和局域网助手中新建文件、新建目录时，输入框右侧边界已经收稳，不会再超出弹窗范围。",
    }),
  },
  {
    version: "0.3.41",
    title: translate({
      id: "site.release.v0341.title",
      message: "桌面壳层继续收紧，AI 助手边界更稳",
    }),
    description: translate({
      id: "site.release.v0341.description",
      message:
        "标题栏拖拽区、左侧导航和底部账户区继续压缩空白，AI 助手对话页的侧栏边界和输入区也重新对齐。",
    }),
  },
  {
    version: "0.3.40",
    title: translate({
      id: "site.release.v0340.title",
      message: "三栏工作区壳层上线，桌面标题栏交互更稳",
    }),
    description: translate({
      id: "site.release.v0340.description",
      message:
        "桌面工作区升级为左导航、中间主区、右侧辅助栏三栏结构，栏位宽度可调，标题栏拖拽和窗口控制也更稳定。",
    }),
  },
  {
    version: "0.3.39",
    title: translate({
      id: "site.release.v0339.title",
      message: "报价模板 AI 草稿上线，搜索和工作台继续打磨",
    }),
    description: translate({
      id: "site.release.v0339.description",
      message:
        "报价模板支持基本信息字段和 AI 草稿协作，全项目中文拼音搜索落地，工具工作台与报价页的交互细节也继续收紧。",
    }),
  },
  {
    version: "0.3.38",
    title: translate({
      id: "site.release.v0338.title",
      message: "报价导出偏好保存，材料输入继续打磨",
    }),
    description: translate({
      id: "site.release.v0338.description",
      message:
        "报价图片导出新增偏好方案、图片选择和字号控制，报价基础信息与材料预制导入也补齐了更贴近实际业务的输入与错误提示。",
    }),
  },
  {
    version: "0.3.37",
    title: translate({
      id: "site.release.v0337.title",
      message: "报价图片导出上线，材料预制导入补齐",
    }),
    description: translate({
      id: "site.release.v0337.description",
      message:
        "报价页新增可复制的图片版式编辑器，塑料和钢料管理切到轻量管理页，并支持常用材料预制导入。",
    }),
  },
  {
    version: "0.3.36",
    title: translate({
      id: "site.release.v0336.title",
      message: "报价 AI 草稿接入正式工作流，Agent 权限控制补齐",
    }),
    description: translate({
      id: "site.release.v0336.description",
      message:
        "报价管理接进 AI 业务草稿链路，Agent 增加权限模式和受控删除能力，报价工作台的测算与模板细节也继续打磨。",
    }),
  },
  {
    version: "0.3.35",
    title: translate({
      id: "site.release.v0335.title",
      message: "同步助手上线，SMB 与报价工作台继续补强",
    }),
    description: translate({
      id: "site.release.v0335.description",
      message:
        "工具页新增可定时执行的同步助手，Windows SMB 共享连接更直接，报价详情、附件和历史浏览也继续收紧到同一条工作流。",
    }),
  },
  {
    version: "0.3.33",
    title: translate({
      id: "site.release.v0333.title",
      message: "AI智能体工作台上线，文件助手交互继续补强",
    }),
    description: translate({
      id: "site.release.v0333.description",
      message:
        "AI 助手新增 Agent 工作台、业务编辑草稿和浏览器调试桥，文件助手的新建目录与拖拽投放提示也一起补齐。",
    }),
  },
  {
    version: "0.3.22",
    title: translate({
      id: "site.release.v0322.title",
      message: "文件助手支持建目录与上移投放，反馈窗口不再挡住操作",
    }),
    description: translate({
      id: "site.release.v0322.description",
      message:
        "文件助手可直接新建目录，文件和文件夹也能拖到上一级目录，反馈窗口添加截图后底部操作区保持可见。",
    }),
  },
  {
    version: "0.3.20",
    title: translate({
      id: "site.release.v0320.title",
      message: "反馈截图粘贴更顺手，官网更新记录补齐",
    }),
    description: translate({
      id: "site.release.v0320.description",
      message:
        "意见反馈窗口可以更直接地粘贴截图，官网也补齐近期版本记录和首页更新摘要。",
    }),
  },
  {
    version: "0.3.19",
    title: translate({
      id: "site.release.v0319.title",
      message: "意见反馈窗口补齐，局域网附件接收更稳",
    }),
    description: translate({
      id: "site.release.v0319.description",
      message:
        "应用内可以直接填写反馈类型、复现步骤和附件信息，局域网聊天接收附件的二进制处理也更稳定。",
    }),
  },
  {
    version: "0.3.18",
    title: translate({
      id: "site.release.v0318.title",
      message: "使用反馈入口上线，离线账号也能加入共享工作台",
    }),
    description: translate({
      id: "site.release.v0318.description",
      message:
        "头像菜单新增独立反馈窗口，离线使用可携带工作台邀请码进入共享工作台，窄窗口下的文件表格也更顺手。",
    }),
  },
  {
    version: "0.3.17",
    title: translate({
      id: "site.release.v0317.title",
      message: "共享工作台加入路径更直接，默认工作台管理更稳",
    }),
    description: translate({
      id: "site.release.v0317.description",
      message:
        "登录页可先带连接地址和邀请码进入共享工作台，默认工作台成员管理和资料保留也更稳定。",
    }),
  },
  {
    version: "0.3.16",
    title: translate({
      id: "site.release.v0316.title",
      message: "登录页可直接发起共享工作台加入，图片流程继续补强",
    }),
    description: translate({
      id: "site.release.v0316.description",
      message:
        "共享工作台入口前移到登录页，图片生成与编辑的衔接、默认工作台管理和切换稳定性也一起增强。",
    }),
  },
  {
    version: "0.3.15",
    title: translate({
      id: "site.release.v0315.title",
      message: "AI 图片首页和页面内编辑链路打通",
    }),
    description: translate({
      id: "site.release.v0315.description",
      message:
        "图片入口、历史区、编辑工具条和耗时反馈连成一条路径，生成与编辑过程能继续回到对话里查看。",
    }),
  },
  {
    version: "0.3.14",
    title: translate({
      id: "site.release.v0314.title",
      message: "登录、离线使用和共享工作台加入流程重新拆清",
    }),
    description: translate({
      id: "site.release.v0314.description",
      message:
        "在线登录不再混入工作台邀请码，个人离线可直接进入，管理员也能一键复制完整连接信息发给成员。",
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
        "当前交付以 Windows 为优先目标，打包、安装、文件预览和本地文件系统交互都按 Windows 验收。其他桌面平台能运行部分能力，但不是官网主路径。",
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
        "不需要。秋割助手会按邀请码配置和本地数据库里的激活记录决定模块范围，适合离线授权、局域网部署和弱联网运行。",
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
        "当前已经覆盖本地文件整理、FTP / FTPS / SFTP 站点连接、双栏浏览、上传下载队列、同步浏览，以及 PDF、表格、Word、代码、JSON、图片和音视频的应用内打开。",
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
        "模块按邀请码档位控制，并且已经细化到子模块粒度。常规任务、循环任务、模具、产品、客户、聊天和权限相关模块都能单独开关。",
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
        "应用自带数据库和本地状态持久化。重启后会先恢复最近使用的工作台、导航展开状态、活跃站点和部分工具页上下文。",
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
        "官网把 Windows 安装包放在主下载入口，下载页会直接展示当前版本号、安装包名称、发布日期和更新日志入口。",
    }),
  },
];
