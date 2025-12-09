# 秋割助手文档网站

这是 [秋割助手（QiuGe Helper）](https://github.com/qiuge/mold-erp) 的文档网站，使用 [Docusaurus](https://docusaurus.io/) 构建。

## 安装

```bash
npm install
```

## 本地开发

```bash
npm start
```

此命令会启动本地开发服务器并在浏览器中打开网站。大部分更改会实时反映，无需重启服务器。

## 构建

```bash
npm run build
```

此命令会在 `build` 目录中生成静态内容，可以使用任何静态内容托管服务进行部署。

## 部署

使用 SSH：

```bash
USE_SSH=true npm run deploy
```

不使用 SSH：

```bash
GIT_USER=<您的 GitHub 用户名> npm run deploy
```

如果您使用 GitHub Pages 进行托管，此命令可以方便地构建网站并推送到 `gh-pages` 分支。

## 项目结构

```
docs-website/
├── docs/              # 文档内容
├── blog/             # 博客文章
├── src/              # 源代码
│   ├── components/   # React 组件
│   ├── css/          # 样式文件
│   └── pages/        # 页面文件
├── static/           # 静态资源
└── docusaurus.config.ts  # Docusaurus 配置
```

## 更多信息

- 📖 [Docusaurus 文档](https://docusaurus.io/docs)
- 🚀 [秋割助手项目](https://github.com/qiuge/mold-erp)
