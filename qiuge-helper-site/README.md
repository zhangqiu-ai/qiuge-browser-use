# Website

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

## Installation

```bash
npm install
```

## Local Development

```bash
npm run start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
npm run build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Deployment

The production site is deployed to Cloudflare Pages at:

- `https://qiugeapp.zhangqiu.pro`

Cloudflare Pages settings:

- Framework preset: `Docusaurus`
- Build command: `npm run build`
- Build output directory: `build`
- Node.js: `20` or newer

The Windows installer download URL is intentionally served from the domestic storage bucket configured in `docusaurus.config.ts`.
