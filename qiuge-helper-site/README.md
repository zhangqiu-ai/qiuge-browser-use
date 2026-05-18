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

## Admin Console

The site includes a Cloud admin console at:

- Local development: `http://localhost:3000/admin`
- Production: `https://qiugeapp.zhangqiu.pro/admin`

The public marketing navigation intentionally does not expose this route. The
frontend site is for product promotion, docs, downloads, and updates only;
platform operations live behind the direct `/admin` console.

The admin console connects to:

- Cloud Server: `https://qiugeapi.zhangqiu.pro`

Login requires both a platform account and the Cloud admin token. The browser stores the Cloud session token and admin token in local storage for the admin console only.

If no platform account exists yet, use the first setup form on `/admin` to create one. The created account can sign in to Cloud Server, but admin access still requires the Cloud admin token.

Supported admin operations:

- View cloud overview metrics, accounts, workspaces, memberships, devices,
  sessions, subscriptions, Provider Keys, leases, usage reports, and audit logs.
- Create workspaces, memberships, Provider Keys, and manual account subscriptions.
- Update account type, per-account module entitlement overrides, account status,
  workspace, membership, Provider Key, subscription status, and quota overrides.
- Revoke cloud sessions.

## Deployment

The production site is deployed to Cloudflare Pages at:

- `https://qiugeapp.zhangqiu.pro`

Cloudflare Pages settings:

- Framework preset: `Docusaurus`
- Build command: `npm run build`
- Build output directory: `build`
- Node.js: `20` or newer

The Windows installer download URL is intentionally served from the domestic storage bucket configured in `docusaurus.config.ts`.

## Agent-ready discovery

The site now publishes public discovery metadata for agents and automation:

- `robots.txt` with explicit crawler and AI-agent rules.
- `Link` response headers on the homepage.
- `/.well-known/api-catalog`
- `/.well-known/qiuge-cloud-api.openapi.json`
- `/.well-known/agent-skills/index.json`

Markdown negotiation is implemented in `functions/_middleware.js`. Requests that
send `Accept: text/markdown` to public HTML pages receive a markdown response
with `Content-Type: text/markdown`, `Vary: Accept`, `x-markdown-tokens`, and a
site-controlled `Content-Signal` policy of `ai-train=no, search=yes,
ai-input=yes`.
