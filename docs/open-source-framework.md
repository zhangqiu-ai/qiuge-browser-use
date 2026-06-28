# Open-Source Framework Migration

QiuGe Browser Use is being migrated from an older production desktop product
into a general Electron framework for browser-use style AI automation apps.

## Framework Core

Keep these layers stable while the public framework boundary is extracted:

- `electron/`: desktop shell, preload bridge, IPC handlers, updater, tray,
  file dialogs, local AI runtime, Provider vault, tools, skills, and MCP host.
- `frontend/`: React renderer, routing, layout shell, i18n, theme tokens, state
  stores, shared UI primitives, and desktop-first interaction patterns.
- `local_server/`: local API, Prisma/SQLite persistence, WebSocket channels,
  schedulers, auth, permissions, and service-layer validation.
- `shared/`: cross-runtime TypeScript contracts for AI, tools, permissions,
  search, and reusable domain logic.
- `cloud_server/`: optional Cloudflare Worker control plane for hosted account,
  quota, subscription, and short-lived Provider Key lease experiments.

## Legacy Modules

The old product included manufacturing collaboration features such as tasks,
molds, quotations, products, materials, partners, chat, and workspaces. These
modules remain in the repository during the first migration pass because they
exercise real-world desktop, local API, WebSocket, permission, and AI business
edit flows.

Do not treat those modules as the final public framework API. New framework work
should either isolate them behind examples or replace them with smaller generic
automation demos.

## Migration Priorities

1. Rename and publish the repository as `qiuge-browser-use`.
2. Remove defaults that point at old production infrastructure.
3. Keep the app buildable while public documentation is rewritten.
4. Split framework primitives from legacy business pages.
5. Add a minimal browser automation starter workflow.
6. Publish GitHub issues for remaining legacy cleanup.

## Configuration Notes

The default cloud and feedback endpoints in `config/index.ts` now point to local
development hosts. Forks should configure their own endpoints, mail sender,
Cloudflare resources, and updater publishing targets.

Electron packaging publishes to the GitHub repository configured in
`package.json`. Change `build.publish.owner` and `build.publish.repo` before
building releases from a fork.
