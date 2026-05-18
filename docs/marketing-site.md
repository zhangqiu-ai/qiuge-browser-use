# 官网宣传站

本仓库包含一个独立的 Docusaurus 子项目 `qiuge-helper-site/`，用于承载：

- 官网首页与产品介绍
- 下载页
- FAQ
- 产品文档
- 更新日志
- 独立后台入口 `/admin`，用于平台运营，不作为前台宣传导航的一部分

## 目录位置

- 站点工程：`qiuge-helper-site/`
- React 页面：`qiuge-helper-site/src/pages/`
- 产品文档：`qiuge-helper-site/docs/`
- 更新日志：`qiuge-helper-site/blog/`
- 公众号素材归档：`qiuge-helper-site/wechat/`
- 英文镜像：`qiuge-helper-site/i18n/en/`
- 宣传素材：`qiuge-helper-site/static/img/`

## 常用命令

在仓库根目录执行：

```bash
npm run site:dev
npm run site:build
npm run site:serve
```

也可以直接进入子项目执行：

```bash
cd qiuge-helper-site
npm run start
npm run build
npm run serve
```

## 线上部署

- 生产站点部署在 Cloudflare Pages：`https://qiugeapp.zhangqiu.pro`
- Cloudflare Pages 构建命令：`npm run build`
- Cloudflare Pages 输出目录：`build`
- 自定义域名：`qiugeapp.zhangqiu.pro`
- Windows 安装包下载使用 Cloudflare R2 自定义域名
  `https://download.qiugeapp.zhangqiu.pro/`，不随官网静态站点一起托管。
- 后台管理页仍由 Docusaurus 静态站点承载，但公共官网导航和页脚不暴露入口；运营人员直接访问 `/admin` 并通过平台账号 + Cloud admin token 登录，可在账号分区调整账号类型、单账号模块授权覆盖和账号额度覆盖。
- Agent-ready 发现能力也由这个 Pages 站点承载：`robots.txt`、`_headers`、`/.well-known/api-catalog`、OpenAPI、Agent Skills discovery，以及 `functions/_middleware.js` 提供的 Markdown content negotiation。
- SEO 与收录边界也在这个 Pages 站点侧维护：`robots.txt`、`sitemap.xml`、首页与内容页结构化数据、`/admin` 的 noindex/noarchive，以及社交分享图。

## 版本与内容来源

- 下载页版本号直接读取根目录 `package.json`
- 最近发布日期读取 `docs/app-changes/<version>.md`
- 更新日志文章优先依据 `docs/app-changes/` 中的用户可见变更整理
- `qiuge-helper-site/wechat/` 仅保存公众号历史素材，不默认混入官网更新日志
- 官网文案应以当前仓库已实现能力为准，不把未落地能力包装成既成事实
- 前台页面只宣传产品、文档、下载和更新，不放置账号、账号类型、授权覆盖、订阅、Provider、Key 池、用量、审计等管理功能；这些能力只能出现在 `/admin` 后台。
- 对 agent 的公开发现范围也遵循同一边界：允许发现前台页面、公开文档、下载信息和 Cloud API 公开子集；不公开 `/admin`、不伪造 OAuth/OIDC discovery、也不发布不存在的 MCP server card。
- 对搜索引擎的索引边界也遵循同一规则：`/admin` 和下载中转页不进入 sitemap，并通过 `meta robots` / `X-Robots-Tag` 保持退索引。

## 维护原则

- 中文为默认语言，英文站点保持完整镜像
- Windows 下载是首页主 CTA
- Windows 安装包托管在 Cloudflare R2；官网主按钮优先进入
  `/download/windows?version=<version>` 这个同源 HTTPS Pages Function 中转页。
  中转页在当前标签页跳转到 R2 安装包直链，并同时展示复制链接与手动打开入口。
- 下载页必须保留兜底面板：如果中转下载未开始，展示 R2 HTTPS 直链、复制按钮和
  手动打开入口。
- 前台和后台必须明确区分：前台不能出现后台入口或管理控件，后台使用独立全屏控制台布局。
- 若主仓库版本变化，需同步确认：
  - `docs/app-changes/<version>.md` 是否存在
  - 站点中的最新更新文章是否已补齐
  - 下载页链接与版本号是否仍然匹配
- 每次调整站点 SEO 或发现能力后，至少验收：
  - `npm run site:build`
  - 构建产物中的 `robots.txt`、`sitemap.xml`、`/.well-known/*` 是否存在
  - `sitemap.xml` 不包含 `/admin`
  - `/admin` 页面输出 `noindex`
  - 首页与 docs / updates 页面包含预期的 JSON-LD
