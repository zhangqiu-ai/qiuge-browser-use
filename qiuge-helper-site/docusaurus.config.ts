import fs from "node:fs";
import path from "node:path";
import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const rootPackagePath = path.resolve(__dirname, "..", "package.json");
const rootPackage = JSON.parse(fs.readFileSync(rootPackagePath, "utf8")) as {
  version: string;
};

const currentVersion = rootPackage.version;
const currentReleaseNotePath = path.resolve(
  __dirname,
  "..",
  "docs",
  "app-changes",
  `${currentVersion}.md`,
);
const currentReleaseNote = fs.existsSync(currentReleaseNotePath)
  ? fs.readFileSync(currentReleaseNotePath, "utf8")
  : "";
const releaseDateMatch = currentReleaseNote.match(/发布日期：([0-9-]+)/);
const latestReleaseDate = releaseDateMatch?.[1] ?? "2026-04-26";
const downloadBaseUrl = "https://download.qiugeapp.zhangqiu.pro";
const cloudApiBaseUrl = "https://qiugeapi.zhangqiu.pro";
const windowsInstallerName = `QiuGe-Helper-Setup-${currentVersion}.exe`;
const windowsDownloadUrl = `${downloadBaseUrl}/${windowsInstallerName}`;
const windowsDownloadRelayPath = `/download/windows?version=${currentVersion}`;
const releaseSlugByVersion: Record<string, string> = {
  "0.3.43": "/updates/v0.3.43-navigation-feedback-and-sync-polish",
  "0.3.42": "/updates/v0.3.42-file-dialog-input-overflow-fix",
  "0.3.41": "/updates/v0.3.41-shell-and-ai-assistant-polish",
  "0.3.40": "/updates/v0.3.40-workspace-shell-rails",
  "0.3.39": "/updates/v0.3.39-quotation-template-ai-and-layout-polish",
  "0.3.38": "/updates/v0.3.38-quotation-export-preferences",
  "0.3.37": "/updates/v0.3.37-quotation-image-export-and-material-presets",
  "0.3.36": "/updates/v0.3.36-ai-quotation-drafts-and-agent-permissions",
  "0.3.35": "/updates/v0.3.35-sync-assistant-and-safe-scheduling",
  "0.3.33": "/updates/v0.3.33-agent-workbench-and-file-assistant-polish",
  "0.3.22": "/updates/v0.3.22-folder-actions-and-feedback-visibility",
  "0.3.21": "/updates/v0.3.21-ai-image-preview-and-lan-media-fix",
  "0.3.20": "/updates/v0.3.20-feedback-screenshot-paste-and-site-history",
  "0.3.19": "/updates/v0.3.19-feedback-window-and-lan-attachment-fix",
  "0.3.18": "/updates/v0.3.18-feedback-window-and-offline-workspace-join",
  "0.3.17": "/updates/v0.3.17-shared-workspace-join-polish",
  "0.3.16": "/updates/v0.3.16-shared-workspace-entry-and-image-updates",
  "0.3.15": "/updates/v0.3.15-image-home-and-inline-editor",
  "0.3.14": "/updates/v0.3.14-login-and-workspace-join-flow",
  "0.3.13": "/updates/v0.3.13-lan-workspace-access-and-members",
  "0.3.12": "/updates/v0.3.12-auto-save-settings-and-lighter-workbench",
  "0.3.11": "/updates/v0.3.11-local-authorization-and-admin-pages-refresh",
  "0.3.10": "/updates/v0.3.10-windows-release-automation",
  "0.3.9": "/updates/v0.3.9-image-editing-and-changelog-sync",
  "0.3.8": "/updates/v0.3.8-profile-and-provider-catalog",
  "0.3.7": "/updates/v0.3.7-subscription-and-offline-mode",
  "0.3.6": "/updates/v0.3.6-admin-console-and-bilingual-site",
  "0.3.5": "/updates/v0.3.5-cloud-admin-and-image-editing",
  "0.3.4": "/updates/v0.3.4-ai-gallery-and-production-stability",
  "0.3.3": "/updates/v0.3.3-translation-agent-and-auto-update",
  "0.3.2": "/updates/v0.3.2-ai-workbench-and-translation",
  "0.3.1": "/updates/v0.3.1-real-multimodel-chat",
  "0.3.0": "/updates/v0.3.0-chat-search-and-unread-dock",
  "0.2.19": "/updates/v0.2.19-file-workbench-upgrade",
  "0.2.18": "/updates/v0.2.18-tools-workspace",
  "0.2.17": "/updates/v0.2.17-session-recovery",
  "0.2.16": "/updates/v0.2.16-versioned-records-and-chat-actions",
};

function getSitemapPriority(pathname: string): number {
  if (pathname === "/" || pathname === "/en/") {
    return 1.0;
  }

  if (
    ["/product", "/solutions", "/download", "/faq", "/docs/intro"].includes(
      pathname,
    ) ||
    [
      "/en/product",
      "/en/solutions",
      "/en/download",
      "/en/faq",
      "/en/docs/intro",
    ].includes(pathname)
  ) {
    return 0.9;
  }

  if (pathname.startsWith("/docs/") || pathname.startsWith("/en/docs/")) {
    return 0.8;
  }

  if (pathname === "/updates" || pathname === "/en/updates") {
    return 0.7;
  }

  if (pathname.startsWith("/updates/") || pathname.startsWith("/en/updates/")) {
    return 0.6;
  }

  return 0.5;
}

function getSitemapChangefreq(pathname: string) {
  if (pathname === "/" || pathname === "/en/") {
    return "daily" as const;
  }

  if (pathname === "/updates" || pathname === "/en/updates") {
    return "daily" as const;
  }

  if (pathname.startsWith("/updates/") || pathname.startsWith("/en/updates/")) {
    return "monthly" as const;
  }

  return "weekly" as const;
}

const config: Config = {
  title: "QiuGe Helper",
  tagline: "制造团队桌面工作台",
  favicon: "img/qiuge-mark.svg",

  future: {
    v4: true,
  },

  url: "https://qiugeapp.zhangqiu.pro",
  baseUrl: "/",
  organizationName: "zhangqiu-ai",
  projectName: "qiuge-helper",

  onBrokenLinks: "throw",
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "throw",
    },
  },

  i18n: {
    defaultLocale: "zh-Hans",
    locales: ["zh-Hans", "en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          editUrl:
            "https://github.com/zhangqiu-ai/qiuge-helper/tree/main/qiuge-helper-site/",
          routeBasePath: "docs",
        },
        blog: {
          routeBasePath: "updates",
          blogTitle: "更新日志",
          blogDescription: "记录秋割助手每个版本里用户真正能看到的变化。",
          blogSidebarCount: "ALL",
          blogSidebarTitle: "最近更新",
          showReadingTime: false,
          feedOptions: {
            type: ["rss", "atom"],
            xslt: true,
          },
          editUrl:
            "https://github.com/zhangqiu-ai/qiuge-helper/tree/main/qiuge-helper-site/",
          onInlineTags: "warn",
          onInlineAuthors: "warn",
          onUntruncatedBlogPosts: "ignore",
        },
        theme: {
          customCss: "./src/css/custom.css",
        },
        sitemap: {
          ignorePatterns: ["/admin", "/admin/**", "/en/admin", "/en/admin/**"],
          lastmod: "date",
          createSitemapItems: async ({
            defaultCreateSitemapItems,
            ...params
          }) => {
            const items = await defaultCreateSitemapItems(params);

            return items.map((item) => {
              const pathname = new URL(item.url).pathname;

              return {
                ...item,
                changefreq: getSitemapChangefreq(pathname),
                priority: getSitemapPriority(pathname),
              };
            });
          },
        },
      } satisfies Preset.Options,
    ],
  ],

  customFields: {
    currentVersion,
    cloudApiBaseUrl,
    latestReleaseDate,
    windowsDownloadRelayPath,
    windowsDownloadUrl,
    windowsInstallerName,
    releaseNotesPath: releaseSlugByVersion[currentVersion] ?? "/updates",
  },

  themeConfig: {
    image: "img/qiuge-social-card.png",
    colorMode: {
      defaultMode: "light",
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: "QiuGe Helper",
      logo: {
        alt: "QiuGe Helper mark",
        src: "img/qiuge-mark.svg",
      },
      items: [
        {
          type: "docSidebar",
          sidebarId: "guideSidebar",
          position: "left",
          label: "文档",
        },
        { to: "/product", label: "产品", position: "left" },
        { to: "/solutions", label: "场景", position: "left" },
        { to: "/download", label: "下载", position: "left" },
        { to: "/updates", label: "更新", position: "left" },
        { to: "/faq", label: "FAQ", position: "left" },
        {
          type: "localeDropdown",
          position: "right",
        },
        {
          href: "https://github.com/zhangqiu-ai/qiuge-helper",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "产品",
          items: [
            {
              label: "产品能力",
              to: "/product",
            },
            {
              label: "适用场景",
              to: "/solutions",
            },
          ],
        },
        {
          title: "资源",
          items: [
            {
              label: "快速开始",
              to: "/docs/intro",
            },
            {
              label: "Windows 下载",
              to: "/download",
            },
            {
              label: "更新日志",
              to: "/updates",
            },
          ],
        },
        {
          title: "更多",
          items: [
            {
              label: "FAQ",
              to: "/faq",
            },
            {
              label: "GitHub",
              href: "https://github.com/zhangqiu-ai/qiuge-helper",
            },
            {
              label: "问题反馈",
              href: "https://github.com/zhangqiu-ai/qiuge-helper/issues",
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} QiuGe Helper. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.oneDark,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
