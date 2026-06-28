# QiuGe Browser Use

QiuGe Browser Use is an open-source Electron desktop framework for building
browser-use style AI automation apps.

It is extracted from a production desktop app and currently keeps the proven
desktop shell, React renderer, local API server, AI runtime, file tools, updater
plumbing, and Cloudflare control-plane scaffolding. Some domain modules from the
old product are still present as reference implementations and will be reduced
or generalized over time.

## What This Provides

- Electron 30 desktop shell with custom window, tray, preload bridge, IPC
  handlers, single-instance behavior, auto-update wiring, and Windows-first
  packaging.
- React 18 + Vite renderer with routing, i18n, Zustand state, shared UI
  primitives, theme checks, and desktop-oriented layouts.
- Local Express + Prisma + SQLite service for app data, auth, permissions,
  WebSocket notifications, schedulers, and service-layer validation.
- Local AI runtime in the Electron main process, including Provider adapters,
  encrypted local secrets, streaming, Agent Run auditing, tools, skills, and MCP
  scaffolding.
- File assistant foundations, including local file preview, FTP / FTPS / SFTP,
  transfer queue support, and desktop file dialogs.
- Optional Cloudflare Worker control plane for accounts, subscriptions, short
  Provider Key leases, quotas, and an admin API.
- Docusaurus site project that can be adapted into documentation, download, or
  admin pages.

## Current Status

This repository is in the first open-source migration pass.

The codebase still contains legacy business modules from the original QiuGe
Helper product, including manufacturing task, mold, quotation, customer,
supplier, material, chat, and workspace features. Treat those modules as
working examples and migration material, not as the final public framework API.

The immediate direction is:

1. Keep the stable Electron + React + local server foundation.
2. Generalize the AI/browser automation runtime.
3. Remove or isolate old manufacturing-specific modules.
4. Publish a smaller starter template once the framework boundary is clean.

See [docs/open-source-framework.md](./docs/open-source-framework.md) for the
migration notes.

## Project Structure

```text
.
├── frontend/              # React renderer: pages, components, stores, hooks
├── electron/              # Electron main process, preload, IPC, AI runtime
├── local_server/          # Local Express API, Prisma, SQLite, WebSocket
├── cloud_server/          # Optional Cloudflare Worker control plane
├── shared/                # Cross-runtime contracts and shared logic
├── config/                # App routes, cloud endpoints, runtime config
├── qiuge-helper-site/     # Legacy Docusaurus site project
├── docs/                  # Architecture, release, AI, theme, migration docs
├── scripts/               # Build, release, database, and validation scripts
├── dist/                  # Renderer build output
├── dist-electron/         # Electron and local server build output
└── dist_electron/         # electron-builder package output
```

## Requirements

- Node.js 20+
- npm
- Windows for primary desktop packaging validation
- Cloudflare account only if you use `cloud_server/`

## Quick Start

```bash
npm install
npm run dev
```

`npm run dev` starts:

- Vite renderer in Electron mode, usually on `http://localhost:5173`
- Local Express service on `http://localhost:8008`

The legacy local database initializer creates a default local admin account:

- Username: `admin`
- Password: `admin123456`

Do not use that default credential in production derivatives.

## Useful Commands

```bash
npm run react:dev              # Web-only Vite renderer
npm run electron:dev           # Local server + Electron renderer
npm run electron:start         # Build then start Electron

npm run server:dev             # Local Express API
npm run server:build
npm run server:start

npm run build                  # Type-check and build renderer
npm run electron:build         # Build distributable
npm run electron:build:win     # Windows x64 NSIS package

npm run ts:check
npm run lint
npm test
npm run ui:check
```

## Database Rules

This project uses Prisma migrations for the local SQLite schema.

```bash
npm run db:generate
npm run db:migrate -- --name <migration-name>
npm run db:check-drift
npm run db:studio
```

Do not use `prisma db push`; schema changes must be represented by migration
files.

## Cloud Worker

The optional Cloudflare Worker lives in `cloud_server/`.

```bash
npm run cloud_server:typecheck
npm run cloud_server:test
npm run cloud_server:build
npm run cloud_server:dev
npm run cloud_server:deploy
```

Default public config now points at local development endpoints. Configure your
own Worker, D1, R2, mail sender, and secrets before enabling cloud features in a
real product.

## Packaging

Electron packaging is configured in [package.json](./package.json). The current
Windows artifact name is:

```text
QiuGe-Browser-Use-Setup-${version}.${ext}
```

The GitHub publish target is `zhangqiu-ai/qiuge-browser-use`; update it if you
fork the repository under another owner.

## License

MIT. See [LICENSE](./LICENSE).
